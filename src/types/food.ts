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
	email?: string | null;
	phone?: string | null;
	isAdmin?: boolean;
	signedInAt: number;
}

export interface UserAccount {
	username: string;
	email?: string | null;
	phone?: string | null;
	password: string;
	createdAt: number;
}

export type ListingStatus = "active" | "paused" | "claimed" | "expired";

/** What a server can say about their food. "nuts" means it contains nuts. */
export const FOOD_TAGS = ["veg", "halal", "sealed", "nuts"] as const;
export type FoodTag = (typeof FOOD_TAGS)[number];

/** One claimed serving. The PIN (or its QR) confirms the handoff. */
export interface Claim {
	id: string;
	claimer: string;
	pin: string;
	/** Set when the server confirms the PIN. */
	pickedUpAt: number | null;
}

export interface FoodListing {
	id: string;
	title: string;
	description: string;
	servings: number;
	remainingServings: number;
	serverName: string;
	location: GeoPoint;
	/** Set by the server when coordinates are already fuzzed for privacy. */
	locationApproximate?: boolean;
	status: ListingStatus;
	createdAt: number;
	expiresAt: number;
	/** One entry per claimed serving. */
	claims: Claim[];
	/** Optional: listings saved before tags existed have none. */
	tags?: FoodTag[];
	distanceKm?: number;
}

export type MutationType =
	| "create"
	| "edit"
	| "extend"
	| "renew"
	| "pause"
	| "resume"
	| "claim"
	| "unclaim"
	| "pickup";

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

export type ExploreView = "map" | "list";

export interface UserPreferences {
	defaultRole: FoodRole;
	language: Language;
	/** Map or text list on the explore screen. The list skips map tiles, so it suits slow data. */
	exploreView: ExploreView;
	/** True once the welcome screen is done. Location is only requested after it. */
	hasOnboarded: boolean;
	notificationsEnabled: boolean;
	devPerfMonitorEnabled: boolean;
	/** Low-end phones: turns off decorative animation. */
	liteMode: boolean;
}

/** Why sign-in or sign-up failed. The UI turns it into copy in the user's language. */
export type AuthError =
	| "missingFields"
	| "invalidCredentials"
	| "usernameTooShort"
	| "passwordTooShort"
	| "usernameReserved"
	| "usernameTaken"
	| "contactRequired"
	| "invalidEmail"
	| "invalidPhone"
	| "emailTaken"
	| "phoneTaken"
	| "networkError";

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
