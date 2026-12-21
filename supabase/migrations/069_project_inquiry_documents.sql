CREATE TABLE IF NOT EXISTS project_inquiry_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id uuid NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('architectural', 'floor_plan', 'site_plan', 'other')),
  file_name text NOT NULL,
  storage_path text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_inquiry_documents_inquiry_id
  ON project_inquiry_documents(inquiry_id);

ALTER TABLE project_inquiry_documents ENABLE ROW LEVEL SECURITY;

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('project-submissions', 'project-submissions', false, 3145728)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 3145728;
