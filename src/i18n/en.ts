import type { RoleKey } from "@/lib/design-tokens";
import type { CommunityFilter, PostKind } from "@/types/community";
import type { AuthError, FoodTag, ListingStatus, MutationType } from "@/types/food";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

/**
 * English UI copy, and the shape every other language must match.
 * Numbers go through `num` so each language can use its own digits.
 */
export const en = {
	num: (n: number | string) => String(n),
	km: (km: number | string) => `${km} km`,
	kmAway: (km: string) => `${km} km away`,
	left: (n: number) => `${n} left`,
	timeLeft: (min: number) =>
		min < 60 ? `${min} min left` : `${Math.floor(min / 60)} hr ${min % 60} min left`,
	/** Clock time, e.g. "6:00 PM". */
	clock: (ms: number) => {
		const d = new Date(ms);
		const h = d.getHours();
		return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
	},
	/** Short date, e.g. "Sat 27 Dec". */
	day: (ms: number) => {
		const d = new Date(ms);
		return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
	},

	common: {
		goBack: "Go back",
		close: "Close",
		dismiss: "Dismiss",
		nearby: "Nearby",
	},

	language: {
		title: "Language",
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

	tags: {
		veg: "Veg",
		halal: "Halal",
		sealed: "Sealed",
		nuts: "Contains nuts",
	} satisfies Record<FoodTag, string>,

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
		tags: "What's in it?",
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
			unclaim: (title: string) => `Cancelled claim: ${title}`,
			pickup: (title: string) => `Picked up: ${title}`,
		} satisfies Record<MutationType, (title: string) => string>,
	},

	notice: {
		broadcastLive: (title: string) => `Broadcast live: ${title}`,
		edited: "Broadcast updated.",
		actionFailed: "Something went wrong. Please try again.",
		claimCancelled: "Claim cancelled. The serving is free for others again.",
		cantOpenMaps: "Couldn't open maps on this phone.",
		pickupConfirmed: (n: number) =>
			n === 1 ? "Pickup confirmed. Thank you!" : `${n} pickups confirmed. Thank you!`,
		pinNoMatch: "That PIN doesn't match a waiting pickup.",
		notSohomCode: "That isn't a Sohom pickup code.",
		wrongMeal: "That code is for a different meal.",
		signedUp: "You're signed up. Thank you!",
		leftShift: "You left the shift.",
		eventCreated: "Event created.",
		eventDeleted: "Event deleted.",
		shiftFull: "That shift just filled up.",
		communityPosted: "Post published to Community (local demo).",
		communityDeleted: "Post deleted.",
		communityReset: "Demo community posts restored.",
		rsvpWilling: "Marked as willing to go.",
		rsvpInterested: "Marked as interested.",
		rsvpCleared: "Removed your response.",
		commentAdded: "Reply posted.",
		commentDeleted: "Reply removed.",
		partnerJoined: "Added as a collaborating organization.",
		partnerLeft: "Removed from collaborating organizations.",
		fundingPledged: (bdt: number) =>
			`Demo pledge of ৳${bdt.toLocaleString()} added to progress.`,
		sponsorDemoCta: "Partner link preview (connect your real sponsor URL later).",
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
		liteMode: "Lite mode",
		liteModeHint: "For low-end phones: turns off the moving background",
		perfMonitor: "Map perf monitor",
		perfMonitorHint: "Dev only: shows WebView sync stats",
		account: "Account",
		resetDemo: "Reset demo listings",
		expireNow: "Expire my broadcast now",
		signOut: "Sign out",
	},

	map: {
		swipeToClose: "Swipe down to close",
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

	explore: {
		map: "Map",
		list: "List",
		soon: "Ending soon",
		noResults: "No meals match these filters.",
		clearFilters: "Clear filters",
		offline: "You're offline. The map may not load, but the list still works.",
		useList: "Use list",
		approxArea: "Approximate area. The exact spot shows after you claim.",
	},

	claim: {
		directions: "Directions",
		cancel: "Cancel claim",
		youClaimed: (n: number) => `You claimed ${n}`,
		share: "Share",
		shareMessage: (title: string, left: number, timeLeft: string) =>
			`Free food on Sohom: ${title}. ${left} servings left, ${timeLeft}. Open Sohom to claim.`,
	},

	pickups: {
		title: "Your pickups",
		hint: "Pick up before the time runs out.",
	},

	onboarding: {
		title: "Welcome to Sohom",
		find: "Find free meals near you, shared by neighbors.",
		share: "Have extra food? Share it in a few taps.",
		privacy:
			"Your exact spot stays private. Others see an approximate area until they claim.",
		location:
			"Sohom uses your location only while the app is open, to show meals nearby.",
		start: "Get started",
	},

	safety: {
		title: "Food safety tips",
		tips: [
			"Share only food you would eat yourself.",
			"Keep hot food hot and cold food cold until pickup.",
			"Use clean, closed containers. Tag factory-packed food as Sealed.",
			"Mention allergens like nuts in the details.",
			"Don't share cooked food that has been sitting out for more than 2 hours.",
			"When picking up, check that the food looks and smells fresh.",
			"Meet in a public, well-lit place.",
		],
	},

	menu: {
		title: "Sohom menu",
		open: "Open menu",
		home: "Home",
		profile: "Profile & settings",
		safety: "Food safety tips",
		support: "Customer service",
		contacts: "Emergency & helpful contacts",
		community: "Community space",
		volunteer: "Volunteer shifts",
		report: "Report a problem",
		contactUs: "Contact Sohom",
		signOut: "Sign out",
		about:
			"Sohom connects people who have extra meals with neighbors who need them. Placeholder description.",
		version: (v: string) => `Version ${v}`,
		comingSoon: "This contact isn't set up yet.",
		reportSubject: "Sohom: report a problem",
	},

	contacts: {
		title: "Emergency & helpful contacts",
		hint: "Tap a number to call. Local numbers are placeholders for now.",
		emergency: "National emergency (police, fire, ambulance)",
		hospital: "Nearest hospital",
		police: "Local police station",
		fire: "Fire service station",
		ngo: "Food support NGO",
		call: (name: string) => `Call ${name}`,
	},

	handoff: {
		pin: (pin: string) => `PIN ${pin}`,
		showCode: "Show pickup code",
		codeTitle: "Your pickup code",
		codeHint:
			"Show this to the person sharing the food. They scan the code or type the PIN.",
		offline: "Saved on your phone, so it works without internet.",
		confirm: "Confirm pickup",
		waiting: (n: number) => `${n} waiting`,
		title: "Confirm a pickup",
		enterPin: "Type the 4-digit PIN",
		check: "Confirm",
		scan: "Scan QR code",
		stopScan: "Stop scanning",
		cameraNeeded: "Allow the camera to scan pickup codes.",
		allowCamera: "Allow camera",
		pickupN: (n: number) => `Pickup #${n}`,
		pickedUp: "Picked up",
		notYet: "Waiting",
		none: "No one has claimed this meal yet.",
		demoPins: (pins: string) => `Demo PINs: ${pins}`,
	},

	trip: {
		plan: (n: number) => `Plan trip (${n} stops)`,
		hint: (max: number) =>
			`Nearest first, as one Google Maps route (up to ${max} stops).`,
	},

	volunteer: {
		title: "Volunteer shifts",
		demo: "Demo: events are saved on this phone only until Sohom has a shared server.",
		create: "Create event",
		empty: "No upcoming events yet.",
		organizing: "You're organizing",
		by: (name: string) => `By ${name}`,
		filled: (n: number, of: number) => `${n}/${of} filled`,
		signUp: "Sign up",
		leave: "Leave",
		full: "Full",
		delete: "Delete event",
		signedOut: "Sign in to sign up for shifts.",
		formTitle: "New volunteer event",
		name: "Event name",
		namePlaceholder: "e.g. Wedding leftovers drive",
		place: "Place",
		placePlaceholder: "e.g. Community center hall",
		notes: "Notes",
		notesPlaceholder: "What will volunteers do?",
		day: "Day",
		today: "Today",
		tomorrow: "Tomorrow",
		startTime: "First shift starts",
		shiftLength: "Shift length",
		hours: (n: number) => `${n} hr`,
		shiftCount: "Number of shifts",
		slots: "Volunteers per shift",
		earlier: "Earlier",
		later: "Later",
		fewer: "Fewer",
		more: "More",
		needName: "Add a name and place, and pick a start time that hasn't passed.",
	},

	community: {
		title: "Community",
		subtitle: "Help calls, goodwill discussions, NGO collabs, and partner offers.",
		demoBanner:
			"Local prototype: posts stay on this phone until you wire up your own SQL server.",
		resetDemo: "Reset examples",
		newPost: "New post",
		empty: "No community posts yet.",
		emptyFiltered: "No posts in this category yet.",
		clearFilter: "Show all",
		signedOutBanner: "Sign in to post, mark willing to go, or reply.",
		signInToEngage: "Sign in first to engage with community posts.",
		notFound: "This post is no longer here.",
		deletePost: "Delete post",
		openShifts: "Volunteer shifts",
		by: (name: string) => `by ${name}`,
		filters: {
			all: "All",
			help: "Help & Events",
			discussion: "Discussions",
			ngo_campaign: "NGO Collabs",
			sponsor: "Sponsors",
		} satisfies Record<CommunityFilter, string>,
		kindLabel: {
			help: "Help & Event",
			discussion: "Goodwill & Discussion",
			ngo_campaign: "NGO Collab",
			sponsor: "Sponsored",
		} satisfies Record<PostKind, string>,
		rsvp: {
			interested: "Interested",
			willing: "Willing to go",
			willingCount: (n: number) => `${n} willing to go`,
			interestedCount: (n: number) => `${n} interested`,
			tapToUndo: "Tap your active choice again to clear it.",
		},
		comments: {
			count: (n: number) => (n === 1 ? "1 reply" : `${n} replies`),
			title: "Discussion",
			empty: "No replies yet. Start the coordination.",
			placeholder: "Share an idea, update, or how you can help...",
			send: "Post reply",
			delete: "Delete",
		},
		ngo: {
			partners: "Collaborating organizations",
			joinTitle: "Collaborate on this campaign",
			joinPlaceholder: "Your NGO or group name",
			joinBtn: "Join as partner",
			leaveBtn: "Leave partner list",
			fundingTitle: "Campaign funding (demo)",
			fundingProgress: (raised: string, goal: string, pct: number) =>
				`৳${raised} raised of ৳${goal} (${pct}%)`,
			pledgeTitle: "Test funding pledge",
			pledgeHint:
				"Local demo counter. Hook this button to your server/payment gateway later.",
			pledgeAmount: (bdt: number) => `+৳${bdt}`,
		},
		sponsor: {
			defaultCta: "Learn more",
		},
		homeCard: {
			title: "Community space",
			subtitle: (n: number) =>
				`${n} active posts · help calls, flood discussions, NGO drives & sponsors`,
		},
		form: {
			title: "New community post",
			postType: "Post category",
			headingLabel: "Title",
			headingPlaceholder: "e.g. Flood relief packing or partner offer",
			bodyLabel: "Details",
			bodyPlaceholder: "What is happening, and how can people help or join?",
			areaLabel: "Area or venue (optional)",
			areaPlaceholder: "e.g. Dhanmondi, Sylhet Sadar",
			whenLabel: "When (optional)",
			whenPlaceholder: "e.g. Friday 5:00 PM",
			orgLabel: "Organization or company name",
			orgPlaceholder: "e.g. Sohom Youth or Partner Restaurant",
			partnersLabel: "Partner NGOs (comma-separated, optional)",
			partnersPlaceholder: "e.g. Bidyanondo, Local Youth Club",
			goalLabel: "Funding goal in BDT (optional)",
			goalPlaceholder: "e.g. 50000",
			ctaLabel: "Button label (optional)",
			ctaPlaceholder: "e.g. View partner offer",
			ctaUrlLabel: "Link URL (optional)",
			ctaUrlPlaceholder: "https://...",
			needFields: "Add a title and details to publish.",
			submit: "Publish post",
		},
	},

	error: {
		title: "Something went wrong",
		fallback: "An unexpected error occurred.",
		retry: "Try again",
	},
};

export type Strings = typeof en;
