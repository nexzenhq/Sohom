use std::io::Cursor;

use axum::{
    body::Bytes,
    extract::{Multipart, Path, State},
    http::{header, HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use image::{codecs::jpeg::JpegEncoder, imageops::FilterType};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::FromRow;
use uuid::Uuid;

use crate::{
    auth::{generate_token, hash_password, hash_token, verify_password, AuthUser, MIN_PASSWORD_CHARS, SESSION_TTL_MS},
    error::AppError,
    models::{now_ms, AuthUserDto},
    AppState,
};

const MAX_AVATAR_BYTES: usize = 5 * 1024 * 1024;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterRequest {
    pub username: String,
    pub password: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub account_type: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginRequest {
    #[serde(alias = "username")]
    pub identifier: String,
    pub password: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProfileRequest {
    pub email: Option<String>,
    pub phone: Option<String>,
    pub account_type: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthResponse {
    pub token: String,
    pub user: AuthUserDto,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MeResponse {
    pub user: AuthUserDto,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AvatarResponse {
    pub avatar_url: Option<String>,
}

#[derive(FromRow)]
struct UserRow {
    id: String,
    username: String,
    email: Option<String>,
    phone: Option<String>,
    account_type: String,
    role: String,
    is_disabled: i64,
    password_hash: String,
    avatar_file: Option<String>,
    created_at: i64,
}

pub fn avatar_url_for(state: &AppState, file: Option<&str>) -> Option<String> {
    let f = file?;
    if let Some(base) = &state.config.public_base_url {
        Some(format!("{base}/v1/avatars/{f}"))
    } else {
        Some(format!("/v1/avatars/{f}"))
    }
}

fn normalize_account_type(raw: Option<&str>) -> String {
    match raw.map(str::trim) {
        Some("host") => "host".to_string(),
        _ => "general".to_string(),
    }
}

fn to_user_dto(
    state: &AppState,
    username: String,
    email: Option<String>,
    phone: Option<String>,
    account_type: String,
    created_at: i64,
    avatar_file: Option<&str>,
    is_admin: bool,
) -> AuthUserDto {
    AuthUserDto {
        username,
        email,
        phone,
        account_type,
        created_at,
        avatar_url: avatar_url_for(state, avatar_file),
        is_admin,
    }
}

/// Validates and normalizes an email address. Returns None if input is blank.
pub fn normalize_email(raw: Option<&str>) -> Result<Option<(String, String)>, AppError> {
    let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return Ok(None);
    };
    if s.len() > 160 || s.contains(char::is_whitespace) {
        return Err(AppError::bad_request("invalidEmail", "Invalid email address"));
    }
    let parts: Vec<&str> = s.split('@').collect();
    if parts.len() != 2 || parts[0].is_empty() || parts[1].len() < 3 {
        return Err(AppError::bad_request("invalidEmail", "Invalid email address"));
    }
    let domain = parts[1];
    let Some(dot) = domain.rfind('.') else {
        return Err(AppError::bad_request("invalidEmail", "Invalid email address"));
    };
    if dot == 0 || domain.len() - dot - 1 < 2 {
        return Err(AppError::bad_request("invalidEmail", "Invalid email address"));
    }
    let lower = s.to_lowercase();
    Ok(Some((lower.clone(), lower)))
}

/// Normalizes phone numbers to a canonical E.164-like string.
/// Converts Bangladesh local 01XXXXXXXXX numbers to +8801XXXXXXXXX automatically.
pub fn normalize_phone(raw: Option<&str>) -> Result<Option<(String, String)>, AppError> {
    let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return Ok(None);
    };
    let mut digits = String::with_capacity(s.len());
    let has_plus = s.starts_with('+');
    for ch in s.chars() {
        if ch.is_ascii_digit() {
            digits.push(ch);
        } else if !matches!(ch, '+' | ' ' | '-' | '(' | ')' | '.') {
            return Err(AppError::bad_request("invalidPhone", "Invalid phone number"));
        }
    }
    if digits.len() < 8 || digits.len() > 15 {
        return Err(AppError::bad_request("invalidPhone", "Invalid phone number"));
    }
    let normalized = if !has_plus && digits.len() == 11 && digits.starts_with("01") {
        format!("+880{}", &digits[1..])
    } else if !has_plus && digits.len() == 13 && digits.starts_with("8801") {
        format!("+{digits}")
    } else if has_plus {
        format!("+{digits}")
    } else {
        format!("+{digits}")
    };
    Ok(Some((normalized.clone(), normalized)))
}

fn try_normalize_phone_lookup(raw: &str) -> Option<String> {
    normalize_phone(Some(raw)).ok().flatten().map(|(_, n)| n)
}

pub async fn register(
    State(state): State<AppState>,
    Json(req): Json<RegisterRequest>,
) -> Result<(StatusCode, Json<AuthResponse>), AppError> {
    let username = req.username.trim().to_string();
    let password = req.password.trim().to_string();

    if username.is_empty() || password.is_empty() {
        return Err(AppError::bad_request(
            "missingFields",
            "Username and password are required",
        ));
    }
    if username.chars().count() < 3 || username.chars().count() > 32 {
        return Err(AppError::bad_request(
            "usernameTooShort",
            "Username must be 3 to 32 characters",
        ));
    }
    if password.chars().count() < MIN_PASSWORD_CHARS {
        return Err(AppError::bad_request(
            "passwordTooShort",
            format!("Password must be at least {MIN_PASSWORD_CHARS} characters"),
        ));
    }

    let email_pair = normalize_email(req.email.as_deref())?;
    let phone_pair = normalize_phone(req.phone.as_deref())?;

    if email_pair.is_none() && phone_pair.is_none() {
        return Err(AppError::bad_request(
            "contactRequired",
            "Provide an email address, a phone number, or both",
        ));
    }

    let username_lower = username.to_lowercase();
    let email_val = email_pair.as_ref().map(|(v, _)| v.clone());
    let email_lower = email_pair.as_ref().map(|(_, l)| l.clone());
    let phone_val = phone_pair.as_ref().map(|(v, _)| v.clone());
    let phone_norm = phone_pair.as_ref().map(|(_, n)| n.clone());

    let taken_user: Option<(String,)> =
        sqlx::query_as("SELECT id FROM users WHERE username_lower = ?")
            .bind(&username_lower)
            .fetch_optional(&state.db)
            .await?;
    if taken_user.is_some() {
        return Err(AppError::conflict("usernameTaken", "Username already exists"));
    }

    if let Some(ref em) = email_lower {
        let taken_email: Option<(String,)> =
            sqlx::query_as("SELECT id FROM users WHERE email_lower = ?")
                .bind(em)
                .fetch_optional(&state.db)
                .await?;
        if taken_email.is_some() {
            return Err(AppError::conflict("emailTaken", "Email already registered"));
        }
    }

    if let Some(ref ph) = phone_norm {
        let taken_phone: Option<(String,)> =
            sqlx::query_as("SELECT id FROM users WHERE phone_normalized = ?")
                .bind(ph)
                .fetch_optional(&state.db)
                .await?;
        if taken_phone.is_some() {
            return Err(AppError::conflict("phoneTaken", "Phone number already registered"));
        }
    }

    let password_hash = hash_password(password).await?;
    let account_type = normalize_account_type(req.account_type.as_deref());
    let user_id = Uuid::new_v4().to_string();
    let now = now_ms();
    let (raw_token, token_hash) = generate_token();

    let mut tx = state.db.begin().await?;
    sqlx::query(
        "INSERT INTO users (id, username, username_lower, email, email_lower, phone, phone_normalized, account_type, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&user_id)
    .bind(&username)
    .bind(&username_lower)
    .bind(&email_val)
    .bind(&email_lower)
    .bind(&phone_val)
    .bind(&phone_norm)
    .bind(&account_type)
    .bind(&password_hash)
    .bind(now)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        let msg = e.to_string();
        if msg.contains("username_lower") {
            AppError::conflict("usernameTaken", "Username already exists")
        } else if msg.contains("email_lower") {
            AppError::conflict("emailTaken", "Email already registered")
        } else if msg.contains("phone_normalized") {
            AppError::conflict("phoneTaken", "Phone number already registered")
        } else {
            AppError::from(e)
        }
    })?;

    sqlx::query(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    )
    .bind(&token_hash)
    .bind(&user_id)
    .bind(now)
    .bind(now + SESSION_TTL_MS)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    let user = to_user_dto(
        &state,
        username,
        email_val,
        phone_val,
        account_type,
        now,
        None,
        false,
    );
    Ok((
        StatusCode::CREATED,
        Json(AuthResponse {
            token: raw_token,
            user,
        }),
    ))
}

pub async fn login(
    State(state): State<AppState>,
    Json(req): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, AppError> {
    let ident = req.identifier.trim();
    let password = req.password.trim().to_string();
    if ident.is_empty() || password.is_empty() {
        return Err(AppError::bad_request(
            "missingFields",
            "Identifier and password are required",
        ));
    }

    let ident_lower = ident.to_lowercase();
    let phone_guess = try_normalize_phone_lookup(ident);

    let row = sqlx::query_as::<_, UserRow>(
        "SELECT id, username, email, phone, account_type, role, is_disabled, password_hash, avatar_file, created_at
         FROM users
         WHERE username_lower = ?
            OR email_lower = ?
            OR (? IS NOT NULL AND phone_normalized = ?)
         LIMIT 1",
    )
    .bind(&ident_lower)
    .bind(&ident_lower)
    .bind(&phone_guess)
    .bind(&phone_guess)
    .fetch_optional(&state.db)
    .await?;

    // Unknown names are counted too, so a lock never reveals which accounts exist.
    let attempt_key = match &row {
        Some(user) => user.id.clone(),
        None => hash_token(&ident_lower),
    };
    state.login_attempts.begin(&attempt_key)?;

    let Some(user) = row else {
        return Err(AppError::unauthorized(
            "invalidCredentials",
            "Invalid login credentials",
        ));
    };

    if user.is_disabled != 0 {
        return Err(AppError::forbidden("This account has been disabled"));
    }

    if !verify_password(password, user.password_hash).await? {
        return Err(AppError::unauthorized(
            "invalidCredentials",
            "Invalid login credentials",
        ));
    }

    state.login_attempts.clear(&attempt_key);

    let now = now_ms();
    let (raw_token, token_hash) = generate_token();
    sqlx::query(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    )
    .bind(&token_hash)
    .bind(&user.id)
    .bind(now)
    .bind(now + SESSION_TTL_MS)
    .execute(&state.db)
    .await?;

    let is_admin = user.role == "admin";
    let dto = to_user_dto(
        &state,
        user.username,
        user.email,
        user.phone,
        user.account_type,
        user.created_at,
        user.avatar_file.as_deref(),
        is_admin,
    );
    Ok(Json(AuthResponse {
        token: raw_token,
        user: dto,
    }))
}

pub async fn me(State(state): State<AppState>, user: AuthUser) -> Json<MeResponse> {
    let is_admin = user.is_admin();
    let dto = to_user_dto(
        &state,
        user.username,
        user.email,
        user.phone,
        user.account_type,
        user.created_at,
        user.avatar_file.as_deref(),
        is_admin,
    );
    Json(MeResponse { user: dto })
}

pub async fn update_profile(
    State(state): State<AppState>,
    user: AuthUser,
    Json(req): Json<UpdateProfileRequest>,
) -> Result<Json<MeResponse>, AppError> {
    let next_email = match req.email {
        Some(ref raw) => normalize_email(Some(raw))?,
        None => user.email.as_ref().map(|e| (e.clone(), e.to_lowercase())),
    };
    let next_phone = match req.phone {
        Some(ref raw) => normalize_phone(Some(raw))?,
        None => user.phone.as_ref().map(|p| (p.clone(), p.clone())),
    };

    if next_email.is_none() && next_phone.is_none() {
        return Err(AppError::bad_request(
            "contactRequired",
            "Keep at least an email or phone number on your account",
        ));
    }

    let email_val = next_email.as_ref().map(|(v, _)| v.clone());
    let email_lower = next_email.as_ref().map(|(_, l)| l.clone());
    let phone_val = next_phone.as_ref().map(|(v, _)| v.clone());
    let phone_norm = next_phone.as_ref().map(|(_, n)| n.clone());

    if let Some(ref em) = email_lower {
        let conflict: Option<(String,)> =
            sqlx::query_as("SELECT id FROM users WHERE email_lower = ? AND id != ?")
                .bind(em)
                .bind(&user.id)
                .fetch_optional(&state.db)
                .await?;
        if conflict.is_some() {
            return Err(AppError::conflict("emailTaken", "Email already registered"));
        }
    }

    if let Some(ref ph) = phone_norm {
        let conflict: Option<(String,)> =
            sqlx::query_as("SELECT id FROM users WHERE phone_normalized = ? AND id != ?")
                .bind(ph)
                .bind(&user.id)
                .fetch_optional(&state.db)
                .await?;
        if conflict.is_some() {
            return Err(AppError::conflict("phoneTaken", "Phone number already registered"));
        }
    }

    let next_account_type = match req.account_type.as_deref() {
        Some(raw) => normalize_account_type(Some(raw)),
        None => user.account_type.clone(),
    };

    sqlx::query(
        "UPDATE users SET email = ?, email_lower = ?, phone = ?, phone_normalized = ?, account_type = ? WHERE id = ?",
    )
    .bind(&email_val)
    .bind(&email_lower)
    .bind(&phone_val)
    .bind(&phone_norm)
    .bind(&next_account_type)
    .bind(&user.id)
    .execute(&state.db)
    .await?;

    let is_admin = user.is_admin();
    let dto = to_user_dto(
        &state,
        user.username,
        email_val,
        phone_val,
        next_account_type,
        user.created_at,
        user.avatar_file.as_deref(),
        is_admin,
    );
    Ok(Json(MeResponse { user: dto }))
}

pub async fn logout(State(state): State<AppState>, user: AuthUser) -> Result<StatusCode, AppError> {
    sqlx::query("DELETE FROM sessions WHERE token_hash = ?")
        .bind(&user.token_hash)
        .execute(&state.db)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

/// Uploads, center-crops, and compresses a user avatar to a tiny 256x256 JPEG on the SSD.
pub async fn upload_avatar(
    State(state): State<AppState>,
    user: AuthUser,
    mut multipart: Multipart,
) -> Result<Json<AvatarResponse>, AppError> {
    let mut raw_bytes: Option<Bytes> = None;
    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::bad_request("invalidUpload", e.to_string()))?
    {
        let data = field
            .bytes()
            .await
            .map_err(|e| AppError::bad_request("invalidUpload", e.to_string()))?;
        if !data.is_empty() {
            if data.len() > MAX_AVATAR_BYTES {
                return Err(AppError::bad_request(
                    "fileTooLarge",
                    "Avatar must be under 5 MB",
                ));
            }
            raw_bytes = Some(data);
            break;
        }
    }

    let input = raw_bytes
        .ok_or_else(|| AppError::bad_request("missingFile", "No image file provided"))?;

    let encoded = tokio::task::spawn_blocking(move || -> Result<Vec<u8>, AppError> {
        let img = image::load_from_memory(&input)
            .map_err(|_| AppError::bad_request("invalidImage", "Unsupported or corrupt image"))?;
        let resized = img.resize_to_fill(256, 256, FilterType::Lanczos3).to_rgb8();
        let mut buf = Cursor::new(Vec::with_capacity(16_384));
        let mut enc = JpegEncoder::new_with_quality(&mut buf, 82);
        enc.encode_image(&resized)
            .map_err(|e| AppError::internal(format!("jpeg encode failed: {e}")))?;
        Ok(buf.into_inner())
    })
    .await
    .map_err(AppError::internal)??;

    let mut hasher = Sha256::new();
    hasher.update(&encoded);
    hasher.update(user.id.as_bytes());
    let filename = format!("{}.jpg", &hex::encode(hasher.finalize())[..24]);

    tokio::fs::create_dir_all(&state.config.avatar_dir)
        .await
        .map_err(AppError::internal)?;

    let final_path = state.config.avatar_dir.join(&filename);
    let tmp_path = state
        .config
        .avatar_dir
        .join(format!(".tmp-{}.jpg", Uuid::new_v4()));
    tokio::fs::write(&tmp_path, &encoded)
        .await
        .map_err(AppError::internal)?;
    tokio::fs::rename(&tmp_path, &final_path)
        .await
        .map_err(AppError::internal)?;

    sqlx::query("UPDATE users SET avatar_file = ? WHERE id = ?")
        .bind(&filename)
        .bind(&user.id)
        .execute(&state.db)
        .await?;

    if let Some(old) = user.avatar_file.as_deref() {
        if old != filename {
            let _ = tokio::fs::remove_file(state.config.avatar_dir.join(old)).await;
        }
    }

    Ok(Json(AvatarResponse {
        avatar_url: avatar_url_for(&state, Some(&filename)),
    }))
}

pub async fn delete_avatar(
    State(state): State<AppState>,
    user: AuthUser,
) -> Result<Json<AvatarResponse>, AppError> {
    sqlx::query("UPDATE users SET avatar_file = NULL WHERE id = ?")
        .bind(&user.id)
        .execute(&state.db)
        .await?;
    if let Some(old) = user.avatar_file.as_deref() {
        let _ = tokio::fs::remove_file(state.config.avatar_dir.join(old)).await;
    }
    Ok(Json(AvatarResponse { avatar_url: None }))
}

pub async fn get_avatar(
    State(state): State<AppState>,
    Path(filename): Path<String>,
) -> Result<impl IntoResponse, AppError> {
    let valid = filename.len() <= 64
        && filename.ends_with(".jpg")
        && filename[..filename.len() - 4]
            .chars()
            .all(|c| c.is_ascii_hexdigit());
    if !valid {
        return Err(AppError::not_found("Avatar not found"));
    }

    let path = state.config.avatar_dir.join(&filename);
    let bytes = tokio::fs::read(&path)
        .await
        .map_err(|_| AppError::not_found("Avatar not found"))?;

    let mut headers = HeaderMap::new();
    headers.insert(header::CONTENT_TYPE, "image/jpeg".parse().unwrap());
    headers.insert(
        header::CACHE_CONTROL,
        "public, max-age=31536000, immutable".parse().unwrap(),
    );

    Ok((headers, bytes))
}
