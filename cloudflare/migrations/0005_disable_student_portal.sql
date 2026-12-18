-- Deactivate all existing student/staff portal accounts and revoke active sessions.
UPDATE portal_users SET active = 0, updated_at = CURRENT_TIMESTAMP;
DELETE FROM portal_sessions;
