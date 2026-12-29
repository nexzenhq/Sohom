use std::io::Read;

use sqlx::FromRow;
use uuid::Uuid;

use crate::{
    auth::{hash_password, record_admin_audit, MIN_PASSWORD_CHARS},
    config::Config,
    db,
    models::now_ms,
    routes::{
        admin::run_hot_backup,
        auth::{normalize_email, normalize_phone},
    },
};

#[derive(FromRow)]
struct CliUserRow {
    username: String,
    role: String,
    is_disabled: i64,
    email: Option<String>,
    phone: Option<String>,
}

#[derive(FromRow)]
struct CliAuditRow {
    actor_username: String,
    action: String,
    target: String,
    details: Option<String>,
    created_at: i64,
}

fn read_password_stdin() -> Result<String, String> {
    let mut buf = String::new();
    std::io::stdin()
        .read_to_string(&mut buf)
        .map_err(|e| format!("failed reading password from stdin: {e}"))?;
    let trimmed = buf.trim().to_string();
    if trimmed.chars().count() < MIN_PASSWORD_CHARS {
        return Err(format!(
            "password must be at least {MIN_PASSWORD_CHARS} characters"
        ));
    }
    Ok(trimmed)
}

fn parse_flag(args: &[String], name: &str) -> Option<String> {
    args.windows(2)
        .find(|w| w[0] == name)
        .map(|w| w[1].clone())
}

fn print_usage() {
    println!(
        "sohom-admin CLI (runs directly against SQLite on the Pi SSD)\n\n\
         Commands:\n\
           sohom-admin stats\n\
           sohom-admin list-users\n\
           sohom-admin create-admin --username <name> [--email <email>] [--phone <phone>] --password-stdin\n\
           sohom-admin promote <username>\n\
           sohom-admin demote <username>\n\
           sohom-admin disable <username>\n\
           sohom-admin enable <username>\n\
           sohom-admin reset-password <username> --password-stdin\n\
           sohom-admin delete-user <username> [--force]\n\
           sohom-admin delete-listing <id>\n\
           sohom-admin delete-post <id>\n\
           sohom-admin delete-event <id>\n\
           sohom-admin backup\n\
           sohom-admin audit [limit]"
    );
}

