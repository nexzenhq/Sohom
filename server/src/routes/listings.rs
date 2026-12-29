use std::collections::{HashMap, HashSet};

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use rand::Rng;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use sqlx::{FromRow, SqlitePool};
use uuid::Uuid;

use crate::{
    auth::{AuthUser, OptionalUser},
    error::AppError,
    models::{now_ms, ActivityEntryDto, ClaimDto, FoodListingDto, GeoPoint, UserStatsDto},
    AppState,
};

const DEFAULT_TTL_MS: i64 = 60 * 60 * 1000;
/// A host's meal that still needs them: open to claims, or fully reserved with someone
/// left to collect. Binds the current time once.
const OPEN_MEAL: &str = "(status IN ('active', 'paused') OR (
    status = 'claimed' AND expires_at > ? AND EXISTS (
        SELECT 1 FROM listing_claims c
        WHERE c.listing_id = listings.id AND c.picked_up_at IS NULL
    )
))";
const MAX_WAITING_CLAIMS: i64 = 2;
/// A scanned pass holds one person's PINs. More than this is somebody guessing.
const MAX_PINS_PER_CHECK: usize = 10;
const EXTEND_TTL_MS: i64 = 30 * 60 * 1000;
const RENEW_WINDOW_MS: i64 = 2 * 60 * 60 * 1000;
const APPROX_RADIUS_M: f64 = 200.0;
const METERS_PER_DEGREE: f64 = 111_320.0;
const EARTH_RADIUS_KM: f64 = 6_371.0;

#[derive(FromRow)]
struct ListingRow {
    id: String,
    title: String,
    description: String,
    servings: i64,
    remaining_servings: i64,
    server_user_id: String,
    server_name: String,
    latitude: f64,
    longitude: f64,
    accuracy: Option<f64>,
    location_ts: Option<i64>,
    status: String,
    tags_json: String,
    created_at: i64,
    expires_at: i64,
}

#[derive(FromRow)]
struct ClaimRow {
    id: String,
    listing_id: String,
    claimer_name: String,
    pin: String,
    picked_up_at: Option<i64>,
}

