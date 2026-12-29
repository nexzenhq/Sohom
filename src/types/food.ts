export type Role = "looking" | "serving";
export type FoodRole = Role | null;
export type AccountType = "general" | "host";

/** Maps an account type to the internal role used by meal queries and screens. */
export const accountRole = (accountType: AccountType): Role =>
	accountType === "host" ? "serving" : "looking";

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
	accountType?: AccountType;
	isAdmin?: boolean;
	signedInAt: number;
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

export type NoticeLevel = "info" | "success" | "warning" | "error";

export interface UiNotice {
	id: string;
	level: NoticeLevel;
	message: string;
	autoHideMs?: number;
}

export type Language = "en" | "bn";

export type ExploreView = "map" | "list";

export type ThemePreference = "system" | "light" | "dark";

export interface UserPreferences {
	language: Language;
	/** Light, dark, or follow system appearance. */
	theme: ThemePreference;
	/** Map or text list on the explore screen. The list skips map tiles, so it suits slow data. */
	exploreView: ExploreView;
	/** True once the welcome screen is done. Location is only requested after it. */
	hasOnboarded: boolean;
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
	| "usernameTaken"
	| "contactRequired"
	| "invalidEmail"
	| "invalidPhone"
	| "emailTaken"
	| "phoneTaken"
	| "tooManyAttempts"
	| "networkError";

export interface UserStats {
	mealsShared: number;
	servingsClaimed: number;
	activeBroadcasts: number;
}
