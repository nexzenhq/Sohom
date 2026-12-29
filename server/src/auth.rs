use argon2::{
    password_hash::{
        rand_core::OsRng as ArgonRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString,
    },
    Argon2,
};
use axum::{
    extract::{FromRef, FromRequestParts},
    http::{header::AUTHORIZATION, request::Parts},
};
use rand::{rngs::OsRng, RngCore};
use sha2::{Digest, Sha256};
use sqlx::{FromRow, SqlitePool};
use uuid::Uuid;

use crate::{error::AppError, models::now_ms};

/// Shortest password accepted when one is set. Sign-in does not check it, so accounts
/// with older, shorter passwords still work. The app checks the same number.
pub const MIN_PASSWORD_CHARS: usize = 8;

/// 30-day session lifetime in milliseconds.
pub const SESSION_TTL_MS: i64 = 30 * 24 * 60 * 60 * 1000;

#[derive(Clone, Debug)]
pub struct AuthUser {
    pub id: String,
    pub username: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub account_type: String,
    pub role: String,
    pub is_disabled: bool,
    pub created_at: i64,
    pub avatar_file: Option<String>,
    pub token_hash: String,
}

impl AuthUser {
    pub fn is_admin(&self) -> bool {
        self.role == "admin" && !self.is_disabled
    }
}

#[derive(Clone, Debug)]
pub struct OptionalUser(pub Option<AuthUser>);

/// Strict Axum extractor that requires an active, non-disabled admin account.
#[derive(Clone, Debug)]
pub struct AdminUser(pub AuthUser);

#[derive(FromRow)]
struct SessionUserRow {
    id: String,
    username: String,
    email: Option<String>,
    phone: Option<String>,
    account_type: String,
    role: String,
    is_disabled: i64,
    created_at: i64,
    avatar_file: Option<String>,
    expires_at: i64,
}

/// Records an elevated admin action in `admin_audit_log`.
pub async fn record_admin_audit(
    pool: &SqlitePool,
    actor_username: &str,
    action: &str,
    target: &str,
    details: Option<&str>,
) {
    let _ = sqlx::query(
        "INSERT INTO admin_audit_log (id, actor_username, action, target, details, created_at)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(format!("audit-{}", Uuid::new_v4()))
    .bind(actor_username)
    .bind(action)
    .bind(target)
    .bind(details)
    .bind(now_ms())
    .execute(pool)
    .await;
}

/// Hashes a password with Argon2id on a blocking thread so Tokio stays responsive.
pub async fn hash_password(password: String) -> Result<String, AppError> {
    tokio::task::spawn_blocking(move || {
        let salt = SaltString::generate(&mut ArgonRng);
        Argon2::default()
            .hash_password(password.as_bytes(), &salt)
            .map(|h| h.to_string())
            .map_err(|e| AppError::internal(format!("argon2 hash failed: {e}")))
    })
    .await
    .map_err(AppError::internal)?
}

/// Verifies a plaintext password against an Argon2id PHC hash on a blocking thread.
pub async fn verify_password(password: String, hash: String) -> Result<bool, AppError> {
    tokio::task::spawn_blocking(move || {
        let parsed = PasswordHash::new(&hash)
            .map_err(|e| AppError::internal(format!("invalid password hash: {e}")))?;
        Ok(Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .is_ok())
    })
    .await
    .map_err(AppError::internal)?
}

/// Generates a 32-byte cryptographically random bearer token and its SHA-256 DB hash.
pub fn generate_token() -> (String, String) {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    let raw = hex::encode(bytes);
    let hashed = hash_token(&raw);
    (raw, hashed)
}

pub fn hash_token(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.as_bytes());
    hex::encode(hasher.finalize())
}

fn extract_bearer(parts: &Parts) -> Option<&str> {
    let header = parts.headers.get(AUTHORIZATION)?.to_str().ok()?;
    header
        .strip_prefix("Bearer ")
        .or_else(|| header.strip_prefix("bearer "))
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

async fn lookup_user(pool: &SqlitePool, raw_token: &str) -> Result<Option<AuthUser>, AppError> {
    let token_hash = hash_token(raw_token);
    let row = sqlx::query_as::<_, SessionUserRow>(
        "SELECT u.id, u.username, u.email, u.phone, u.account_type, u.role, u.is_disabled, u.created_at, u.avatar_file, s.expires_at
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?",
    )
    .bind(&token_hash)
    .fetch_optional(pool)
    .await?;

    let Some(row) = row else {
        return Ok(None);
    };

    if row.expires_at <= now_ms() || row.is_disabled != 0 {
        let _ = sqlx::query("DELETE FROM sessions WHERE token_hash = ?")
            .bind(&token_hash)
            .execute(pool)
            .await;
        return Ok(None);
    }

    Ok(Some(AuthUser {
        id: row.id,
        username: row.username,
        email: row.email,
        phone: row.phone,
        account_type: row.account_type,
        role: row.role,
        is_disabled: row.is_disabled != 0,
        created_at: row.created_at,
        avatar_file: row.avatar_file,
        token_hash,
    }))
}

impl<S> FromRequestParts<S> for AuthUser
where
    SqlitePool: FromRef<S>,
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let pool = SqlitePool::from_ref(state);
        let token = extract_bearer(parts)
            .ok_or_else(|| AppError::unauthorized("unauthorized", "Missing bearer token"))?;
        lookup_user(&pool, token)
            .await?
            .ok_or_else(|| AppError::unauthorized("unauthorized", "Invalid or expired session"))
    }
}

impl<S> FromRequestParts<S> for OptionalUser
where
    SqlitePool: FromRef<S>,
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let pool = SqlitePool::from_ref(state);
        let Some(token) = extract_bearer(parts) else {
            return Ok(OptionalUser(None));
        };
        Ok(OptionalUser(lookup_user(&pool, token).await?))
    }
}

impl<S> FromRequestParts<S> for AdminUser
where
    SqlitePool: FromRef<S>,
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        let user = AuthUser::from_request_parts(parts, state).await?;
        if !user.is_admin() {
            return Err(AppError::forbidden("Admin privileges required"));
        }
        Ok(AdminUser(user))
    }
}
