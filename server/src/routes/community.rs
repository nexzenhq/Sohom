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
    auth::{record_admin_audit, AuthUser},
    error::AppError,
    models::{now_ms, CommunityPostDto, PostCommentDto, PostRsvpDto},
    AppState,
};

#[derive(FromRow)]
struct PostRow {
    id: String,
    kind: String,
    title: String,
    body: String,
    author_name: String,
    org_name: Option<String>,
    area: Option<String>,
    when_label: Option<String>,
    partner_orgs_json: String,
    funding_goal_bdt: Option<i64>,
    funding_raised_bdt: Option<i64>,
    cta_label: Option<String>,
    cta_url: Option<String>,
    created_at: i64,
}

#[derive(FromRow)]
struct RsvpRow {
    post_id: String,
    username: String,
    status: String,
    updated_at: i64,
}

#[derive(FromRow)]
struct CommentRow {
    id: String,
    post_id: String,
    author_name: String,
    body: String,
    created_at: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatePostRequest {
    pub kind: String,
    pub title: String,
    pub body: String,
    pub org_name: Option<String>,
    pub area: Option<String>,
    pub when_label: Option<String>,
    #[serde(default)]
    pub partner_orgs: Vec<String>,
    pub funding_goal_bdt: Option<i64>,
    pub cta_label: Option<String>,
    pub cta_url: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RsvpRequest {
    pub status: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommentRequest {
    pub body: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PartnerOrgRequest {
    pub org_name: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PledgeRequest {
    pub amount_bdt: i64,
}

#[derive(Serialize)]
pub struct DeletePostResponse {
    pub ok: bool,
}

fn clean_opt(val: Option<String>, max_len: usize) -> Option<String> {
    val.map(|s| s.trim().chars().take(max_len).collect::<String>())
        .filter(|s| !s.is_empty())
}

fn dedupe_partners(items: Vec<String>) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for raw in items {
        for piece in raw.split(',') {
            let clean: String = piece.trim().chars().take(80).collect();
            if !clean.is_empty() && !out.iter().any(|o| o.eq_ignore_ascii_case(&clean)) {
                out.push(clean);
            }
        }
    }
    out
}

async fn hydrate_posts(
    state: &AppState,
    rows: Vec<PostRow>,
) -> Result<Vec<CommunityPostDto>, AppError> {
    if rows.is_empty() {
        return Ok(Vec::new());
    }
    let ids: Vec<String> = rows.iter().map(|r| r.id.clone()).collect();
    let placeholders = vec!["?"; ids.len()].join(", ");

    let rsvp_sql = format!(
        "SELECT post_id, username, status, updated_at
         FROM community_rsvps
         WHERE post_id IN ({placeholders})
         ORDER BY updated_at ASC"
    );
    let mut rq = sqlx::query_as::<_, RsvpRow>(&rsvp_sql);
    for id in &ids {
        rq = rq.bind(id);
    }
    let mut rsvps_map: HashMap<String, Vec<PostRsvpDto>> = HashMap::new();
    for r in rq.fetch_all(&state.db).await? {
        rsvps_map.entry(r.post_id).or_default().push(PostRsvpDto {
            username: r.username,
            status: r.status,
            updated_at: r.updated_at,
        });
    }

    let comment_sql = format!(
        "SELECT id, post_id, author_name, body, created_at
         FROM community_comments
         WHERE post_id IN ({placeholders})
         ORDER BY created_at ASC"
    );
    let mut cq = sqlx::query_as::<_, CommentRow>(&comment_sql);
    for id in &ids {
        cq = cq.bind(id);
    }
    let mut comments_map: HashMap<String, Vec<PostCommentDto>> = HashMap::new();
    for c in cq.fetch_all(&state.db).await? {
        comments_map
            .entry(c.post_id)
            .or_default()
            .push(PostCommentDto {
                id: c.id,
                author: c.author_name,
                body: c.body,
                created_at: c.created_at,
            });
    }

    Ok(rows
        .into_iter()
        .map(|row| {
            let partner_orgs: Vec<String> =
                serde_json::from_str(&row.partner_orgs_json).unwrap_or_default();
            let rsvps = rsvps_map.remove(&row.id).unwrap_or_default();
            let comments = comments_map.remove(&row.id).unwrap_or_default();
            CommunityPostDto {
                id: row.id,
                kind: row.kind,
                title: row.title,
                body: row.body,
                author: row.author_name,
                org_name: row.org_name,
                area: row.area,
                when_label: row.when_label,
                partner_orgs,
                funding_goal_bdt: row.funding_goal_bdt,
                funding_raised_bdt: row.funding_raised_bdt,
                cta_label: row.cta_label,
                cta_url: row.cta_url,
                rsvps,
                comments,
                created_at: row.created_at,
            }
        })
        .collect())
}

async fn load_single_post(
    state: &AppState,
    post_id: &str,
) -> Result<Option<CommunityPostDto>, AppError> {
    let row = sqlx::query_as::<_, PostRow>(
        "SELECT id, kind, title, body, author_name, org_name, area, when_label,
                partner_orgs_json, funding_goal_bdt, funding_raised_bdt, cta_label, cta_url, created_at
         FROM community_posts WHERE id = ?",
    )
    .bind(post_id)
    .fetch_optional(&state.db)
    .await?;

    let Some(row) = row else {
        return Ok(None);
    };
    Ok(hydrate_posts(state, vec![row]).await?.into_iter().next())
}

pub async fn list_posts(
    State(state): State<AppState>,
) -> Result<Json<Vec<CommunityPostDto>>, AppError> {
    let rows = sqlx::query_as::<_, PostRow>(
        "SELECT id, kind, title, body, author_name, org_name, area, when_label,
                partner_orgs_json, funding_goal_bdt, funding_raised_bdt, cta_label, cta_url, created_at
         FROM community_posts
         ORDER BY created_at DESC
         LIMIT 200",
    )
    .fetch_all(&state.db)
    .await?;

    Ok(Json(hydrate_posts(&state, rows).await?))
}

pub async fn create_post(
    State(state): State<AppState>,
    user: AuthUser,
    Json(req): Json<CreatePostRequest>,
) -> Result<(StatusCode, Json<CommunityPostDto>), AppError> {
    if !matches!(
        req.kind.as_str(),
        "help" | "discussion" | "ngo_campaign" | "sponsor"
    ) {
        return Err(AppError::bad_request("invalidKind", "Invalid post kind"));
    }

    let title: String = req.title.trim().chars().take(160).collect();
    let body: String = req.body.trim().chars().take(2000).collect();
    if title.is_empty() || body.is_empty() {
        return Err(AppError::bad_request(
            "missingFields",
            "Title and body are required",
        ));
    }

    let org_name = clean_opt(req.org_name, 100);
    let area = clean_opt(req.area, 120);
    let when_label = clean_opt(req.when_label, 80);
    let cta_label = clean_opt(req.cta_label, 60);
    let cta_url = clean_opt(req.cta_url, 300).filter(|u| {
        u.starts_with("https://") || u.starts_with("http://")
    });

    let partner_orgs = if req.kind == "ngo_campaign" {
        let mut combined = Vec::new();
        if let Some(ref org) = org_name {
            combined.push(org.clone());
        }
        combined.extend(req.partner_orgs);
        dedupe_partners(combined)
    } else {
        Vec::new()
    };
    let partner_orgs_json = serde_json::to_string(&partner_orgs).map_err(AppError::internal)?;

    let (funding_goal_bdt, funding_raised_bdt) = if req.kind == "ngo_campaign" {
        match req.funding_goal_bdt.filter(|&g| g > 0) {
            Some(goal) => (Some(goal.min(100_000_000)), Some(0)),
            None => (None, None),
        }
    } else {
        (None, None)
    };

    let now = now_ms();
    let id = format!("post-{}", Uuid::new_v4());

    sqlx::query(
        "INSERT INTO community_posts (
            id, kind, title, body, author_user_id, author_name, org_name, area, when_label,
            partner_orgs_json, funding_goal_bdt, funding_raised_bdt, cta_label, cta_url, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(&req.kind)
    .bind(&title)
    .bind(&body)
    .bind(&user.id)
    .bind(&user.username)
    .bind(&org_name)
    .bind(&area)
    .bind(&when_label)
    .bind(&partner_orgs_json)
    .bind(funding_goal_bdt)
    .bind(funding_raised_bdt)
    .bind(&cta_label)
    .bind(&cta_url)
    .bind(now)
    .execute(&state.db)
    .await?;

    let post = load_single_post(&state, &id)
        .await?
        .ok_or_else(|| AppError::internal("created post missing"))?;

    Ok((StatusCode::CREATED, Json(post)))
}

pub async fn delete_post(
    State(state): State<AppState>,
    user: AuthUser,
    Path(id): Path<String>,
) -> Result<Json<DeletePostResponse>, AppError> {
    let row: Option<(String, String)> =
        sqlx::query_as("SELECT author_user_id, title FROM community_posts WHERE id = ?")
            .bind(&id)
            .fetch_optional(&state.db)
            .await?;

    let Some((owner_id, title)) = row else {
        return Ok(Json(DeletePostResponse { ok: false }));
    };
    if owner_id != user.id && !user.is_admin() {
        return Ok(Json(DeletePostResponse { ok: false }));
    }

    let res = sqlx::query("DELETE FROM community_posts WHERE id = ?")
        .bind(&id)
        .execute(&state.db)
        .await?;

    if res.rows_affected() > 0 && owner_id != user.id {
        record_admin_audit(&state.db, &user.username, "delete_post", &title, None).await;
    }

    Ok(Json(DeletePostResponse {
        ok: res.rows_affected() > 0,
    }))
}

pub async fn toggle_rsvp(
    State(state): State<AppState>,
    user: AuthUser,
    Path(post_id): Path<String>,
    Json(req): Json<RsvpRequest>,
) -> Result<Json<Option<CommunityPostDto>>, AppError> {
    if !matches!(req.status.as_str(), "interested" | "willing") {
        return Err(AppError::bad_request("invalidStatus", "Invalid RSVP status"));
    }

    let post: Option<(String,)> =
        sqlx::query_as("SELECT kind FROM community_posts WHERE id = ?")
            .bind(&post_id)
            .fetch_optional(&state.db)
            .await?;

    let Some((kind,)) = post else {
        return Ok(Json(None));
    };
    if kind != "help" && kind != "ngo_campaign" {
        return Ok(Json(None));
    }

    let existing: Option<(String,)> =
        sqlx::query_as("SELECT status FROM community_rsvps WHERE post_id = ? AND user_id = ?")
            .bind(&post_id)
            .bind(&user.id)
            .fetch_optional(&state.db)
            .await?;

    if existing.as_ref().is_some_and(|(s,)| s == &req.status) {
        sqlx::query("DELETE FROM community_rsvps WHERE post_id = ? AND user_id = ?")
            .bind(&post_id)
            .bind(&user.id)
            .execute(&state.db)
            .await?;
    } else {
        let now = now_ms();
        sqlx::query(
            "INSERT INTO community_rsvps (post_id, user_id, username, status, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(post_id, user_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at",
        )
        .bind(&post_id)
        .bind(&user.id)
        .bind(&user.username)
        .bind(&req.status)
        .bind(now)
        .execute(&state.db)
        .await?;
    }

    Ok(Json(load_single_post(&state, &post_id).await?))
}

pub async fn add_comment(
    State(state): State<AppState>,
    user: AuthUser,
    Path(post_id): Path<String>,
    Json(req): Json<CommentRequest>,
) -> Result<Json<Option<CommunityPostDto>>, AppError> {
    let clean: String = req.body.trim().chars().take(600).collect();
    if clean.is_empty() {
        return Ok(Json(None));
    }

    let exists: Option<(String,)> = sqlx::query_as("SELECT id FROM community_posts WHERE id = ?")
        .bind(&post_id)
        .fetch_optional(&state.db)
        .await?;
    if exists.is_none() {
        return Ok(Json(None));
    }

    let now = now_ms();
    sqlx::query(
        "INSERT INTO community_comments (id, post_id, author_user_id, author_name, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(format!("comment-{}", Uuid::new_v4()))
    .bind(&post_id)
    .bind(&user.id)
    .bind(&user.username)
    .bind(&clean)
    .bind(now)
    .execute(&state.db)
    .await?;

    Ok(Json(load_single_post(&state, &post_id).await?))
}

pub async fn delete_comment(
    State(state): State<AppState>,
    user: AuthUser,
    Path((post_id, comment_id)): Path<(String, String)>,
) -> Result<Json<Option<CommunityPostDto>>, AppError> {
    let row: Option<(String, String)> = sqlx::query_as(
        "SELECT author_user_id, author_name FROM community_comments WHERE id = ? AND post_id = ?",
    )
    .bind(&comment_id)
    .bind(&post_id)
    .fetch_optional(&state.db)
    .await?;

    let Some((owner_id, author_name)) = row else {
        return Ok(Json(None));
    };
    if owner_id != user.id && !user.is_admin() {
        return Ok(Json(None));
    }

    let res = sqlx::query("DELETE FROM community_comments WHERE id = ? AND post_id = ?")
        .bind(&comment_id)
        .bind(&post_id)
        .execute(&state.db)
        .await?;

    if res.rows_affected() == 0 {
        return Ok(Json(None));
    }
    if owner_id != user.id {
        record_admin_audit(
            &state.db,
            &user.username,
            "delete_comment",
            &format!("{comment_id} by {author_name}"),
            None,
        )
        .await;
    }
    Ok(Json(load_single_post(&state, &post_id).await?))
}

pub async fn toggle_partner_org(
    State(state): State<AppState>,
    _user: AuthUser,
    Path(post_id): Path<String>,
    Json(req): Json<PartnerOrgRequest>,
) -> Result<Json<Option<CommunityPostDto>>, AppError> {
    let clean: String = req.org_name.trim().chars().take(80).collect();
    if clean.is_empty() {
        return Ok(Json(None));
    }

    let mut tx = state.db.begin().await?;
    let row: Option<(String, String)> =
        sqlx::query_as("SELECT kind, partner_orgs_json FROM community_posts WHERE id = ?")
            .bind(&post_id)
            .fetch_optional(&mut *tx)
            .await?;

    let Some((kind, json)) = row else {
        tx.rollback().await?;
        return Ok(Json(None));
    };
    if kind != "ngo_campaign" {
        tx.rollback().await?;
        return Ok(Json(None));
    }

    let mut orgs: Vec<String> = serde_json::from_str(&json).unwrap_or_default();
    if let Some(pos) = orgs.iter().position(|o| o.eq_ignore_ascii_case(&clean)) {
        orgs.remove(pos);
    } else {
        orgs.push(clean);
    }

    let next_json = serde_json::to_string(&orgs).map_err(AppError::internal)?;
    sqlx::query("UPDATE community_posts SET partner_orgs_json = ? WHERE id = ?")
        .bind(&next_json)
        .bind(&post_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    Ok(Json(load_single_post(&state, &post_id).await?))
}

pub async fn pledge_funding(
    State(state): State<AppState>,
    _user: AuthUser,
    Path(post_id): Path<String>,
    Json(req): Json<PledgeRequest>,
) -> Result<Json<Option<CommunityPostDto>>, AppError> {
    if req.amount_bdt <= 0 || req.amount_bdt > 10_000_000 {
        return Ok(Json(None));
    }

    let res = sqlx::query(
        "UPDATE community_posts
         SET funding_raised_bdt = COALESCE(funding_raised_bdt, 0) + ?
         WHERE id = ? AND kind = 'ngo_campaign'",
    )
    .bind(req.amount_bdt)
    .bind(&post_id)
    .execute(&state.db)
    .await?;

    if res.rows_affected() == 0 {
        return Ok(Json(None));
    }
    Ok(Json(load_single_post(&state, &post_id).await?))
}
