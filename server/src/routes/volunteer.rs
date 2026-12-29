use std::collections::HashMap;

use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

use crate::{
    auth::{record_admin_audit, AuthUser, OptionalUser},
    error::AppError,
    models::{now_ms, VolunteerContactDto, VolunteerEventDto, VolunteerShiftDto},
    routes::auth::normalize_phone,
    AppState,
};

const HOUR_MS: i64 = 60 * 60 * 1000;

#[derive(FromRow)]
struct EventRow {
    id: String,
    title: String,
    place: String,
    notes: String,
    organizer_name: String,
    created_at: i64,
}

#[derive(FromRow)]
struct ShiftRow {
    id: String,
    event_id: String,
    starts_at: i64,
    ends_at: i64,
    slots: i64,
}

#[derive(FromRow)]
struct SignupRow {
    shift_id: String,
    username: String,
    full_name: String,
    phone: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateEventRequest {
    pub title: String,
    pub place: String,
    #[serde(default)]
    pub notes: String,
    pub starts_at: i64,
    pub shift_hours: i64,
    pub shift_count: i64,
    pub slots_per_shift: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SignUpRequest {
    pub full_name: String,
    pub phone: String,
}

#[derive(Serialize)]
pub struct OkResponse {
    pub ok: bool,
}

pub async fn list_upcoming(
    State(state): State<AppState>,
    OptionalUser(viewer): OptionalUser,
) -> Result<Json<Vec<VolunteerEventDto>>, AppError> {
    let now = now_ms();
    let events = sqlx::query_as::<_, EventRow>(
        "SELECT DISTINCT e.id, e.title, e.place, e.notes, e.organizer_name, e.created_at
         FROM volunteer_events e
         INNER JOIN volunteer_shifts s ON s.event_id = e.id
         WHERE s.ends_at > ?",
    )
    .bind(now)
    .fetch_all(&state.db)
    .await?;

    if events.is_empty() {
        return Ok(Json(Vec::new()));
    }

    let event_ids: Vec<String> = events.iter().map(|e| e.id.clone()).collect();
    let placeholders = vec!["?"; event_ids.len()].join(", ");

    let shifts_sql = format!(
        "SELECT id, event_id, starts_at, ends_at, slots
         FROM volunteer_shifts
         WHERE event_id IN ({placeholders})
         ORDER BY shift_order ASC"
    );
    let mut sq = sqlx::query_as::<_, ShiftRow>(&shifts_sql);
    for id in &event_ids {
        sq = sq.bind(id);
    }
    let shifts = sq.fetch_all(&state.db).await?;

    let shift_ids: Vec<String> = shifts.iter().map(|s| s.id.clone()).collect();
    let mut signups_by_shift: HashMap<String, Vec<VolunteerContactDto>> = HashMap::new();
    if !shift_ids.is_empty() {
        let sp = vec!["?"; shift_ids.len()].join(", ");
        let signups_sql = format!(
            "SELECT shift_id, username, full_name, phone FROM volunteer_signups
             WHERE shift_id IN ({sp})
             ORDER BY created_at ASC"
        );
        let mut suq = sqlx::query_as::<_, SignupRow>(&signups_sql);
        for id in &shift_ids {
            suq = suq.bind(id);
        }
        for row in suq.fetch_all(&state.db).await? {
            signups_by_shift
                .entry(row.shift_id)
                .or_default()
                .push(VolunteerContactDto {
                    username: row.username,
                    full_name: row.full_name,
                    phone: row.phone,
                });
        }
    }

    let mut shifts_by_event: HashMap<String, Vec<VolunteerShiftDto>> = HashMap::new();
    for shift in shifts {
        let contacts = signups_by_shift.remove(&shift.id).unwrap_or_default();
        let volunteers = contacts.iter().map(|c| c.username.clone()).collect();
        shifts_by_event
            .entry(shift.event_id)
            .or_default()
            .push(VolunteerShiftDto {
                id: shift.id,
                starts_at: shift.starts_at,
                ends_at: shift.ends_at,
                slots: shift.slots,
                volunteers,
                contacts,
            });
    }

    let viewer_name = viewer.as_ref().map(|u| u.username.as_str());
    let mut out: Vec<VolunteerEventDto> = events
        .into_iter()
        .map(|e| {
            let is_organizer = viewer_name.is_some_and(|v| v == e.organizer_name);
            let ev_shifts = shifts_by_event
                .remove(&e.id)
                .unwrap_or_default()
                .into_iter()
                .map(|mut s| {
                    if !is_organizer {
                        s.contacts.clear();
                        // Preserve slot count and viewer's own membership without exposing others.
                        s.volunteers = s
                            .volunteers
                            .into_iter()
                            .map(|name| {
                                if viewer_name.is_some_and(|v| v == name) {
                                    name
                                } else {
                                    String::new()
                                }
                            })
                            .collect();
                    }
                    s
                })
                .collect();
            VolunteerEventDto {
                id: e.id,
                title: e.title,
                place: e.place,
                notes: e.notes,
                organizer: e.organizer_name,
                created_at: e.created_at,
                shifts: ev_shifts,
            }
        })
        .collect();

    out.sort_by_key(|e| e.shifts.first().map(|s| s.starts_at).unwrap_or(0));
    Ok(Json(out))
}

pub async fn create_event(
    State(state): State<AppState>,
    user: AuthUser,
    Json(req): Json<CreateEventRequest>,
) -> Result<(StatusCode, Json<VolunteerEventDto>), AppError> {
    let title: String = req.title.trim().chars().take(120).collect();
    let place: String = req.place.trim().chars().take(160).collect();
    let notes: String = req.notes.trim().chars().take(600).collect();
    if title.is_empty() || place.is_empty() {
        return Err(AppError::bad_request(
            "missingFields",
            "Title and place are required",
        ));
    }

    let shift_hours = req.shift_hours.clamp(1, 12);
    let shift_count = req.shift_count.clamp(1, 12);
    let slots = req.slots_per_shift.clamp(1, 100);
    let now = now_ms();
    let event_id = format!("event-{}", Uuid::new_v4());

    let mut tx = state.db.begin().await?;
    sqlx::query(
        "INSERT INTO volunteer_events (id, title, place, notes, organizer_user_id, organizer_name, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&event_id)
    .bind(&title)
    .bind(&place)
    .bind(&notes)
    .bind(&user.id)
    .bind(&user.username)
    .bind(now)
    .execute(&mut *tx)
    .await?;

    let mut shifts = Vec::with_capacity(shift_count as usize);
    for i in 0..shift_count {
        let shift_id = format!("shift-{}", Uuid::new_v4());
        let starts_at = req.starts_at + i * shift_hours * HOUR_MS;
        let ends_at = req.starts_at + (i + 1) * shift_hours * HOUR_MS;
        sqlx::query(
            "INSERT INTO volunteer_shifts (id, event_id, starts_at, ends_at, slots, shift_order)
             VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(&shift_id)
        .bind(&event_id)
        .bind(starts_at)
        .bind(ends_at)
        .bind(slots)
        .bind(i)
        .execute(&mut *tx)
        .await?;

        shifts.push(VolunteerShiftDto {
            id: shift_id,
            starts_at,
            ends_at,
            slots,
            volunteers: Vec::new(),
            contacts: Vec::new(),
        });
    }

    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(VolunteerEventDto {
            id: event_id,
            title,
            place,
            notes,
            organizer: user.username,
            created_at: now,
            shifts,
        }),
    ))
}

pub async fn delete_event(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
) -> Result<Json<OkResponse>, AppError> {
    let row: Option<(String, String)> =
        sqlx::query_as("SELECT organizer_user_id, title FROM volunteer_events WHERE id = ?")
            .bind(&id)
            .fetch_optional(&state.db)
            .await?;

    let Some((owner_id, title)) = row else {
        return Ok(Json(OkResponse { ok: false }));
    };

    if owner_id != user.id && !user.is_admin() {
        return Ok(Json(OkResponse { ok: false }));
    }

    let res = sqlx::query("DELETE FROM volunteer_events WHERE id = ?")
        .bind(&id)
        .execute(&state.db)
        .await?;

    if res.rows_affected() > 0 && owner_id != user.id {
        record_admin_audit(&state.db, &user.username, "delete_event", &title, None).await;
    }

    Ok(Json(OkResponse {
        ok: res.rows_affected() > 0,
    }))
}

pub async fn sign_up(
    State(state): State<AppState>,
    user: AuthUser,
    Path((event_id, shift_id)): Path<(String, String)>,
    Json(req): Json<SignUpRequest>,
) -> Result<Json<OkResponse>, AppError> {
    let full_name: String = req.full_name.trim().chars().take(80).collect();
    let phone = normalize_phone(Some(&req.phone))?.map(|(phone, _)| phone);
    let Some(phone) = phone.filter(|_| !full_name.is_empty()) else {
        return Err(AppError::bad_request(
            "missingFields",
            "Full name and phone are required",
        ));
    };

    let now = now_ms();
    let mut tx = state.db.begin().await?;

    let shift: Option<(i64,)> =
        sqlx::query_as("SELECT slots FROM volunteer_shifts WHERE id = ? AND event_id = ?")
            .bind(&shift_id)
            .bind(&event_id)
            .fetch_optional(&mut *tx)
            .await?;

    let Some((slots,)) = shift else {
        tx.rollback().await?;
        return Ok(Json(OkResponse { ok: false }));
    };

    let (count,): (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM volunteer_signups WHERE shift_id = ?")
            .bind(&shift_id)
            .fetch_one(&mut *tx)
            .await?;

    if count >= slots {
        tx.rollback().await?;
        return Ok(Json(OkResponse { ok: false }));
    }

    let inserted = sqlx::query(
        "INSERT OR IGNORE INTO volunteer_signups (shift_id, user_id, username, full_name, phone, created_at)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(&shift_id)
    .bind(&user.id)
    .bind(&user.username)
    .bind(&full_name)
    .bind(&phone)
    .bind(now)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;
    Ok(Json(OkResponse {
        ok: inserted.rows_affected() > 0,
    }))
}

pub async fn leave_shift(
    State(state): State<AppState>,
    user: AuthUser,
    Path((event_id, shift_id)): Path<(String, String)>,
) -> Result<Json<OkResponse>, AppError> {
    let res = sqlx::query(
        "DELETE FROM volunteer_signups
         WHERE shift_id = ? AND user_id = ?
           AND EXISTS (SELECT 1 FROM volunteer_shifts WHERE id = ? AND event_id = ?)",
    )
    .bind(&shift_id)
    .bind(&user.id)
    .bind(&shift_id)
    .bind(&event_id)
    .execute(&state.db)
    .await?;

    Ok(Json(OkResponse {
        ok: res.rows_affected() > 0,
    }))
}
