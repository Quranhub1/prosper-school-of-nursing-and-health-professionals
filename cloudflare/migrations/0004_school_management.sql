-- Full school management records, role-based portal accounts, audit trail and backup support.
CREATE TABLE IF NOT EXISTS school_records (
  id TEXT PRIMARY KEY,
  record_type TEXT NOT NULL CHECK(record_type IN (
    'students','staff','courses','terms','enrolments','assessments','results',
    'attendance','timetable','fees','clinical_placements','skills_assessments',
    'alumni','events','documents','notifications'
  )),
  title TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  owner_id TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_school_records_type_updated ON school_records(record_type, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_school_records_owner_type ON school_records(owner_id, record_type);
CREATE INDEX IF NOT EXISTS idx_school_records_reference ON school_records(record_type, reference);
CREATE UNIQUE INDEX IF NOT EXISTS idx_school_records_person_reference ON school_records(record_type, reference) WHERE record_type IN ('students','staff') AND reference <> '';

CREATE TABLE IF NOT EXISTS portal_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('student','staff')),
  linked_reference TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_portal_users_linked ON portal_users(role, linked_reference);
CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_users_one_account_per_person ON portal_users(role, linked_reference);

CREATE TABLE IF NOT EXISTS portal_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES portal_users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_portal_sessions_expiry ON portal_sessions(expires_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);


CREATE TABLE IF NOT EXISTS page_views (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(day,path)
);
CREATE INDEX IF NOT EXISTS idx_page_views_day ON page_views(day DESC);
