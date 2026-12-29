use std::path::PathBuf;

use axum::{
    extract::{Path, Query, State},
    Json,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use crate::{
    auth::{record_admin_audit, AdminUser},
    error::AppError,
    models::now_ms,
    AppState,
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminOverviewDto {
    pub users: i64,
    pub admins: i64,
    pub active_sessions: i64,
    pub live_listings: i64,
    pub total_listings: i64,
    pub claims: i64,
    pub volunteer_events: i64,
    pub community_posts: i64,
    pub db_size_bytes: u64,
    pub wal_size_bytes: u64,
    pub backup_count: usize,
    pub latest_backup: Option<String>,
    pub uptime_secs: u64,
    pub version: &'static str,
}

#[derive(FromRow)]
struct AdminUserRow {
    id: String,
    username: String,
    email: Option<String>,
    phone: Option<String>,
    role: String,
    is_disabled: i64,
    created_at: i64,
    active_sessions: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminUserItemDto {
    pub id: String,
    pub username: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub role: String,
    pub is_disabled: bool,
    pub created_at: i64,
    pub active_sessions: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUserAdminRequest {
    pub role: Option<String>,
    pub is_disabled: Option<bool>,
    pub revoke_sessions: Option<bool>,
}

#[derive(FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminListingItemDto {
    pub id: String,
    pub title: String,
    pub server_name: String,
    pub servings: i64,
    pub remaining_servings: i64,
    pub status: String,
    pub created_at: i64,
    pub expires_at: i64,
}

#[derive(FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminAuditEntryDto {
    pub id: String,
    pub actor_username: String,
    pub action: String,
    pub target: String,
    pub details: Option<String>,
    pub created_at: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupResultDto {
    pub filename: String,
    pub size_bytes: u64,
}

#[derive(Serialize)]
pub struct OkResponse {
    pub ok: bool,
}

#[derive(Deserialize)]
pub struct AuditQuery {
    pub limit: Option<i64>,
}

pub fn backup_dir_for(db_path: &std::path::Path) -> PathBuf {
    db_path
        .parent()
        .and_then(|p| p.parent())
        .map(|root| root.join("backups"))
        .unwrap_or_else(|| PathBuf::from("/mnt/ssd/sohom/backups"))
}

pub async fn run_hot_backup(
    pool: &sqlx::SqlitePool,
    db_path: &std::path::Path,
    tag: &str,
) -> Result<(String, u64), AppError> {
    let dir = backup_dir_for(db_path);
    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(AppError::internal)?;

    let filename = format!("sohom-{tag}-{}.db", now_ms());
    let dest = dir.join(&filename);
    let dest_str = dest.to_string_lossy().replace('\'', "''");

    sqlx::query(&format!("VACUUM INTO '{dest_str}'"))
        .execute(pool)
        .await?;

    let meta = tokio::fs::metadata(&dest)
        .await
        .map_err(AppError::internal)?;
    Ok((filename, meta.len()))
}

pub async fn overview(
    State(state): State<AppState>,
    AdminUser(_admin): AdminUser,
) -> Result<Json<AdminOverviewDto>, AppError> {
    let now = now_ms();

    let (users, admins): (i64, i64) = sqlx::query_as(
        "SELECT COUNT(*), COALESCE(SUM(CASE WHEN role = 'admin' AND is_disabled = 0 THEN 1 ELSE 0 END), 0)
         FROM users",
    )
    .fetch_one(&state.db)
    .await?;

    let (active_sessions,): (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM sessions WHERE expires_at > ?")
            .bind(now)
            .fetch_one(&state.db)
            .await?;

    let (live_listings, total_listings): (i64, i64) = sqlx::query_as(
        "SELECT COALESCE(SUM(CASE WHEN status IN ('active', 'paused') AND expires_at > ? THEN 1 ELSE 0 END), 0), COUNT(*)
         FROM listings",
    )
    .bind(now)
    .fetch_one(&state.db)
    .await?;

    let (claims,): (i64,) = sqlx::query_as("SELECT COUNT(*) FROM listing_claims")
        .fetch_one(&state.db)
        .await?;
    let (volunteer_events,): (i64,) = sqlx::query_as("SELECT COUNT(*) FROM volunteer_events")
        .fetch_one(&state.db)
        .await?;
    let (community_posts,): (i64,) = sqlx::query_as("SELECT COUNT(*) FROM community_posts")
        .fetch_one(&state.db)
        .await?;

    let db_size_bytes = tokio::fs::metadata(&state.config.db_path)
        .await
        .map(|m| m.len())
        .unwrap_or(0);
    let mut wal_path = state.config.db_path.as_os_str().to_os_string();
    wal_path.push("-wal");
    let wal_size_bytes = tokio::fs::metadata(&wal_path)
        .await
        .map(|m| m.len())
        .unwrap_or(0);

    let mut backups: Vec<String> = Vec::new();
    let backup_dir = backup_dir_for(&state.config.db_path);
    if let Ok(mut entries) = tokio::fs::read_dir(&backup_dir).await {
        while let Ok(Some(entry)) = entries.next_entry().await {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.ends_with(".db") {
                backups.push(name);
            }
        }
    }
    backups.sort();
    let backup_count = backups.len();
    let latest_backup = backups.pop();

    Ok(Json(AdminOverviewDto {
        users,
        admins,
        active_sessions,
        live_listings,
        total_listings,
        claims,
        volunteer_events,
        community_posts,
        db_size_bytes,
        wal_size_bytes,
        backup_count,
        latest_backup,
        uptime_secs: state.started_at.elapsed().as_secs(),
        version: env!("CARGO_PKG_VERSION"),
    }))
}

pub async fn list_users(
    State(state): State<AppState>,
    AdminUser(_admin): AdminUser,
) -> Result<Json<Vec<AdminUserItemDto>>, AppError> {
    let now = now_ms();
    let rows = sqlx::query_as::<_, AdminUserRow>(
        "SELECT u.id, u.username, u.email, u.phone, u.role, u.is_disabled, u.created_at,
                (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS active_sessions
         FROM users u
         ORDER BY CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END, u.created_at DESC
         LIMIT 200",
    )
    .bind(now)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(
        rows.into_iter()
            .map(|r| AdminUserItemDto {
                id: r.id,
                username: r.username,
                email: r.email,
                phone: r.phone,
                role: r.role,
                is_disabled: r.is_disabled != 0,
                created_at: r.created_at,
                active_sessions: r.active_sessions,
            })
            .collect(),
    ))
}

pub async fn update_user(
    State(state): State<AppState>,
    AdminUser(admin): AdminUser,
    Path(id): Path<String>,
    Json(req): Json<UpdateUserAdminRequest>,
) -> Result<Json<OkResponse>, AppError> {
    let target: Option<(String, String, i64)> =
        sqlx::query_as("SELECT username, role, is_disabled FROM users WHERE id = ?")
            .bind(&id)
            .fetch_optional(&state.db)
            .await?;

    let Some((target_username, cur_role, cur_disabled)) = target else {
        return Err(AppError::not_found("User not found"));
    };

    let next_role = match req.role.as_deref() {
        Some("admin") => "admin",
        Some("user") => "user",
        Some(_) => return Err(AppError::bad_request("invalidRole", "Role must be user or admin")),
        None => cur_role.as_str(),
    };
    let next_disabled = req.is_disabled.unwrap_or(cur_disabled != 0);

    // Protect against locking yourself out or leaving zero active admins.
    if id == admin.id && (next_role != "admin" || next_disabled) {
        return Err(AppError::bad_request(
            "selfLockout",
            "You cannot demote or disable your own admin account",
        ));
    }

    if cur_role == "admin" && cur_disabled == 0 && (next_role != "admin" || next_disabled) {
        let (active_admins,): (i64,) = sqlx::query_as(
            "SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_disabled = 0",
        )
        .fetch_one(&state.db)
        .await?;
        if active_admins <= 1 {
            return Err(AppError::bad_request(
                "lastAdmin",
                "Cannot remove or disable the last active admin",
            ));
        }
    }

    sqlx::query("UPDATE users SET role = ?, is_disabled = ? WHERE id = ?")
        .bind(next_role)
        .bind(if next_disabled { 1 } else { 0 })
        .bind(&id)
        .execute(&state.db)
        .await?;

    if next_disabled || req.revoke_sessions.unwrap_or(false) {
        sqlx::query("DELETE FROM sessions WHERE user_id = ?")
            .bind(&id)
            .execute(&state.db)
            .await?;
    }

    let detail = format!(
        "role={next_role}, disabled={next_disabled}, revoked={}",
        next_disabled || req.revoke_sessions.unwrap_or(false)
    );
    record_admin_audit(
        &state.db,
        &admin.username,
        "update_user",
        &target_username,
        Some(&detail),
    )
    .await;

    Ok(Json(OkResponse { ok: true }))
}

pub async fn delete_user(
    State(state): State<AppState>,
    AdminUser(admin): AdminUser,
    Path(id): Path<String>,
) -> Result<Json<OkResponse>, AppError> {
    if id == admin.id {
        return Err(AppError::bad_request(
            "selfLockout",
            "You cannot delete your own admin account from the app",
        ));
    }

    let target: Option<(String, String, i64, Option<String>)> =
        sqlx::query_as("SELECT username, role, is_disabled, avatar_file FROM users WHERE id = ?")
            .bind(&id)
            .fetch_optional(&state.db)
            .await?;

    let Some((target_username, role, is_disabled, avatar_file)) = target else {
        return Err(AppError::not_found("User not found"));
    };

    if role == "admin" && is_disabled == 0 {
        let (active_admins,): (i64,) = sqlx::query_as(
            "SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_disabled = 0",
        )
        .fetch_one(&state.db)
        .await?;
        if active_admins <= 1 {
            return Err(AppError::bad_request(
                "lastAdmin",
                "Cannot delete the last active admin",
            ));
        }
    }

    sqlx::query("DELETE FROM users WHERE id = ?")
        .bind(&id)
        .execute(&state.db)
        .await?;

    if let Some(file) = avatar_file {
        let _ = tokio::fs::remove_file(state.config.avatar_dir.join(file)).await;
    }

    record_admin_audit(
        &state.db,
        &admin.username,
        "delete_user",
        &target_username,
        None,
    )
    .await;

    Ok(Json(OkResponse { ok: true }))
}

pub async fn list_all_listings(
    State(state): State<AppState>,
    AdminUser(_admin): AdminUser,
) -> Result<Json<Vec<AdminListingItemDto>>, AppError> {
    let rows = sqlx::query_as::<_, AdminListingItemDto>(
        "SELECT id, title, server_name, servings, remaining_servings, status, created_at, expires_at
         FROM listings
         ORDER BY created_at DESC
         LIMIT 100",
    )
    .fetch_all(&state.db)
    .await?;

    Ok(Json(rows))
}

pub async fn delete_listing(
    State(state): State<AppState>,
    AdminUser(admin): AdminUser,
    Path(id): Path<String>,
) -> Result<Json<OkResponse>, AppError> {
    let row: Option<(String, String)> =
        sqlx::query_as("SELECT title, server_name FROM listings WHERE id = ?")
            .bind(&id)
            .fetch_optional(&state.db)
            .await?;

    let res = sqlx::query("DELETE FROM listings WHERE id = ?")
        .bind(&id)
        .execute(&state.db)
        .await?;

    if res.rows_affected() > 0 {
        let target = row
            .map(|(t, s)| format!("{t} by {s}"))
            .unwrap_or_else(|| id.clone());
        record_admin_audit(&state.db, &admin.username, "delete_listing", &target, None).await;
    }

    Ok(Json(OkResponse {
        ok: res.rows_affected() > 0,
    }))
}

pub async fn trigger_backup(
    State(state): State<AppState>,
    AdminUser(admin): AdminUser,
) -> Result<Json<BackupResultDto>, AppError> {
    state.backup_cooldown.begin("manual")?;
    let (filename, size_bytes) = run_hot_backup(&state.db, &state.config.db_path, "manual").await?;
    record_admin_audit(
        &state.db,
        &admin.username,
        "manual_backup",
        &filename,
        Some(&format!("{size_bytes} bytes")),
    )
    .await;
    Ok(Json(BackupResultDto {
        filename,
        size_bytes,
    }))
}

pub async fn list_audit(
    State(state): State<AppState>,
    AdminUser(_admin): AdminUser,
    Query(q): Query<AuditQuery>,
) -> Result<Json<Vec<AdminAuditEntryDto>>, AppError> {
    let limit = q.limit.unwrap_or(30).clamp(1, 100);
    let rows = sqlx::query_as::<_, AdminAuditEntryDto>(
        "SELECT id, actor_username, action, target, details, created_at
         FROM admin_audit_log
         ORDER BY created_at DESC
         LIMIT ?",
    )
    .bind(limit)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(rows))
}
