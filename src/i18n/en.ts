import type { RoleKey } from "@/lib/design-tokens";
import type { AuthError, ListingStatus, MutationType } from "@/types/food";

/**
 * English UI copy, and the shape every other language must match.
 * Numbers go through `num` so each language can use its own digits.
 */
export const en = {
	num: (n: number | string) => String(n),
	km: (km: number | string) => `${km} km`,
	kmAway: (km: string) => `${km} km away`,
	left: (n: number) => `${n} left`,

	common: {
		goBack: "Go back",
		close: "Close",
		dismiss: "Dismiss",
		nearby: "Nearby",
	},

	language: {
		title: "Language",
		/** Label of the header button, written in the language it switches to. */
		switchTo: "বাংলা",
		switchHint: "Switch the app to Bangla",
	},

	role: {
		none: "No role yet",
		looking: "Looking for food",
		serving: "Serving food",
	} satisfies Record<RoleKey, string>,

	status: {
		active: "Live",
		paused: "Paused",
		claimed: "All claimed",
		expired: "Expired",
	} satisfies Record<ListingStatus, string>,

	welcome: {
		lead: "Share food,",
		highlight: "feed",
		line: "your neighbors.",
		subtitle: "Find free meals nearby or share what you have, live on the map.",
		openProfile: "Open profile",
	},

	auth: {
		signIn: "Sign in",
		createAccount: "Create account",
		username: "Username",
		usernamePlaceholder: "Your username",
		password: "Password",
		passwordPlaceholder: "Your password",
		newPasswordPlaceholder: "At least 4 characters",
		showPassword: "Show password",
		hidePassword: "Hide password",
		confirmPassword: "Confirm password",
		confirmPlaceholder: "Type it again",
		passwordsMismatch: "Passwords do not match.",
		welcomeBack: "Welcome back.",
		accountCreated: "Account created. You're signed in.",
		restoring: "Restoring your session...",
		errors: {
			missingFields: "Please enter a username and password.",
			invalidCredentials: "Invalid username or password.",
			usernameTooShort: "Username must be at least 3 characters.",
			passwordTooShort: "Password must be at least 4 characters.",
			usernameReserved: "That username is reserved.",
			usernameTaken: "An account with that username already exists.",
		} satisfies Record<AuthError, string>,
	},

	home: {
		hello: "Hello",
		there: "there",
		heroLine: {
			none: "What's the plan today?",
			looking: "Hungry? Food is nearby.",
			serving: "Ready to share a meal?",
		} satisfies Record<RoleKey, string>,
		chooseMode: "Choose a mode",
		mealsNearby: "Meals nearby",
		youreSharing: "You're sharing",
		claimed: "Claimed",
		lookingTile: "Find free meals near you",
		servingTile: "Share a meal from where you are",
		current: "Current",
		opensMap: (title: string) => `${title}. Opens the map.`,
	},

	broadcast: {
		noMealYet: "No meal shared yet",
		noMealHint: "Open the map to broadcast food at your live location.",
		startSharing: "Start sharing",
		yours: "Your broadcast",
		servingsLeft: (left: number, total: number) => `${left} of ${total} servings left`,
		renew: "Renew 1 hr",
		shareNew: "Share new",
		pause: "Pause",
		resume: "Resume",
		extend: "+30 min",
		edit: "Edit",
	},

	form: {
		newTitle: "Share a meal",
		editTitle: "Edit your meal",
		title: "What are you sharing?",
		titlePlaceholder: "e.g. Rice and curry",
		details: "Details (optional)",
		detailsPlaceholder: "Pickup notes, allergens, packaging",
		servings: "Servings",
		fewer: "Fewer servings",
		more: "More servings",
		alreadyClaimed: (n: number) => `${n} already claimed`,
		post: "Post meal",
		save: "Save changes",
		cancel: "Cancel",
		needGps: "Waiting for your live location...",
		notFound: "This broadcast is no longer live.",
	},

	nearby: {
		title: "Nearby meals",
		finding: "Finding your location...",
		empty: (km: number) => `No meals within ${km} km right now. Try a wider radius.`,
	},

	activity: {
		title: "Recent activity",
		empty: "Nothing yet. Claim a meal or share one and it shows up here.",
		fallbackTitle: "Food drop",
		entry: {
			create: (title: string) => `Broadcasted: ${title}`,
			edit: (title: string) => `Edited: ${title}`,
			extend: (title: string) => `Extended +30m: ${title}`,
			renew: (title: string) => `Renewed for 1 hr: ${title}`,
			pause: (title: string) => `Paused: ${title}`,
			resume: (title: string) => `Resumed: ${title}`,
			claim: (title: string) => `Claimed 1 serving: ${title}`,
		} satisfies Record<MutationType, (title: string) => string>,
	},

	notice: {
		broadcastLive: (title: string) => `Broadcast live: ${title}`,
		edited: "Broadcast updated.",
		actionFailed: "Something went wrong. Please try again.",
		expiredNow: "Broadcast expired (dev).",
		extended: "Broadcast extended by 30 minutes.",
		renewed: "Broadcast renewed for 1 hour.",
		tooLateToRenew: "Too late to renew. Share a fresh meal instead.",
		paused: "Broadcast paused.",
		resumed: "Broadcast resumed.",
		claimed: (left: number) => `Claimed 1 serving (${left} left).`,
		unavailable: "Listing is no longer available.",
		demoReset: "Cached data cleared and demo listings reset.",
		photoAccess: "Allow photo access to set a profile picture.",
		photoUpdated: "Profile picture updated.",
		photoRemoved: "Profile picture removed.",
		defaultModeSaved: "Default mode saved.",
		radiusSet: (km: number) => `Search radius set to ${km} km.`,
	},

	profile: {
		title: "Profile",
		signedOut: "You're signed out",
		signedOutHint: "Sign in on the home screen to manage your photo and preferences.",
		goToSignIn: "Go to sign in",
		changePhoto: "Change profile photo",
		addPhoto: "Add profile photo",
		removePhoto: "Remove photo",
		mealsShared: "Meals shared",
		claimed: "Claimed",
		liveNow: "Live now",
		preferences: "Preferences",
		startMode: "Start in this mode",
		askMe: "Ask me",
		looking: "Looking",
		serving: "Serving",
		searchRadius: "Search radius",
		notices: "In-app notices",
		noticesHint: "Short messages after actions",
		perfMonitor: "Map perf monitor",
		perfMonitorHint: "Dev only: shows WebView sync stats",
		account: "Account",
		resetDemo: "Reset demo listings",
		expireNow: "Expire my broadcast now",
		signOut: "Sign out",
	},

	map: {
		locationOff: "Location is off",
		weakGps: "GPS signal is weak",
		finding: "Finding you...",
		live: "Live location",
		togglePerf: "Toggle perf monitor",
		nearbyCount: (n: number) => `${n} nearby`,
		loading: "Loading the map and your location...",
		locationOffHint: "Allow location access to see meals around you.",
		allowLocation: "Allow location",
		centerOnMe: "Center on my location",
		by: (name: string) => `by ${name}`,
		portions: (left: number, total: number) => `${left}/${total} left`,
		claim: "Claim 1 serving",
		notAvailable: "Not available",
		shareHere: "Share a meal here",
		shareHereHint: "Post a meal at your live location.",
		startBroadcast: "Start broadcast",
		summary: (left: number, total: number, status: string) =>
			`${left}/${total} servings · ${status}`,
		you: "(You)",
		yourLocation: "Your live location",
		liveGps: "Live GPS",
		webBlocked: "Location is blocked in this browser.",
		webMealsWithin: (n: number, km: number) => `${n} meals within ${km} km`,
	},

	error: {
		title: "Something went wrong",
		fallback: "An unexpected error occurred.",
		retry: "Try again",
	},
};

export type Strings = typeof en;
