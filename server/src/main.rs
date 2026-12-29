mod auth;
mod cli;
mod config;
mod db;
mod error;
mod limits;
mod models;
mod routes;

use std::{
    net::SocketAddr,
    sync::Arc,
    time::{Duration, Instant},
};

use axum::extract::FromRef;
use sqlx::SqlitePool;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt, EnvFilter};

#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
    pub config: Arc<config::Config>,
    pub started_at: Instant,
    /// Wrong passwords, per account.
    pub login_attempts: Arc<limits::Attempts>,
    /// Wrong pickup PINs, per host and meal.
    pub pin_attempts: Arc<limits::Attempts>,
    pub backup_cooldown: Arc<limits::Attempts>,
}

impl FromRef<AppState> for SqlitePool {
    fn from_ref(state: &AppState) -> Self {
        state.db.clone()
    }
}

const ACTIVITY_TTL_MS: i64 = 30 * 24 * 60 * 60 * 1000;

/// Runs periodic maintenance without blocking HTTP handlers:
/// expires stale listings, removes expired sessions and old activity, and runs SQLite query planner optimization.
fn spawn_maintenance_task(pool: SqlitePool) {
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(60));
        let mut cycles: u64 = 0;
        loop {
            tick.tick().await;
            cycles += 1;
            let _ = routes::listings::expire_stale_listings(&pool).await;

            // Prune expired sessions and old activity, and refresh SQLite planner stats once an hour.
            if cycles % 60 == 0 {
                let _ = sqlx::query("DELETE FROM sessions WHERE expires_at <= ?")
                    .bind(models::now_ms())
                    .execute(&pool)
                    .await;
                let _ = sqlx::query("DELETE FROM activity_log WHERE created_at < ?")
                    .bind(models::now_ms() - ACTIVITY_TTL_MS)
                    .execute(&pool)
                    .await;
                let _ = sqlx::query("PRAGMA optimize").execute(&pool).await;
            }
        }
    });
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    tracing::info!("shutdown signal received, draining connections");
}

#[tokio::main]
async fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.get(1).map(String::as_str) == Some("admin") {
        if let Err(err) = cli::run_admin_cli(&args[2..]).await {
            eprintln!("error: {err}");
            std::process::exit(1);
        }
        return;
    }

    tracing_subscriber::registry()
        .with(EnvFilter::try_from_default_env().unwrap_or_else(|_| "sohom_api=info".into()))
        .with(tracing_subscriber::fmt::layer())
        .init();

    let cfg = config::Config::from_env().expect("failed to load configuration");
    let pool = db::init_pool(&cfg.db_path)
        .await
        .expect("failed to initialize SQLite database");

    if let Err(err) = tokio::fs::create_dir_all(&cfg.avatar_dir).await {
        panic!("failed to create avatar dir {:?}: {err}", cfg.avatar_dir);
    }

    spawn_maintenance_task(pool.clone());

    let state = AppState {
        db: pool.clone(),
        config: Arc::new(cfg.clone()),
        started_at: Instant::now(),
        login_attempts: Arc::new(limits::Attempts::new(5, Duration::from_secs(15 * 60))),
        pin_attempts: Arc::new(limits::Attempts::new(5, Duration::from_secs(5 * 60))),
        backup_cooldown: Arc::new(limits::Attempts::new(1, Duration::from_secs(60))),
    };
    let app = routes::build_router(state);

    let listener = tokio::net::TcpListener::bind(cfg.bind_addr)
        .await
        .expect("failed to bind TCP listener");
    tracing::info!("sohom-api listening on {}", cfg.bind_addr);

    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await
    .expect("server error");

    let _ = sqlx::query("PRAGMA optimize").execute(&pool).await;
    pool.close().await;
}
