-- Account type: general (finds and distributes nearby meals) or host (shares meals and checks in pickups).

ALTER TABLE users ADD COLUMN account_type TEXT NOT NULL DEFAULT 'general' CHECK (account_type IN ('general', 'host'));
