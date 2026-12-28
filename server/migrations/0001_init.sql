-- Sohom SQLite schema (WAL mode, integer epoch milliseconds for timestamps)

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    username TEXT NOT NULL,
    username_lower TEXT NOT NULL UNIQUE,
    email TEXT,
    email_lower TEXT UNIQUE,
    phone TEXT,
    phone_normalized TEXT UNIQUE,
    email_verified_at INTEGER,
    phone_verified_at INTEGER,
    password_hash TEXT NOT NULL,
    avatar_file TEXT,
    created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    servings INTEGER NOT NULL CHECK (servings >= 1),
    remaining_servings INTEGER NOT NULL CHECK (remaining_servings >= 0),
    server_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    server_name TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    accuracy REAL,
    location_ts INTEGER,
    status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'claimed', 'expired')),
    tags_json TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_listings_status_expires ON listings(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_listings_geo ON listings(status, latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_listings_server ON listings(server_name, created_at DESC);

CREATE TABLE IF NOT EXISTS listing_claims (
    id TEXT PRIMARY KEY NOT NULL,
    listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    claimer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    claimer_name TEXT NOT NULL,
    pin TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    picked_up_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_claims_listing ON listing_claims(listing_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimer ON listing_claims(claimer_name, picked_up_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_claims_listing_pin ON listing_claims(listing_id, pin);

CREATE TABLE IF NOT EXISTS activity_log (
    id TEXT PRIMARY KEY NOT NULL,
    mutation_type TEXT NOT NULL,
    listing_id TEXT,
    title_snapshot TEXT,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at DESC);

CREATE TABLE IF NOT EXISTS volunteer_events (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    place TEXT NOT NULL,
    notes TEXT NOT NULL,
    organizer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organizer_name TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS volunteer_shifts (
    id TEXT PRIMARY KEY NOT NULL,
    event_id TEXT NOT NULL REFERENCES volunteer_events(id) ON DELETE CASCADE,
    starts_at INTEGER NOT NULL,
    ends_at INTEGER NOT NULL,
    slots INTEGER NOT NULL CHECK (slots >= 1),
    shift_order INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shifts_event ON volunteer_shifts(event_id, shift_order);
CREATE INDEX IF NOT EXISTS idx_shifts_ends ON volunteer_shifts(ends_at);

CREATE TABLE IF NOT EXISTS volunteer_signups (
    shift_id TEXT NOT NULL REFERENCES volunteer_shifts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (shift_id, user_id)
);

CREATE TABLE IF NOT EXISTS community_posts (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('help', 'discussion', 'ngo_campaign', 'sponsor')),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    org_name TEXT,
    area TEXT,
    when_label TEXT,
    partner_orgs_json TEXT NOT NULL DEFAULT '[]',
    funding_goal_bdt INTEGER,
    funding_raised_bdt INTEGER,
    cta_label TEXT,
    cta_url TEXT,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_community_created ON community_posts(created_at DESC);

CREATE TABLE IF NOT EXISTS community_rsvps (
    post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('interested', 'willing')),
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS community_comments (
    id TEXT PRIMARY KEY NOT NULL,
    post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
    author_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON community_comments(post_id, created_at ASC);
