export type Role = "looking" | "serving";
export type FoodRole = Role | null;

export interface GeoPoint {
	latitude: number;
	longitude: number;
	accuracy?: number | null;
	timestamp?: number;
}

export interface AuthSession {
	username: string;
	signedInAt: number;
}

export interface UserAccount {
	username: string;
	password: string;
	createdAt: number;
}

export type ListingStatus = "active" | "paused" | "claimed" | "expired";

export interface FoodListing {
	id: string;
	title: string;
	description: string;
	servings: number;
	remainingServings: number;
	serverName: string;
	location: GeoPoint;
	status: ListingStatus;
	createdAt: number;
	expiresAt: number;
	claimedBy: string[];
	distanceKm?: number;
}

export type MutationType =
	| "create"
	| "edit"
	| "extend"
	| "renew"
	| "pause"
	| "resume"
	| "claim";

export interface QueuedMutation {
	id: string;
	type: MutationType;
	payload: Record<string, unknown>;
	createdAt: number;
}

export type NoticeLevel = "info" | "success" | "warning" | "error";

export interface UiNotice {
	id: string;
	level: NoticeLevel;
	message: string;
	autoHideMs?: number;
}

export type Language = "en" | "bn";

export interface UserPreferences {
	defaultRole: FoodRole;
	language: Language;
	notificationsEnabled: boolean;
	devPerfMonitorEnabled: boolean;
}

/** Why sign-in or sign-up failed. The UI turns it into copy in the user's language. */
export type AuthError =
	| "missingFields"
	| "invalidCredentials"
	| "usernameTooShort"
	| "passwordTooShort"
	| "usernameReserved"
	| "usernameTaken";

export interface UserStats {
	mealsShared: number;
	servingsClaimed: number;
	activeBroadcasts: number;
}

export interface ActivityEntry {
	id: string;
	/** Title of the listing it touched, or null if that listing is gone. */
	title: string | null;
	timestamp: number;
	type: MutationType;
}