pub async fn run_admin_cli(args: &[String]) -> Result<(), String> {
    let Some(sub) = args.first().map(String::as_str) else {
        print_usage();
        return Ok(());
    };
    if matches!(sub, "-h" | "--help" | "help") {
        print_usage();
        return Ok(());
    }

    let cfg = Config::from_env()?;
    let pool = db::init_pool(&cfg.db_path)
        .await
        .map_err(|e| format!("db init failed: {e}"))?;

    match sub {
        "stats" => {
            let now = now_ms();
            let (users, admins): (i64, i64) = sqlx::query_as(
                "SELECT COUNT(*), COALESCE(SUM(CASE WHEN role = 'admin' AND is_disabled = 0 THEN 1 ELSE 0 END), 0) FROM users",
            )
            .fetch_one(&pool)
            .await
            .map_err(|e| e.to_string())?;
            let (sessions,): (i64,) =
                sqlx::query_as("SELECT COUNT(*) FROM sessions WHERE expires_at > ?")
                    .bind(now)
                    .fetch_one(&pool)
                    .await
                    .map_err(|e| e.to_string())?;
            let (live, total): (i64, i64) = sqlx::query_as(
                "SELECT COALESCE(SUM(CASE WHEN status IN ('active','paused') AND expires_at > ? THEN 1 ELSE 0 END), 0), COUNT(*) FROM listings",
            )
            .bind(now)
            .fetch_one(&pool)
            .await
            .map_err(|e| e.to_string())?;
            let (events,): (i64,) = sqlx::query_as("SELECT COUNT(*) FROM volunteer_events")
                .fetch_one(&pool)
                .await
                .map_err(|e| e.to_string())?;
            let (posts,): (i64,) = sqlx::query_as("SELECT COUNT(*) FROM community_posts")
                .fetch_one(&pool)
                .await
                .map_err(|e| e.to_string())?;
            let db_bytes = std::fs::metadata(&cfg.db_path).map(|m| m.len()).unwrap_or(0);

            println!("DB path:          {}", cfg.db_path.display());
            println!("DB size:          {} KB", db_bytes / 1024);
            println!("Users (admins):   {users} ({admins} active admins)");
            println!("Active sessions:  {sessions}");
            println!("Listings:         {live} live / {total} total");
            println!("Volunteer events: {events}");
            println!("Community posts:  {posts}");
        }

        "list-users" => {
            let rows = sqlx::query_as::<_, CliUserRow>(
                "SELECT username, role, is_disabled, email, phone
                 FROM users
                 ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, created_at ASC",
            )
            .fetch_all(&pool)
            .await
            .map_err(|e| e.to_string())?;

            println!(
                "{:<20} {:<7} {:<8} {:<28} {}",
                "USERNAME", "ROLE", "STATUS", "EMAIL", "PHONE"
            );
            for r in rows {
                println!(
                    "{:<20} {:<7} {:<8} {:<28} {}",
                    r.username,
                    r.role,
                    if r.is_disabled != 0 { "disabled" } else { "active" },
                    r.email.as_deref().unwrap_or("-"),
                    r.phone.as_deref().unwrap_or("-")
                );
            }
        }

        "create-admin" => {
            let username = parse_flag(args, "--username")
                .map(|s| s.trim().to_string())
                .filter(|s| s.chars().count() >= 3)
                .ok_or("missing or short --username (min 3 chars)")?;
            let email_raw = parse_flag(args, "--email");
            let phone_raw = parse_flag(args, "--phone");

            let email_pair =
                normalize_email(email_raw.as_deref()).map_err(|e| e.message)?;
            let phone_pair =
                normalize_phone(phone_raw.as_deref()).map_err(|e| e.message)?;
            if email_pair.is_none() && phone_pair.is_none() {
                return Err("provide --email, --phone, or both".into());
            }

            if !args.iter().any(|a| a == "--password-stdin") {
                return Err("pass --password-stdin and pipe the password via stdin".into());
            }
            let password = read_password_stdin()?;
            let password_hash = hash_password(password).await.map_err(|e| e.message)?;

            let username_lower = username.to_lowercase();
            let email_val = email_pair.as_ref().map(|(v, _)| v.clone());
            let email_lower = email_pair.as_ref().map(|(_, l)| l.clone());
            let phone_val = phone_pair.as_ref().map(|(v, _)| v.clone());
            let phone_norm = phone_pair.as_ref().map(|(_, n)| n.clone());
            let now = now_ms();
            let id = Uuid::new_v4().to_string();

            sqlx::query(
                "INSERT INTO users (id, username, username_lower, email, email_lower, phone, phone_normalized, role, is_disabled, password_hash, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 'admin', 0, ?, ?)",
            )
            .bind(&id)
            .bind(&username)
            .bind(&username_lower)
            .bind(&email_val)
            .bind(&email_lower)
            .bind(&phone_val)
            .bind(&phone_norm)
            .bind(&password_hash)
            .bind(now)
            .execute(&pool)
            .await
            .map_err(|e| format!("failed to create admin '{username}': {e}"))?;

            record_admin_audit(&pool, "cli", "create_admin", &username, None).await;
            println!("Created admin account '{username}'.");
        }

        "promote" | "demote" => {
            let username = args.get(1).ok_or("usage: sohom-admin promote|demote <username>")?;
            let role = if sub == "promote" { "admin" } else { "user" };
            let res = sqlx::query("UPDATE users SET role = ? WHERE username_lower = ?")
                .bind(role)
                .bind(username.to_lowercase())
                .execute(&pool)
                .await
                .map_err(|e| e.to_string())?;
            if res.rows_affected() == 0 {
                return Err(format!("user '{username}' not found"));
            }
            record_admin_audit(&pool, "cli", sub, username, Some(role)).await;
            println!("Updated '{username}' to role={role}.");
        }

        "disable" | "enable" => {
            let username = args.get(1).ok_or("usage: sohom-admin disable|enable <username>")?;
            let disabled = if sub == "disable" { 1 } else { 0 };
            let lower = username.to_lowercase();
            let res = sqlx::query("UPDATE users SET is_disabled = ? WHERE username_lower = ?")
                .bind(disabled)
                .bind(&lower)
                .execute(&pool)
                .await
                .map_err(|e| e.to_string())?;
            if res.rows_affected() == 0 {
                return Err(format!("user '{username}' not found"));
            }
            if disabled == 1 {
                let _ = sqlx::query(
                    "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE username_lower = ?)",
                )
                .bind(&lower)
                .execute(&pool)
                .await;
            }
            record_admin_audit(&pool, "cli", sub, username, None).await;
            println!("Updated '{username}' status to {}.", if disabled == 1 { "disabled" } else { "active" });
        }

        "reset-password" => {
            let username = args
                .get(1)
                .ok_or("usage: sohom-admin reset-password <username> --password-stdin")?;
            if !args.iter().any(|a| a == "--password-stdin") {
                return Err("pass --password-stdin and pipe the new password via stdin".into());
            }
            let password = read_password_stdin()?;
            let hash = hash_password(password).await.map_err(|e| e.message)?;
            let lower = username.to_lowercase();
            let res = sqlx::query("UPDATE users SET password_hash = ? WHERE username_lower = ?")
                .bind(&hash)
                .bind(&lower)
                .execute(&pool)
                .await
                .map_err(|e| e.to_string())?;
            if res.rows_affected() == 0 {
                return Err(format!("user '{username}' not found"));
            }
            let _ = sqlx::query(
                "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE username_lower = ?)",
            )
            .bind(&lower)
            .execute(&pool)
            .await;
            record_admin_audit(&pool, "cli", "reset_password", username, None).await;
            println!("Reset password and revoked sessions for '{username}'.");
        }

        "delete-user" => {
            let username = args.get(1).ok_or("usage: sohom-admin delete-user <username> [--force]")?;
            let force = args.iter().any(|a| a == "--force");
            let lower = username.to_lowercase();
            let row: Option<(String, String, i64)> = sqlx::query_as(
                "SELECT id, role, is_disabled FROM users WHERE username_lower = ?",
            )
            .bind(&lower)
            .fetch_optional(&pool)
            .await
            .map_err(|e| e.to_string())?;
            let Some((id, role, is_disabled)) = row else {
                return Err(format!("user '{username}' not found"));
            };
            if !force && role == "admin" && is_disabled == 0 {
                let (admins,): (i64,) = sqlx::query_as(
                    "SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_disabled = 0",
                )
                .fetch_one(&pool)
                .await
                .map_err(|e| e.to_string())?;
                if admins <= 1 {
                    return Err("refusing to delete the last active admin (pass --force to override)".into());
                }
            }
            sqlx::query("DELETE FROM users WHERE id = ?")
                .bind(&id)
                .execute(&pool)
                .await
                .map_err(|e| e.to_string())?;
            record_admin_audit(&pool, "cli", "delete_user", username, None).await;
            println!("Deleted user '{username}'.");
        }

        "delete-listing" => {
            let id = args.get(1).ok_or("usage: sohom-admin delete-listing <id>")?;
            let res = sqlx::query("DELETE FROM listings WHERE id = ?")
                .bind(id)
                .execute(&pool)
                .await
                .map_err(|e| e.to_string())?;
            record_admin_audit(&pool, "cli", "delete_listing", id, None).await;
            println!("Deleted {} listing(s).", res.rows_affected());
        }

        "delete-post" => {
            let id = args.get(1).ok_or("usage: sohom-admin delete-post <id>")?;
            let res = sqlx::query("DELETE FROM community_posts WHERE id = ?")
                .bind(id)
                .execute(&pool)
                .await
                .map_err(|e| e.to_string())?;
            record_admin_audit(&pool, "cli", "delete_post", id, None).await;
            println!("Deleted {} community post(s).", res.rows_affected());
        }

        "delete-event" => {
            let id = args.get(1).ok_or("usage: sohom-admin delete-event <id>")?;
            let res = sqlx::query("DELETE FROM volunteer_events WHERE id = ?")
                .bind(id)
                .execute(&pool)
                .await
                .map_err(|e| e.to_string())?;
            record_admin_audit(&pool, "cli", "delete_event", id, None).await;
            println!("Deleted {} volunteer event(s).", res.rows_affected());
        }

        "backup" => {
            let (filename, bytes) = run_hot_backup(&pool, &cfg.db_path, "cli")
                .await
                .map_err(|e| e.message)?;
            record_admin_audit(&pool, "cli", "backup", &filename, None).await;
            println!("Hot backup saved: {filename} ({} KB)", bytes / 1024);
        }

        "audit" => {
            let limit: i64 = args
                .get(1)
                .and_then(|s| s.parse().ok())
                .unwrap_or(20)
                .clamp(1, 200);
            let rows = sqlx::query_as::<_, CliAuditRow>(
                "SELECT actor_username, action, target, details, created_at
                 FROM admin_audit_log
                 ORDER BY created_at DESC
                 LIMIT ?",
            )
            .bind(limit)
            .fetch_all(&pool)
            .await
            .map_err(|e| e.to_string())?;
            for r in rows {
                println!(
                    "[{}] {} -> {} ({}) {}",
                    r.created_at,
                    r.actor_username,
                    r.action,
                    r.target,
                    r.details.as_deref().unwrap_or("")
                );
            }
        }

        _ => {
            print_usage();
            return Err(format!("unknown subcommand '{sub}'"));
        }
    }

    pool.close().await;
    Ok(())
}
