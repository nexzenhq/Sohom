use std::{env, net::SocketAddr, path::PathBuf};

/// Runtime configuration loaded from environment variables (or `.env`).
#[derive(Clone, Debug)]
pub struct Config {
    pub bind_addr: SocketAddr,
    pub db_path: PathBuf,
    pub avatar_dir: PathBuf,
    /// Server-only salt mixed into deterministic coordinate fuzzing so strangers
    /// cannot reverse-engineer exact pickup spots from listing IDs.
    pub privacy_salt: String,
    /// Browser origins allowed by CORS, comma separated. Empty blocks them all; the
    /// phone app is not a browser, so it never needs this.
    pub allowed_origins: String,
    /// Only for servers behind Cloudflare Tunnel. Anywhere else a client can forge the header.
    pub trust_cf_header: bool,
    pub public_base_url: Option<String>,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let _ = dotenvy::dotenv();

        let bind_raw = env::var("SOHOM_BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:3000".into());
        let bind_addr: SocketAddr = bind_raw
            .parse()
            .map_err(|e| format!("Invalid SOHOM_BIND_ADDR '{bind_raw}': {e}"))?;

        let db_path = PathBuf::from(
            env::var("SOHOM_DB_PATH").unwrap_or_else(|_| "/mnt/ssd/sohom/db/sohom.db".into()),
        );
        let avatar_dir = PathBuf::from(
            env::var("SOHOM_AVATAR_DIR").unwrap_or_else(|_| "/mnt/ssd/sohom/avatars".into()),
        );
        let privacy_salt = env::var("SOHOM_PRIVACY_SALT")
            .unwrap_or_default()
            .trim()
            .to_string();
        // A guessable salt would let anyone undo the blur on pickup spots.
        if privacy_salt.len() < 32 && !cfg!(debug_assertions) {
            return Err(
                "SOHOM_PRIVACY_SALT must be at least 32 characters. Generate one with: openssl rand -hex 32"
                    .into(),
            );
        }
        let allowed_origins = env::var("SOHOM_ALLOWED_ORIGINS").unwrap_or_default();
        let trust_cf_header = env::var("SOHOM_TRUST_CF_HEADER").is_ok_and(|v| v.trim() == "true");
        let public_base_url = env::var("SOHOM_PUBLIC_BASE_URL")
            .ok()
            .map(|s| s.trim().trim_end_matches('/').to_string())
            .filter(|s| !s.is_empty());

        Ok(Self {
            bind_addr,
            db_path,
            avatar_dir,
            privacy_salt,
            allowed_origins,
            trust_cf_header,
            public_base_url,
        })
    }
}
