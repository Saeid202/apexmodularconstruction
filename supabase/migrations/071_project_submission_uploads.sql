UPDATE storage.buckets SET file_size_limit = NULL WHERE id = 'project-submissions';

CREATE TABLE IF NOT EXISTS project_submission_sessions (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  description text NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'cancelled', 'completed')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS project_submission_staged_documents (
  id uuid PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES project_submission_sessions(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('architectural', 'floor_plan', 'site_plan', 'other')),
  file_name text NOT NULL,
  file_size bigint NOT NULL CHECK (file_size > 0),
  storage_path text NOT NULL UNIQUE,
  verified boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_project_submission_staged_session
  ON project_submission_staged_documents(session_id);

ALTER TABLE project_submission_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_submission_staged_documents ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION reserve_project_submission_document(
  p_session_id uuid, p_document_id uuid, p_category text, p_file_name text, p_file_size bigint
) RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM 1 FROM project_submission_sessions
    WHERE id = p_session_id AND state = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Submission is no longer available'; END IF;

  INSERT INTO project_submission_staged_documents
    (id, session_id, category, file_name, file_size, storage_path)
  VALUES (p_document_id, p_session_id, p_category, p_file_name, p_file_size,
    p_session_id::text || '/' || p_document_id::text);
  UPDATE project_submission_sessions SET updated_at = now() WHERE id = p_session_id;
END;
$$;

CREATE OR REPLACE FUNCTION verify_project_submission_document(p_session_id uuid, p_document_id uuid)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM 1 FROM project_submission_sessions
    WHERE id = p_session_id AND state = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Submission is no longer available'; END IF;

  UPDATE project_submission_staged_documents SET verified = true
    WHERE id = p_document_id AND session_id = p_session_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document not found'; END IF;
  UPDATE project_submission_sessions SET updated_at = now() WHERE id = p_session_id;
END;
$$;

CREATE OR REPLACE FUNCTION complete_project_submission(p_session_id uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE submission project_submission_sessions%ROWTYPE;
BEGIN
  SELECT * INTO submission FROM project_submission_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN
    IF EXISTS (SELECT 1 FROM inquiries WHERE id = p_session_id AND subject = 'Project Submission') THEN
      RETURN p_session_id;
    END IF;
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF submission.state = 'completed' THEN RETURN p_session_id; END IF;
  IF submission.state <> 'pending' THEN RAISE EXCEPTION 'Submission is no longer available'; END IF;
  IF EXISTS (SELECT 1 FROM project_submission_staged_documents WHERE session_id = p_session_id AND NOT verified) THEN
    RAISE EXCEPTION 'Submission has incomplete uploads';
  END IF;

  INSERT INTO inquiries (id, name, email, subject, message, status)
  VALUES (p_session_id, submission.name, submission.email, 'Project Submission',
    COALESCE(NULLIF(submission.description, ''), 'No project description provided.'), 'new');
  INSERT INTO project_inquiry_documents (inquiry_id, category, file_name, storage_path)
  SELECT p_session_id, category, file_name, storage_path
    FROM project_submission_staged_documents WHERE session_id = p_session_id;
  DELETE FROM project_submission_staged_documents WHERE session_id = p_session_id;
  UPDATE project_submission_sessions SET state = 'completed', updated_at = now() WHERE id = p_session_id;
  RETURN p_session_id;
END;
$$;

REVOKE ALL ON FUNCTION reserve_project_submission_document(uuid, uuid, text, text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION verify_project_submission_document(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION complete_project_submission(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION reserve_project_submission_document(uuid, uuid, text, text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION verify_project_submission_document(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION complete_project_submission(uuid) TO service_role;
