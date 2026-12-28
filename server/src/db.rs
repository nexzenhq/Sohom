use std::{path::Path, time::Duration};

use sqlx::{
    sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous},
    SqlitePool,
};

/// Opens SQLite in tuned WAL mode for Pi 4 + SSD and runs embedded migrations.
pub async fn init_pool(db_path: &Path) -> Result<SqlitePool, sqlx::Error> {
    if let Some(parent) = db_path.parent() {
        let _ = tokio::fs::create_dir_all(parent).await;
    }

    let options = SqliteConnectOptions::new()
        .filename(db_path)
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .synchronous(SqliteSynchronous::Normal)
        .foreign_keys(true)
        .busy_timeout(Duration::from_secs(5))
        // 256 MB memory-mapped reads + 64 MB RAM page cache + in-RAM temp tables.
        .pragma("mmap_size", "268435456")
        .pragma("cache_size", "-64000")
        .pragma("temp_store", "MEMORY")
        .pragma("wal_autocheckpoint", "1000");

    // SQLite allows one writer at a time; a compact pool avoids writer starvation
    // while serving concurrent reads quickly.
    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .min_connections(1)
        .acquire_timeout(Duration::from_secs(5))
        .connect_with(options)
        .await?;

    sqlx::migrate!("./migrations").run(&pool).await?;
    Ok(pool)
}