#[derive(FromRow)]
struct ActivityRow {
    id: String,
    mutation_type: String,
    title_snapshot: Option<String>,
    created_at: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NearbyQuery {
    pub lat: f64,
    pub lng: f64,
    pub radius_km: f64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityQuery {
    pub limit: Option<i64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateBroadcastRequest {
    pub title: String,
    pub description: String,
    pub servings: i64,
    #[serde(default)]
    pub tags: Vec<String>,
    pub location: GeoPoint,
    pub ttl_ms: Option<i64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateBroadcastRequest {
    pub title: String,
    pub description: String,
    pub servings: i64,
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtendRequest {
    pub extra_ms: Option<i64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PauseRequest {
    pub paused: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConfirmPickupRequest {
    pub pins: Vec<String>,
}

fn broadcast_limit() -> AppError {
    AppError::conflict("broadcastLimit", "You already have a live meal")
}

fn sanitize_tags(tags: &[String]) -> Vec<String> {
    let mut out = Vec::new();
    for tag in tags {
        let t = tag.trim().to_lowercase();
        if matches!(t.as_str(), "veg" | "halal" | "sealed" | "nuts") && !out.contains(&t) {
            out.push(t);
        }
    }
    out
}

fn distance_km(lat1: f64, lon1: f64, lat2: f64, lon2: f64) -> f64 {
    let d_lat = (lat2 - lat1).to_radians();
    let d_lon = (lon2 - lon1).to_radians();
    let a = (d_lat / 2.0).sin().powi(2)
        + lat1.to_radians().cos() * lat2.to_radians().cos() * (d_lon / 2.0).sin().powi(2);
    let c = 2.0 * a.sqrt().atan2((1.0 - a).max(0.0).sqrt());
    EARTH_RADIUS_KM * c
}

/// Deterministic privacy-preserving offset using server-only salt so strangers
/// never receive exact coordinates over the network.
fn approximate_location(salt: &str, listing_id: &str, lat: f64, lng: f64) -> GeoPoint {
    let mut hasher = Sha256::new();
    hasher.update(salt.as_bytes());
    hasher.update(b":");
    hasher.update(listing_id.as_bytes());
    let digest = hasher.finalize();

    let u1 = u32::from_be_bytes([digest[0], digest[1], digest[2], digest[3]]) as f64
        / (u32::MAX as f64);
    let u2 = u32::from_be_bytes([digest[4], digest[5], digest[6], digest[7]]) as f64
        / (u32::MAX as f64);

    let angle = u1 * std::f64::consts::TAU;
    let meters = (0.3 + 0.4 * u2) * APPROX_RADIUS_M;
    let cos_lat = lat.to_radians().cos().abs().max(0.01);

    GeoPoint {
        latitude: lat + (meters * angle.sin()) / METERS_PER_DEGREE,
        longitude: lng + (meters * angle.cos()) / (METERS_PER_DEGREE * cos_lat),
        accuracy: None,
        timestamp: None,
    }
}

fn generate_pin(existing: &HashSet<String>) -> String {
    let mut rng = rand::thread_rng();
    for _ in 0..50 {
        let code = format!("{:04}", rng.gen_range(0..10_000));
        if !existing.contains(&code) {
            return code;
        }
    }
    format!("{:04}", (now_ms() % 10_000).abs())
}

pub async fn expire_stale_listings(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    let now = now_ms();
    sqlx::query(
        "UPDATE listings SET status = 'expired'
         WHERE status IN ('active', 'paused') AND expires_at <= ?",
    )
    .bind(now)
    .execute(pool)
    .await?;
    Ok(())
}

async fn load_claims_for_listings(
    pool: &SqlitePool,
    ids: &[String],
) -> Result<HashMap<String, Vec<ClaimRow>>, AppError> {
    let mut map: HashMap<String, Vec<ClaimRow>> = HashMap::new();
    if ids.is_empty() {
        return Ok(map);
    }

    let placeholders = vec!["?"; ids.len()].join(", ");
    let sql = format!(
        "SELECT id, listing_id, claimer_name, pin, picked_up_at
         FROM listing_claims
         WHERE listing_id IN ({placeholders})
         ORDER BY created_at ASC"
    );
    let mut q = sqlx::query_as::<_, ClaimRow>(&sql);
    for id in ids {
        q = q.bind(id);
    }
    let rows = q.fetch_all(pool).await?;
    for row in rows {
        map.entry(row.listing_id.clone()).or_default().push(row);
    }
    Ok(map)
}

/// Applies Sohom's dignity & privacy rules on the server before returning JSON.
fn to_listing_dto(
    salt: &str,
    row: ListingRow,
    all_claims: Vec<ClaimRow>,
    viewer: Option<&str>,
    distance_km: Option<f64>,
    reveal_confirmed_pins: Option<&HashSet<String>>,
) -> FoodListingDto {
    let is_owner = viewer.is_some_and(|v| v == row.server_name);
    let is_claimer = viewer.is_some_and(|v| all_claims.iter().any(|c| c.claimer_name == v));
    let can_see_exact = is_owner || is_claimer;

    let (location, location_approximate) = if can_see_exact {
        (
            GeoPoint {
                latitude: row.latitude,
                longitude: row.longitude,
                accuracy: row.accuracy,
                timestamp: row.location_ts.map(|ts| ts as f64),
            },
            None,
        )
    } else {
        (
            approximate_location(salt, &row.id, row.latitude, row.longitude),
            Some(true),
        )
    };

    let claims = if is_owner {
        all_claims
            .into_iter()
            .map(|c| {
                let pin = match reveal_confirmed_pins {
                    Some(set) if c.picked_up_at.is_some() && set.contains(&c.pin) => c.pin,
                    _ => String::new(),
                };
                ClaimDto {
                    id: c.id,
                    // Never expose claimer identity to the food server.
                    claimer: String::new(),
                    pin,
                    picked_up_at: c.picked_up_at,
                }
            })
            .collect()
    } else if let Some(v) = viewer {
        all_claims
            .into_iter()
            .filter(|c| c.claimer_name == v)
            .map(|c| ClaimDto {
                id: c.id,
                claimer: c.claimer_name,
                pin: c.pin,
                picked_up_at: c.picked_up_at,
            })
            .collect()
    } else {
        Vec::new()
    };

    let tags: Vec<String> = serde_json::from_str(&row.tags_json).unwrap_or_default();

    FoodListingDto {
        id: row.id,
        title: row.title,
        description: row.description,
        servings: row.servings,
        remaining_servings: row.remaining_servings,
        server_name: row.server_name,
        location,
        location_approximate,
        status: row.status,
        created_at: row.created_at,
        expires_at: row.expires_at,
        claims,
        tags,
        distance_km,
    }
}

async fn log_activity(
    pool: &SqlitePool,
    mutation_type: &str,
    listing_id: &str,
    title: &str,
    now: i64,
) -> Result<(), AppError> {
    sqlx::query(
        "INSERT INTO activity_log (id, mutation_type, listing_id, title_snapshot, created_at)
         VALUES (?, ?, ?, ?, ?)",
    )
    .bind(format!("mut-{}", Uuid::new_v4()))
    .bind(mutation_type)
    .bind(listing_id)
    .bind(title)
    .bind(now)
    .execute(pool)
    .await?;
    Ok(())
}

async fn load_single_dto(
    state: &AppState,
    id: &str,
    viewer: Option<&str>,
    reveal_confirmed_pins: Option<&HashSet<String>>,
) -> Result<Option<FoodListingDto>, AppError> {
    let row = sqlx::query_as::<_, ListingRow>(
        "SELECT id, title, description, servings, remaining_servings, server_user_id, server_name,
                latitude, longitude, accuracy, location_ts, status, tags_json, created_at, expires_at
         FROM listings WHERE id = ?",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?;

    let Some(row) = row else {
        return Ok(None);
    };

    let mut claims_map = load_claims_for_listings(&state.db, &[row.id.clone()]).await?;
    let claims = claims_map.remove(&row.id).unwrap_or_default();
    Ok(Some(to_listing_dto(
        &state.config.privacy_salt,
        row,
        claims,
        viewer,
        None,
        reveal_confirmed_pins,
    )))
}

pub async fn list_nearby(
    State(state): State<AppState>,
    OptionalUser(user): OptionalUser,
    Query(q): Query<NearbyQuery>,
) -> Result<Json<Vec<FoodListingDto>>, AppError> {
    expire_stale_listings(&state.db).await?;

    let radius = q.radius_km.clamp(0.1, 100.0);
    // Cheap SQL bounding-box pre-filter before exact Haversine check.
    let lat_delta = radius / 111.0 + 0.01;
    let cos_lat = q.lat.to_radians().cos().abs().max(0.05);
    let lng_delta = (radius / (111.0 * cos_lat)) + 0.01;

    let rows = sqlx::query_as::<_, ListingRow>(
        "SELECT id, title, description, servings, remaining_servings, server_user_id, server_name,
                latitude, longitude, accuracy, location_ts, status, tags_json, created_at, expires_at
         FROM listings
         WHERE status IN ('active', 'paused')
           AND latitude BETWEEN ? AND ?
           AND longitude BETWEEN ? AND ?",
    )
    .bind(q.lat - lat_delta)
    .bind(q.lat + lat_delta)
    .bind(q.lng - lng_delta)
    .bind(q.lng + lng_delta)
    .fetch_all(&state.db)
    .await?;

    let mut matched: Vec<(ListingRow, f64)> = rows
        .into_iter()
        .filter_map(|row| {
            let d = distance_km(q.lat, q.lng, row.latitude, row.longitude);
            if d <= radius {
                Some((row, d))
            } else {
                None
            }
        })
        .collect();

    matched.sort_by(|a, b| a.1.total_cmp(&b.1));

    let ids: Vec<String> = matched.iter().map(|(r, _)| r.id.clone()).collect();
    let mut claims_map = load_claims_for_listings(&state.db, &ids).await?;
    let viewer = user.as_ref().map(|u| u.username.as_str());

    let out = matched
        .into_iter()
        .map(|(row, dist)| {
            let claims = claims_map.remove(&row.id).unwrap_or_default();
            to_listing_dto(
                &state.config.privacy_salt,
                row,
                claims,
                viewer,
                Some(dist),
                None,
            )
        })
        .collect();

    Ok(Json(out))
}

pub async fn get_current_broadcast(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    expire_stale_listings(&state.db).await?;
    let now = now_ms();

    let row = sqlx::query_as::<_, ListingRow>(&format!(
        "SELECT id, title, description, servings, remaining_servings, server_user_id, server_name,
                latitude, longitude, accuracy, location_ts, status, tags_json, created_at, expires_at
         FROM listings
         WHERE server_user_id = ?
           AND (
             {OPEN_MEAL}
             OR (status = 'expired' AND remaining_servings > 0 AND expires_at >= ?)
           )
         ORDER BY status = 'expired', created_at DESC
         LIMIT 1"
    ))
    .bind(&user.id)
    .bind(now)
    .bind(now - RENEW_WINDOW_MS)
    .fetch_optional(&state.db)
    .await?;

    let Some(row) = row else {
        return Ok(Json(None));
    };

    let mut claims_map = load_claims_for_listings(&state.db, &[row.id.clone()]).await?;
    let claims = claims_map.remove(&row.id).unwrap_or_default();

    Ok(Json(Some(to_listing_dto(
        &state.config.privacy_salt,
        row,
        claims,
        Some(&user.username),
        None,
        None,
    ))))
}

pub async fn get_my_claims(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<Vec<FoodListingDto>>, AppError> {
    expire_stale_listings(&state.db).await?;
    let now = now_ms();

    let rows = sqlx::query_as::<_, ListingRow>(
        "SELECT DISTINCT l.id, l.title, l.description, l.servings, l.remaining_servings,
                l.server_user_id, l.server_name, l.latitude, l.longitude, l.accuracy, l.location_ts,
                l.status, l.tags_json, l.created_at, l.expires_at
         FROM listings l
         INNER JOIN listing_claims c ON c.listing_id = l.id
         WHERE c.claimer_user_id = ?
           AND c.picked_up_at IS NULL
           AND l.expires_at > ?
         ORDER BY l.expires_at ASC",
    )
    .bind(&user.id)
    .bind(now)
    .fetch_all(&state.db)
    .await?;

    let ids: Vec<String> = rows.iter().map(|r| r.id.clone()).collect();
    let mut claims_map = load_claims_for_listings(&state.db, &ids).await?;

    let out = rows
        .into_iter()
        .map(|row| {
            let claims = claims_map.remove(&row.id).unwrap_or_default();
            to_listing_dto(
                &state.config.privacy_salt,
                row,
                claims,
                Some(&user.username),
                None,
                None,
            )
        })
        .collect();

    Ok(Json(out))
}

pub async fn get_my_stats(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<UserStatsDto>, AppError> {
    expire_stale_listings(&state.db).await?;

    let (meals_shared, active_broadcasts): (i64, i64) = sqlx::query_as(&format!(
        "SELECT
            COALESCE(SUM(servings - remaining_servings), 0),
            COALESCE(SUM(CASE WHEN {OPEN_MEAL} THEN 1 ELSE 0 END), 0)
         FROM listings
         WHERE server_user_id = ?"
    ))
    .bind(now_ms())
    .bind(&user.id)
    .fetch_one(&state.db)
    .await?;

    let (servings_claimed,): (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM listing_claims WHERE claimer_user_id = ?")
            .bind(&user.id)
            .fetch_one(&state.db)
            .await?;

    Ok(Json(UserStatsDto {
        meals_shared,
        servings_claimed,
        active_broadcasts,
    }))
}

pub async fn get_recent_activity(
    State(state): State<AppState>,
    Query(q): Query<ActivityQuery>,
) -> Result<Json<Vec<ActivityEntryDto>>, AppError> {
    let limit = q.limit.unwrap_or(4).clamp(1, 30);
    let rows = sqlx::query_as::<_, ActivityRow>(
        "SELECT id, mutation_type, title_snapshot, created_at
         FROM activity_log
         ORDER BY created_at DESC
         LIMIT ?",
    )
    .bind(limit)
    .fetch_all(&state.db)
    .await?;

    Ok(Json(
        rows.into_iter()
            .map(|r| ActivityEntryDto {
                id: r.id,
                title: r.title_snapshot,
                timestamp: r.created_at,
                mutation_type: r.mutation_type,
            })
            .collect(),
    ))
}

pub async fn create_broadcast(
    State(state): State<AppState>,
    user: AuthUser,
    Json(req): Json<CreateBroadcastRequest>,
) -> Result<(StatusCode, Json<FoodListingDto>), AppError> {
    let now = now_ms();
    let title = {
        let trimmed = req.title.trim();
        if trimmed.is_empty() {
            "Fresh Food Available".to_string()
        } else {
            trimmed.chars().take(120).collect()
        }
    };
    let description: String = req.description.trim().chars().take(500).collect();
    let servings = req.servings.clamp(1, 500);
    let ttl_ms = req.ttl_ms.unwrap_or(DEFAULT_TTL_MS).clamp(60_000, 12 * 3_600_000);
    let tags = sanitize_tags(&req.tags);
    let tags_json = serde_json::to_string(&tags).map_err(AppError::internal)?;
    let id = format!("broadcast-{}", Uuid::new_v4());

    expire_stale_listings(&state.db).await?;
    // Checked inside the insert, so two taps on a slow network cannot both get through.
    let inserted = sqlx::query(&format!(
        "INSERT INTO listings (
            id, title, description, servings, remaining_servings,
            server_user_id, server_name, latitude, longitude, accuracy, location_ts,
            status, tags_json, created_at, expires_at
         ) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?
         WHERE NOT EXISTS (
            SELECT 1 FROM listings WHERE server_user_id = ? AND {OPEN_MEAL}
         )"
    ))
    .bind(&id)
    .bind(&title)
    .bind(&description)
    .bind(servings)
    .bind(servings)
    .bind(&user.id)
    .bind(&user.username)
    .bind(req.location.latitude)
    .bind(req.location.longitude)
    .bind(req.location.accuracy)
    .bind(req.location.timestamp.map(|ts| ts.round() as i64))
    .bind(&tags_json)
    .bind(now)
    .bind(now + ttl_ms)
    .bind(&user.id)
    .bind(now)
    .execute(&state.db)
    .await?;
    if inserted.rows_affected() == 0 {
        return Err(broadcast_limit());
    }

    log_activity(&state.db, "create", &id, &title, now).await?;

    let dto = load_single_dto(&state, &id, Some(&user.username), None)
        .await?
        .ok_or_else(|| AppError::internal("created listing missing"))?;

    Ok((StatusCode::CREATED, Json(dto)))
}

pub async fn update_broadcast(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
    Json(req): Json<UpdateBroadcastRequest>,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    expire_stale_listings(&state.db).await?;
    let now = now_ms();

    let mut tx = state.db.begin().await?;
    let row = sqlx::query_as::<_, ListingRow>(
        "SELECT id, title, description, servings, remaining_servings, server_user_id, server_name,
                latitude, longitude, accuracy, location_ts, status, tags_json, created_at, expires_at
         FROM listings WHERE id = ?",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await?;

    let Some(item) = row else {
        return Ok(Json(None));
    };
    if item.server_user_id != user.id {
        return Err(AppError::forbidden("Only the owner can edit this broadcast"));
    }
    if item.status == "expired" || item.expires_at <= now {
        return Ok(Json(None));
    }

    let claimed = item.servings - item.remaining_servings;
    let servings = req.servings.max(claimed).clamp(1, 500);
    let remaining = servings - claimed;
    let next_status = if remaining == 0 {
        "claimed".to_string()
    } else if item.status == "claimed" {
        // Adding plates to a fully reserved meal opens it again.
        "active".to_string()
    } else {
        item.status
    };
    let title = {
        let trimmed = req.title.trim();
        if trimmed.is_empty() {
            item.title
        } else {
            trimmed.chars().take(120).collect()
        }
    };
    let description: String = req.description.trim().chars().take(500).collect();
    let tags_json = serde_json::to_string(&sanitize_tags(&req.tags)).map_err(AppError::internal)?;

    sqlx::query(
        "UPDATE listings
         SET title = ?, description = ?, servings = ?, remaining_servings = ?, status = ?, tags_json = ?
         WHERE id = ?",
    )
    .bind(&title)
    .bind(&description)
    .bind(servings)
    .bind(remaining)
    .bind(&next_status)
    .bind(&tags_json)
    .bind(&id)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;
    log_activity(&state.db, "edit", &id, &title, now).await?;

    Ok(Json(
        load_single_dto(&state, &id, Some(&user.username), None).await?,
    ))
}

pub async fn extend_broadcast(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
    body: Option<Json<ExtendRequest>>,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    expire_stale_listings(&state.db).await?;
    let now = now_ms();
    let extra = body
        .and_then(|b| b.0.extra_ms)
        .unwrap_or(EXTEND_TTL_MS)
        .clamp(60_000, 6 * 3_600_000);

    let row: Option<(String, String, i64, String)> =
        sqlx::query_as("SELECT server_user_id, status, expires_at, title FROM listings WHERE id = ?")
            .bind(&id)
            .fetch_optional(&state.db)
            .await?;

    let Some((owner_id, status, expires_at, title)) = row else {
        return Ok(Json(None));
    };
    if owner_id != user.id {
        return Err(AppError::forbidden("Only the owner can extend this broadcast"));
    }
    if status == "expired" || expires_at <= now {
        return Ok(Json(None));
    }

    let next_expires = expires_at.max(now) + extra;
    sqlx::query("UPDATE listings SET expires_at = ? WHERE id = ?")
        .bind(next_expires)
        .bind(&id)
        .execute(&state.db)
        .await?;

    log_activity(&state.db, "extend", &id, &title, now).await?;
    Ok(Json(
        load_single_dto(&state, &id, Some(&user.username), None).await?,
    ))
}

pub async fn renew_broadcast(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    expire_stale_listings(&state.db).await?;
    let now = now_ms();

    let row: Option<(String, String, i64, i64, String)> = sqlx::query_as(
        "SELECT server_user_id, status, remaining_servings, expires_at, title FROM listings WHERE id = ?",
    )
    .bind(&id)
    .fetch_optional(&state.db)
    .await?;

    let Some((owner_id, status, remaining, expires_at, title)) = row else {
        return Ok(Json(None));
    };
    if owner_id != user.id {
        return Err(AppError::forbidden("Only the owner can renew this broadcast"));
    }
    if status != "expired" || remaining <= 0 || now - expires_at > RENEW_WINDOW_MS {
        return Ok(Json(None));
    }

    let renewed = sqlx::query(&format!(
        "UPDATE listings SET status = 'active', expires_at = ?
         WHERE id = ? AND NOT EXISTS (
            SELECT 1 FROM listings WHERE server_user_id = ? AND {OPEN_MEAL}
         )"
    ))
    .bind(now + DEFAULT_TTL_MS)
    .bind(&id)
    .bind(&user.id)
    .bind(now)
    .execute(&state.db)
    .await?;
    if renewed.rows_affected() == 0 {
        return Err(broadcast_limit());
    }

    log_activity(&state.db, "renew", &id, &title, now).await?;
    Ok(Json(
        load_single_dto(&state, &id, Some(&user.username), None).await?,
    ))
}

pub async fn set_paused(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
    Json(req): Json<PauseRequest>,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    expire_stale_listings(&state.db).await?;
    let now = now_ms();

    let row: Option<(String, String, String)> =
        sqlx::query_as("SELECT server_user_id, status, title FROM listings WHERE id = ?")
            .bind(&id)
            .fetch_optional(&state.db)
            .await?;

    let Some((owner_id, status, title)) = row else {
        return Ok(Json(None));
    };
    if owner_id != user.id {
        return Err(AppError::forbidden("Only the owner can pause this broadcast"));
    }
    if status != "active" && status != "paused" {
        return Ok(Json(None));
    }

    let next_status = if req.paused { "paused" } else { "active" };
    sqlx::query("UPDATE listings SET status = ? WHERE id = ?")
        .bind(next_status)
        .bind(&id)
        .execute(&state.db)
        .await?;

    log_activity(
        &state.db,
        if req.paused { "pause" } else { "resume" },
        &id,
        &title,
        now,
    )
    .await?;

    Ok(Json(
        load_single_dto(&state, &id, Some(&user.username), None).await?,
    ))
}

/// Atomically claims one serving inside a SQLite transaction so concurrent
/// requests on slow 3G/4G can never double-claim the last plate.
pub async fn claim_listing(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    let now = now_ms();
    let mut tx = state.db.begin().await?;

    let updated = sqlx::query(
        "UPDATE listings
         SET remaining_servings = remaining_servings - 1,
             status = CASE WHEN remaining_servings - 1 = 0 THEN 'claimed' ELSE 'active' END
         WHERE id = ? AND status = 'active' AND remaining_servings > 0 AND expires_at > ?",
    )
    .bind(&id)
    .bind(now)
    .execute(&mut *tx)
    .await?;

    if updated.rows_affected() == 0 {
        tx.rollback().await?;
        return Ok(Json(None));
    }

    // The update above holds the write lock, so this count cannot go stale.
    let (waiting,): (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM listing_claims
         WHERE listing_id = ? AND claimer_user_id = ? AND picked_up_at IS NULL",
    )
    .bind(&id)
    .bind(&user.id)
    .fetch_one(&mut *tx)
    .await?;
    if waiting >= MAX_WAITING_CLAIMS {
        tx.rollback().await?;
        return Err(AppError::conflict(
            "claimLimit",
            "You already hold the most plates allowed from this meal",
        ));
    }

    let existing_pins: Vec<(String,)> =
        sqlx::query_as("SELECT pin FROM listing_claims WHERE listing_id = ?")
            .bind(&id)
            .fetch_all(&mut *tx)
            .await?;
    let pin_set: HashSet<String> = existing_pins.into_iter().map(|(p,)| p).collect();
    let pin = generate_pin(&pin_set);

    let claim_id = format!("claim-{}", Uuid::new_v4());
    sqlx::query(
        "INSERT INTO listing_claims (id, listing_id, claimer_user_id, claimer_name, pin, created_at)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(&claim_id)
    .bind(&id)
    .bind(&user.id)
    .bind(&user.username)
    .bind(&pin)
    .bind(now)
    .execute(&mut *tx)
    .await?;

    let (title,): (String,) = sqlx::query_as("SELECT title FROM listings WHERE id = ?")
        .bind(&id)
        .fetch_one(&mut *tx)
        .await?;

    tx.commit().await?;
    log_activity(&state.db, "claim", &id, &title, now).await?;

    Ok(Json(
        load_single_dto(&state, &id, Some(&user.username), None).await?,
    ))
}

pub async fn cancel_claim(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    let now = now_ms();
    let mut tx = state.db.begin().await?;

    let listing: Option<(i64, String)> =
        sqlx::query_as("SELECT expires_at, title FROM listings WHERE id = ?")
            .bind(&id)
            .fetch_optional(&mut *tx)
            .await?;

    let Some((expires_at, title)) = listing else {
        tx.rollback().await?;
        return Ok(Json(None));
    };
    if expires_at <= now {
        tx.rollback().await?;
        return Ok(Json(None));
    }

    let claim: Option<(String,)> = sqlx::query_as(
        "SELECT id FROM listing_claims
         WHERE listing_id = ? AND claimer_user_id = ? AND picked_up_at IS NULL
         ORDER BY created_at DESC
         LIMIT 1",
    )
    .bind(&id)
    .bind(&user.id)
    .fetch_optional(&mut *tx)
    .await?;

    let Some((claim_id,)) = claim else {
        tx.rollback().await?;
        return Ok(Json(None));
    };

    sqlx::query("DELETE FROM listing_claims WHERE id = ?")
        .bind(&claim_id)
        .execute(&mut *tx)
        .await?;

    sqlx::query(
        "UPDATE listings
         SET remaining_servings = remaining_servings + 1,
             status = CASE WHEN status = 'claimed' THEN 'active' ELSE status END
         WHERE id = ?",
    )
    .bind(&id)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;
    log_activity(&state.db, "unclaim", &id, &title, now).await?;

    Ok(Json(
        load_single_dto(&state, &id, Some(&user.username), None).await?,
    ))
}

pub async fn confirm_pickup(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
    Json(req): Json<ConfirmPickupRequest>,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    let now = now_ms();
    let pin_set: HashSet<String> = req
        .pins
        .into_iter()
        .map(|p| p.trim().to_string())
        .filter(|p| p.len() == 4 && p.chars().all(|c| c.is_ascii_digit()))
        .collect();

    if pin_set.is_empty() || pin_set.len() > MAX_PINS_PER_CHECK {
        return Ok(Json(None));
    }

    let mut tx = state.db.begin().await?;
    let listing: Option<(String, String)> =
        sqlx::query_as("SELECT server_user_id, title FROM listings WHERE id = ?")
            .bind(&id)
            .fetch_optional(&mut *tx)
            .await?;

    let Some((owner_id, title)) = listing else {
        tx.rollback().await?;
        return Ok(Json(None));
    };
    if owner_id != user.id {
        tx.rollback().await?;
        return Err(AppError::forbidden(
            "Only the broadcast owner can confirm pickups",
        ));
    }

    // Only wrong PINs add up, so a host can check in a long queue without waiting.
    let attempt_key = format!("{}:{id}", user.id);
    state.pin_attempts.begin(&attempt_key)?;

    let mut matched_count = 0u64;
    for pin in &pin_set {
        let res = sqlx::query(
            "UPDATE listing_claims
             SET picked_up_at = ?
             WHERE listing_id = ? AND pin = ? AND picked_up_at IS NULL",
        )
        .bind(now)
        .bind(&id)
        .bind(pin)
        .execute(&mut *tx)
        .await?;
        matched_count += res.rows_affected();
    }

    if matched_count == 0 {
        tx.rollback().await?;
        return Ok(Json(None));
    }

    tx.commit().await?;
    state.pin_attempts.clear(&attempt_key);
    log_activity(&state.db, "pickup", &id, &title, now).await?;

    Ok(Json(
        load_single_dto(&state, &id, Some(&user.username), Some(&pin_set)).await?,
    ))
}

pub async fn expire_now(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
) -> Result<Json<Option<FoodListingDto>>, AppError> {
    let now = now_ms();
    let row: Option<(String, String)> =
        sqlx::query_as("SELECT server_user_id, status FROM listings WHERE id = ?")
            .bind(&id)
            .fetch_optional(&state.db)
            .await?;

    let Some((owner_id, status)) = row else {
        return Ok(Json(None));
    };
    if owner_id != user.id {
        return Err(AppError::forbidden("Only the owner can expire this broadcast"));
    }
    if status == "expired" {
        return Ok(Json(None));
    }

    sqlx::query("UPDATE listings SET status = 'expired', expires_at = ? WHERE id = ?")
        .bind(now)
        .bind(&id)
        .execute(&state.db)
        .await?;

    Ok(Json(
        load_single_dto(&state, &id, Some(&user.username), None).await?,
    ))
}
