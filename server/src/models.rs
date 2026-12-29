use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};

pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeoPoint {
    pub latitude: f64,
    pub longitude: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub accuracy: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub timestamp: Option<f64>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClaimDto {
    pub id: String,
    pub claimer: String,
    pub pin: String,
    pub picked_up_at: Option<i64>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FoodListingDto {
    pub id: String,
    pub title: String,
    pub description: String,
    pub servings: i64,
    pub remaining_servings: i64,
    pub server_name: String,
    pub location: GeoPoint,
    /// True when the server already replaced exact coordinates with a fuzzy area.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub location_approximate: Option<bool>,
    pub status: String,
    pub created_at: i64,
    pub expires_at: i64,
    pub claims: Vec<ClaimDto>,
    pub tags: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub distance_km: Option<f64>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserStatsDto {
    pub meals_shared: i64,
    pub servings_claimed: i64,
    pub active_broadcasts: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEntryDto {
    pub id: String,
    pub title: Option<String>,
    pub timestamp: i64,
    #[serde(rename = "type")]
    pub mutation_type: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VolunteerShiftDto {
    pub id: String,
    pub starts_at: i64,
    pub ends_at: i64,
    pub slots: i64,
    pub volunteers: Vec<String>,
    /// Filled for the event's organizer only.
    pub contacts: Vec<VolunteerContactDto>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VolunteerContactDto {
    pub username: String,
    pub full_name: String,
    pub phone: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VolunteerEventDto {
    pub id: String,
    pub title: String,
    pub place: String,
    pub notes: String,
    pub organizer: String,
    pub created_at: i64,
    pub shifts: Vec<VolunteerShiftDto>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PostRsvpDto {
    pub username: String,
    pub status: String,
    pub updated_at: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PostCommentDto {
    pub id: String,
    pub author: String,
    pub body: String,
    pub created_at: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommunityPostDto {
    pub id: String,
    pub kind: String,
    pub title: String,
    pub body: String,
    pub author: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub org_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub area: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub when_label: Option<String>,
    pub partner_orgs: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub funding_goal_bdt: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub funding_raised_bdt: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cta_label: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cta_url: Option<String>,
    pub rsvps: Vec<PostRsvpDto>,
    pub comments: Vec<PostCommentDto>,
    pub created_at: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthUserDto {
    pub username: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub account_type: String,
    pub created_at: i64,
    pub avatar_url: Option<String>,
    pub is_admin: bool,
}
