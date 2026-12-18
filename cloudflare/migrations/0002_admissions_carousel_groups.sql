ALTER TABLE content ADD COLUMN group_key TEXT NOT NULL DEFAULT 'home';
CREATE INDEX IF NOT EXISTS idx_content_group ON content(type, group_key, published, sort_order);

CREATE TABLE IF NOT EXISTS admissions (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  program TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','approved','rejected')),
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admissions_status_created ON admissions(status, created_at);

CREATE TABLE IF NOT EXISTS admission_status_history (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES admissions(id) ON DELETE CASCADE,
  from_status TEXT NOT NULL DEFAULT '',
  to_status TEXT NOT NULL CHECK(to_status IN ('pending','verified','approved','rejected')),
  admin_note TEXT NOT NULL DEFAULT '',
  changed_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admission_history_application ON admission_status_history(application_id, created_at);