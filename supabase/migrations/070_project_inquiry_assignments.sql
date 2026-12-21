CREATE TABLE IF NOT EXISTS project_inquiry_assignments (
  inquiry_id uuid PRIMARY KEY REFERENCES inquiries(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_inquiry_assignments_seller_id
  ON project_inquiry_assignments(seller_id);

ALTER TABLE project_inquiry_assignments ENABLE ROW LEVEL SECURITY;
