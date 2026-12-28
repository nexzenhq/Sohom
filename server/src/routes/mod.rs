pub mod admin;
pub mod auth;
pub mod community;
pub mod listings;
pub mod volunteer;

use std::{
    net::{IpAddr, Ipv4Addr, SocketAddr},
    sync::Arc,
    time::Duration,
};

use axum::{
    extract::{ConnectInfo, DefaultBodyLimit, State},
    http::{HeaderValue, Method, Request, StatusCode},
    routing::{delete, get, patch, post, put},
    Json, Router,
};
use serde::Serialize;
use tower_governor::{
    governor::GovernorConfigBuilder, key_extractor::KeyExtractor, GovernorError, GovernorLayer,
};
use tower_http::{
    compression::CompressionLayer,
    cors::{Any, CorsLayer},
    timeout::TimeoutLayer,
    trace::{DefaultOnResponse, TraceLayer},
};
use tracing::Level;

use crate::AppState;

/// Extracts client IP safely behind Cloudflare Tunnel, reverse proxies, or direct LAN.
#[derive(Clone, Copy, Debug)]
struct ProxyAwareIpExtractor;

impl KeyExtractor for ProxyAwareIpExtractor {
    type Key = IpAddr;

    fn extract<T>(&self, req: &Request<T>) -> Result<Self::Key, GovernorError> {
        if let Some(ip) = req
            .headers()
            .get("cf-connecting-ip")
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.trim().parse::<IpAddr>().ok())
        {
            return Ok(ip);
        }
        if let Some(ip) = req
            .headers()
            .get("x-forwarded-for")
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.split(',').next())
            .and_then(|s| s.trim().parse::<IpAddr>().ok())
        {
            return Ok(ip);
        }
        if let Some(ConnectInfo(addr)) = req.extensions().get::<ConnectInfo<SocketAddr>>() {
            return Ok(addr.ip());
        }
        Ok(IpAddr::V4(Ipv4Addr::LOCALHOST))
    }
}

#[derive(Serialize)]
struct HealthResponse {
    ok: bool,
    db: &'static str,
    version: &'static str,
}

async fn health(State(state): State<AppState>) -> Result<Json<HealthResponse>, StatusCode> {
    let ok = sqlx::query_scalar::<_, i64>("SELECT 1")
        .fetch_one(&state.db)
        .await
        .is_ok();
    if !ok {
        return Err(StatusCode::SERVICE_UNAVAILABLE);
    }
    Ok(Json(HealthResponse {
        ok: true,
        db: "ok",
        version: env!("CARGO_PKG_VERSION"),
    }))
}

fn build_cors(allowed: &str) -> CorsLayer {
    let methods = [
        Method::GET,
        Method::POST,
        Method::PATCH,
        Method::PUT,
        Method::DELETE,
        Method::OPTIONS,
    ];
    let trimmed = allowed.trim();
    if trimmed == "*" || trimmed.is_empty() {
        CorsLayer::new()
            .allow_origin(Any)
            .allow_methods(methods)
            .allow_headers(Any)
    } else {
        let origins: Vec<HeaderValue> = trimmed
            .split(',')
            .filter_map(|o| HeaderValue::from_str(o.trim()).ok())
            .collect();
        CorsLayer::new()
            .allow_origin(origins)
            .allow_methods(methods)
            .allow_headers(Any)
    }
}

pub fn build_router(state: AppState) -> Router {
    let cors = build_cors(&state.config.allowed_origins);

    // Replenish 1 token every 40ms (25 req/s sustained) with 120-request burst.
    let governor_conf = Arc::new(
        GovernorConfigBuilder::default()
            .key_extractor(ProxyAwareIpExtractor)
            .per_millisecond(40)
            .burst_size(120)
            .finish()
            .expect("valid governor config"),
    );

    Router::new()
        .route("/health", get(health))
        // Auth & avatars
        .route("/v1/auth/register", post(auth::register))
        .route("/v1/auth/login", post(auth::login))
        .route("/v1/auth/me", get(auth::me))
        .route("/v1/auth/profile", patch(auth::update_profile))
        .route("/v1/auth/logout", post(auth::logout))
        .route(
            "/v1/avatars",
            put(auth::upload_avatar)
                .delete(auth::delete_avatar)
                .layer(DefaultBodyLimit::max(6 * 1024 * 1024)),
        )
        .route("/v1/avatars/{filename}", get(auth::get_avatar))
        // Listings
        .route("/v1/listings/nearby", get(listings::list_nearby))
        .route("/v1/listings/mine/current", get(listings::get_current_broadcast))
        .route("/v1/listings/mine/claims", get(listings::get_my_claims))
        .route("/v1/listings/mine/stats", get(listings::get_my_stats))
        .route("/v1/listings/activity", get(listings::get_recent_activity))
        .route("/v1/listings", post(listings::create_broadcast))
        .route("/v1/listings/{id}", patch(listings::update_broadcast))
        .route("/v1/listings/{id}/extend", post(listings::extend_broadcast))
        .route("/v1/listings/{id}/renew", post(listings::renew_broadcast))
        .route("/v1/listings/{id}/pause", post(listings::set_paused))
        .route("/v1/listings/{id}/claim", post(listings::claim_listing))
        .route("/v1/listings/{id}/cancel-claim", post(listings::cancel_claim))
        .route("/v1/listings/{id}/confirm-pickup", post(listings::confirm_pickup))
        .route("/v1/listings/{id}/expire-now", post(listings::expire_now))
        // Volunteer shifts
        .route(
            "/v1/volunteer/events",
            get(volunteer::list_upcoming).post(volunteer::create_event),
        )
        .route("/v1/volunteer/events/{id}", delete(volunteer::delete_event))
        .route(
            "/v1/volunteer/events/{event_id}/shifts/{shift_id}/signup",
            post(volunteer::sign_up).delete(volunteer::leave_shift),
        )
        // Community
        .route(
            "/v1/community/posts",
            get(community::list_posts).post(community::create_post),
        )
        .route("/v1/community/posts/{id}", delete(community::delete_post))
        .route("/v1/community/posts/{id}/rsvp", post(community::toggle_rsvp))
        .route("/v1/community/posts/{id}/comments", post(community::add_comment))
        .route(
            "/v1/community/posts/{id}/comments/{comment_id}",
            delete(community::delete_comment),
        )
        .route(
            "/v1/community/posts/{id}/partners",
            post(community::toggle_partner_org),
        )
        .route("/v1/community/posts/{id}/pledge", post(community::pledge_funding))
        // Admin-only elevated routes
        .route("/v1/admin/overview", get(admin::overview))
        .route("/v1/admin/users", get(admin::list_users))
        .route(
            "/v1/admin/users/{id}",
            patch(admin::update_user).delete(admin::delete_user),
        )
        .route("/v1/admin/listings", get(admin::list_all_listings))
        .route("/v1/admin/listings/{id}", delete(admin::delete_listing))
        .route("/v1/admin/backup", post(admin::trigger_backup))
        .route("/v1/admin/audit", get(admin::list_audit))
        .with_state(state)
        .layer(CompressionLayer::new().gzip(true))
        .layer(GovernorLayer::new(governor_conf))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            Duration::from_secs(15),
        ))
        .layer(cors)
        .layer(
            TraceLayer::new_for_http()
                .on_response(DefaultOnResponse::new().level(Level::INFO)),
        )
}
