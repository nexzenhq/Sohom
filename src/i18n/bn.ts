import type { Strings } from "./en";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Swaps Western digits for Bangla ones, e.g. "1.5" -> "১.৫". */
const num = (n: number | string) =>
	String(n).replace(/[0-9]/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);

/** Bangla UI copy. Drafted by Claude; have a native speaker review before release. */
export const bn: Strings = {
	num,
	km: (km) => `${num(km)} কিমি`,
	kmAway: (km) => `${num(km)} কিমি দূরে`,
	left: (n) => `${num(n)}টি বাকি`,

	common: {
		goBack: "ফিরে যান",
		close: "বন্ধ করুন",
		dismiss: "সরিয়ে দিন",
		nearby: "কাছেই",
	},

	language: {
		title: "ভাষা",
		switchTo: "English",
		switchHint: "অ্যাপটি ইংরেজিতে দেখুন",
	},

	role: {
		none: "এখনো মোড বাছেননি",
		looking: "খাবার খুঁজছি",
		serving: "খাবার দিচ্ছি",
	},

	status: {
		active: "চালু",
		paused: "বিরতিতে",
		claimed: "সব নেওয়া হয়েছে",
		expired: "মেয়াদ শেষ",
	},

	welcome: {
		lead: "খাবার ভাগ করুন,",
		highlight: "পাশে থাকুন",
		line: "প্রতিবেশীর।",
		subtitle: "কাছাকাছি বিনামূল্যে খাবার খুঁজুন অথবা আপনার বাড়তি খাবার ভাগ করুন, সরাসরি ম্যাপে।",
		openProfile: "প্রোফাইল খুলুন",
	},

	auth: {
		signIn: "সাইন ইন",
		createAccount: "অ্যাকাউন্ট খুলুন",
		username: "ইউজারনেম",
		usernamePlaceholder: "আপনার ইউজারনেম",
		password: "পাসওয়ার্ড",
		passwordPlaceholder: "আপনার পাসওয়ার্ড",
		newPasswordPlaceholder: "কমপক্ষে ৪ অক্ষর",
		showPassword: "পাসওয়ার্ড দেখান",
		hidePassword: "পাসওয়ার্ড লুকান",
		confirmPassword: "পাসওয়ার্ড আবার দিন",
		confirmPlaceholder: "আবার লিখুন",
		passwordsMismatch: "পাসওয়ার্ড দুটি মেলেনি।",
		welcomeBack: "আবার স্বাগতম।",
		accountCreated: "অ্যাকাউন্ট খোলা হয়েছে। আপনি সাইন ইন করেছেন।",
		restoring: "আপনার সেশন ফিরিয়ে আনা হচ্ছে...",
		errors: {
			missingFields: "ইউজারনেম ও পাসওয়ার্ড দুটোই দিন।",
			invalidCredentials: "ইউজারনেম বা পাসওয়ার্ড ভুল।",
			usernameTooShort: "ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।",
			passwordTooShort: "পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।",
			usernameReserved: "এই ইউজারনেমটি ব্যবহার করা যাবে না।",
			usernameTaken: "এই ইউজারনেমে আগেই একটি অ্যাকাউন্ট আছে।",
		},
	},

	home: {
		hello: "হ্যালো",
		there: "বন্ধু",
		heroLine: {
			none: "আজ কী করবেন?",
			looking: "খিদে পেয়েছে? কাছেই খাবার আছে।",
			serving: "খাবার ভাগ করতে প্রস্তুত?",
		},
		chooseMode: "একটি মোড বেছে নিন",
		mealsNearby: "কাছের খাবার",
		youreSharing: "আপনি দিচ্ছেন",
		claimed: "নিয়েছেন",
		lookingTile: "কাছাকাছি বিনামূল্যে খাবার খুঁজুন",
		servingTile: "যেখানে আছেন সেখান থেকে খাবার ভাগ করুন",
		current: "বর্তমান",
		opensMap: (title) => `${title}। ম্যাপ খুলবে।`,
	},

	broadcast: {
		noMealYet: "এখনো কোনো খাবার পোস্ট করেননি",
		noMealHint: "আপনার লাইভ লোকেশনে খাবার পোস্ট করতে ম্যাপ খুলুন।",
		startSharing: "ভাগ করা শুরু করুন",
		yours: "আপনার পোস্ট",
		servingsLeft: (left, total) => `${num(total)} প্লেটের মধ্যে ${num(left)}টি বাকি`,
		renew: "১ ঘণ্টা নবায়ন",
		shareNew: "নতুন পোস্ট",
		pause: "বিরতি",
		resume: "আবার চালু",
		extend: "+৩০ মিনিট",
	},

	nearby: {
		title: "কাছের খাবার",
		finding: "আপনার লোকেশন খোঁজা হচ্ছে...",
		empty: (km) => `${num(km)} কিমির মধ্যে এখন কোনো খাবার নেই। দূরত্ব বাড়িয়ে দেখুন।`,
	},

	activity: {
		title: "সাম্প্রতিক কার্যকলাপ",
		empty: "এখনো কিছু নেই। খাবার নিন বা ভাগ করুন, এখানে দেখা যাবে।",
		fallbackTitle: "খাবার",
		entry: {
			create: (title) => `পোস্ট করেছেন: ${title}`,
			extend: (title) => `৩০ মিনিট বাড়িয়েছেন: ${title}`,
			renew: (title) => `১ ঘণ্টার জন্য নবায়ন: ${title}`,
			pause: (title) => `বিরতি দিয়েছেন: ${title}`,
			resume: (title) => `আবার চালু করেছেন: ${title}`,
			claim: (title) => `১ প্লেট নিয়েছেন: ${title}`,
		},
	},

	notice: {
		broadcastLive: (title) => `পোস্ট চালু হয়েছে: ${title}`,
		extended: "পোস্টের সময় ৩০ মিনিট বাড়ানো হয়েছে।",
		renewed: "পোস্ট আরও ১ ঘণ্টার জন্য নবায়ন হয়েছে।",
		tooLateToRenew: "নবায়নের সময় পেরিয়ে গেছে। নতুন করে খাবার পোস্ট করুন।",
		paused: "পোস্ট বিরতিতে রাখা হয়েছে।",
		resumed: "পোস্ট আবার চালু হয়েছে।",
		claimed: (left) => `১ প্লেট নিয়েছেন (${num(left)}টি বাকি)।`,
		unavailable: "এই খাবারটি আর পাওয়া যাচ্ছে না।",
		demoReset: "ক্যাশ মুছে ডেমো খাবার আবার সাজানো হয়েছে।",
		waitingForGps: "পোস্ট করার আগে লাইভ জিপিএসের জন্য অপেক্ষা করা হচ্ছে।",
		photoAccess: "প্রোফাইল ছবি দিতে ছবির অনুমতি দিন।",
		photoUpdated: "প্রোফাইল ছবি বদলানো হয়েছে।",
		photoRemoved: "প্রোফাইল ছবি সরানো হয়েছে।",
		defaultModeSaved: "শুরুর মোড সেভ হয়েছে।",
		radiusSet: (km) => `খোঁজার দূরত্ব ${num(km)} কিমি করা হয়েছে।`,
	},

	profile: {
		title: "প্রোফাইল",
		signedOut: "আপনি সাইন আউট করেছেন",
		signedOutHint: "ছবি ও পছন্দ ঠিক করতে হোম স্ক্রিনে সাইন ইন করুন।",
		goToSignIn: "সাইন ইনে যান",
		changePhoto: "প্রোফাইল ছবি বদলান",
		addPhoto: "প্রোফাইল ছবি যোগ করুন",
		removePhoto: "ছবি সরান",
		mealsShared: "ভাগ করা খাবার",
		claimed: "নিয়েছেন",
		liveNow: "এখন চালু",
		preferences: "পছন্দসমূহ",
		startMode: "এই মোডে শুরু করুন",
		askMe: "জিজ্ঞেস করুন",
		looking: "খুঁজছি",
		serving: "দিচ্ছি",
		searchRadius: "খোঁজার দূরত্ব",
		notices: "অ্যাপের বার্তা",
		noticesHint: "কোনো কাজের পর ছোট বার্তা",
		perfMonitor: "ম্যাপ পারফরম্যান্স মনিটর",
		perfMonitorHint: "শুধু ডেভেলপারদের জন্য: WebView সিঙ্কের তথ্য",
		account: "অ্যাকাউন্ট",
		resetDemo: "ডেমো খাবার রিসেট করুন",
		signOut: "সাইন আউট",
	},

	map: {
		locationOff: "লোকেশন বন্ধ",
		weakGps: "জিপিএস সিগন্যাল দুর্বল",
		finding: "আপনাকে খোঁজা হচ্ছে...",
		live: "লাইভ লোকেশন",
		togglePerf: "পারফরম্যান্স মনিটর দেখান বা লুকান",
		nearbyCount: (n) => `কাছে ${num(n)}টি`,
		loading: "ম্যাপ ও আপনার লোকেশন লোড হচ্ছে...",
		locationOffHint: "আশেপাশের খাবার দেখতে লোকেশনের অনুমতি দিন।",
		allowLocation: "লোকেশনের অনুমতি দিন",
		centerOnMe: "আমার লোকেশনে যান",
		by: (name) => `${name} দিচ্ছেন`,
		portions: (left, total) => `${num(left)}/${num(total)} বাকি`,
		claim: "১ প্লেট নিন",
		notAvailable: "পাওয়া যাচ্ছে না",
		shareHere: "এখান থেকে খাবার ভাগ করুন",
		shareHereHint: "আপনার লাইভ লোকেশনে ৫ প্লেট খাবার পোস্ট করুন।",
		startBroadcast: "পোস্ট করুন",
		summary: (left, total, status) => `${num(left)}/${num(total)} প্লেট · ${status}`,
		you: "(আপনি)",
		yourLocation: "আপনার লাইভ লোকেশন",
		liveGps: "লাইভ জিপিএস",
		webBlocked: "এই ব্রাউজারে লোকেশন বন্ধ করা আছে।",
		webMealsWithin: (n, km) => `${num(km)} কিমির মধ্যে ${num(n)}টি খাবার`,
	},

	error: {
		title: "কিছু একটা সমস্যা হয়েছে",
		fallback: "অপ্রত্যাশিত একটি সমস্যা হয়েছে।",
		retry: "আবার চেষ্টা করুন",
	},
};
