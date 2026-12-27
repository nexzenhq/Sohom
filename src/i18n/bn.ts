import type { Strings } from "./en";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Swaps Western digits for Bangla ones, e.g. "1.5" -> "১.৫". */
const num = (n: number | string) =>
	String(n).replace(/[0-9]/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);

const WEEKDAYS = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি"];
const MONTHS = [
	"জানুয়ারি",
	"ফেব্রুয়ারি",
	"মার্চ",
	"এপ্রিল",
	"মে",
	"জুন",
	"জুলাই",
	"আগস্ট",
	"সেপ্টেম্বর",
	"অক্টোবর",
	"নভেম্বর",
	"ডিসেম্বর",
];

/** Bangla names the part of the day instead of AM/PM. */
const dayPart = (hour: number) =>
	hour >= 4 && hour < 12
		? "সকাল"
		: hour < 15 && hour >= 12
			? "দুপুর"
			: hour >= 15 && hour < 18
				? "বিকাল"
				: hour >= 18 && hour < 20
					? "সন্ধ্যা"
					: "রাত";

/** Bangla UI copy. Drafted by Claude; have a native speaker review before release. */
export const bn: Strings = {
	num,
	km: (km) => `${num(km)} কিমি`,
	kmAway: (km) => `${num(km)} কিমি দূরে`,
	left: (n) => `${num(n)}টি বাকি`,
	timeLeft: (min) =>
		min < 60
			? `${num(min)} মিনিট বাকি`
			: `${num(Math.floor(min / 60))} ঘণ্টা ${num(min % 60)} মিনিট বাকি`,
	clock: (ms) => {
		const d = new Date(ms);
		const h = d.getHours();
		return `${dayPart(h)} ${num(h % 12 || 12)}:${num(String(d.getMinutes()).padStart(2, "0"))}`;
	},
	day: (ms) => {
		const d = new Date(ms);
		return `${WEEKDAYS[d.getDay()]}, ${num(d.getDate())} ${MONTHS[d.getMonth()]}`;
	},

	common: {
		goBack: "ফিরে যান",
		close: "বন্ধ করুন",
		dismiss: "সরিয়ে দিন",
		nearby: "কাছেই",
	},

	language: {
		title: "ভাষা",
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

	tags: {
		veg: "নিরামিষ",
		halal: "হালাল",
		sealed: "সিল করা",
		nuts: "বাদাম আছে",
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
		edit: "এডিট",
	},

	form: {
		newTitle: "খাবার ভাগ করুন",
		editTitle: "আপনার পোস্ট এডিট করুন",
		title: "কী খাবার দিচ্ছেন?",
		titlePlaceholder: "যেমন: ভাত ও তরকারি",
		details: "বিস্তারিত (ঐচ্ছিক)",
		detailsPlaceholder: "কোথা থেকে নেবেন, অ্যালার্জি, প্যাকেট",
		servings: "প্লেট",
		fewer: "কম প্লেট",
		more: "বেশি প্লেট",
		alreadyClaimed: (n) => `${num(n)} প্লেট আগেই নেওয়া হয়েছে`,
		post: "পোস্ট করুন",
		save: "সেভ করুন",
		cancel: "বাতিল",
		needGps: "আপনার লাইভ লোকেশনের অপেক্ষা করা হচ্ছে...",
		tags: "খাবারে কী আছে?",
		notFound: "এই পোস্টটি আর চালু নেই।",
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
			edit: (title) => `এডিট করেছেন: ${title}`,
			extend: (title) => `৩০ মিনিট বাড়িয়েছেন: ${title}`,
			renew: (title) => `১ ঘণ্টার জন্য নবায়ন: ${title}`,
			pause: (title) => `বিরতি দিয়েছেন: ${title}`,
			resume: (title) => `আবার চালু করেছেন: ${title}`,
			claim: (title) => `১ প্লেট নিয়েছেন: ${title}`,
			unclaim: (title) => `নেওয়া বাতিল: ${title}`,
			pickup: (title) => `সংগ্রহ হয়েছে: ${title}`,
		},
	},

	notice: {
		broadcastLive: (title) => `পোস্ট চালু হয়েছে: ${title}`,
		edited: "পোস্ট আপডেট হয়েছে।",
		actionFailed: "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।",
		claimCancelled: "নেওয়া বাতিল হয়েছে। প্লেটটি এখন অন্যরা নিতে পারবেন।",
		cantOpenMaps: "এই ফোনে ম্যাপ খোলা যায়নি।",
		pickupConfirmed: (n) =>
			n === 1 ? "সংগ্রহ নিশ্চিত হয়েছে। ধন্যবাদ!" : `${num(n)}টি সংগ্রহ নিশ্চিত হয়েছে। ধন্যবাদ!`,
		pinNoMatch: "এই পিনের সাথে অপেক্ষমাণ কোনো সংগ্রহ মেলেনি।",
		notSohomCode: "এটি সহমের পিকআপ কোড নয়।",
		wrongMeal: "এই কোডটি অন্য খাবারের জন্য।",
		signedUp: "আপনি যুক্ত হয়েছেন। ধন্যবাদ!",
		leftShift: "আপনি শিফট থেকে সরে গেছেন।",
		eventCreated: "ইভেন্ট তৈরি হয়েছে।",
		eventDeleted: "ইভেন্ট মুছে ফেলা হয়েছে।",
		shiftFull: "শিফটটি এইমাত্র পূর্ণ হয়ে গেছে।",
		communityPosted: "কমিউনিটিতে পোস্ট হয়েছে (লোকাল ডেমো)।",
		communityDeleted: "পোস্ট মুছে ফেলা হয়েছে।",
		communityReset: "ডেমো কমিউনিটি পোস্ট ফিরিয়ে আনা হয়েছে।",
		rsvpWilling: "যেতে ইচ্ছুক হিসেবে যুক্ত হয়েছেন।",
		rsvpInterested: "আগ্রহী হিসেবে যুক্ত হয়েছেন।",
		rsvpCleared: "আপনার সাড়া সরানো হয়েছে।",
		commentAdded: "মন্তব্য যোগ হয়েছে।",
		commentDeleted: "মন্তব্য মুছে ফেলা হয়েছে।",
		partnerJoined: "সহযোগী সংস্থা হিসেবে যুক্ত হয়েছে।",
		partnerLeft: "সহযোগী সংস্থার তালিকা থেকে সরানো হয়েছে।",
		fundingPledged: (bdt) => `৳${num(bdt)} ডেমো অনুদান প্রগ্রেসে যোগ হয়েছে।`,
		sponsorDemoCta: "পার্টনার লিংক প্রিভিউ (পরে আপনার আসল স্পনসর লিংক যুক্ত করুন)।",
		expiredNow: "পোস্টের মেয়াদ শেষ করা হয়েছে (ডেভ)।",
		extended: "পোস্টের সময় ৩০ মিনিট বাড়ানো হয়েছে।",
		renewed: "পোস্ট আরও ১ ঘণ্টার জন্য নবায়ন হয়েছে।",
		tooLateToRenew: "নবায়নের সময় পেরিয়ে গেছে। নতুন করে খাবার পোস্ট করুন।",
		paused: "পোস্ট বিরতিতে রাখা হয়েছে।",
		resumed: "পোস্ট আবার চালু হয়েছে।",
		claimed: (left) => `১ প্লেট নিয়েছেন (${num(left)}টি বাকি)।`,
		unavailable: "এই খাবারটি আর পাওয়া যাচ্ছে না।",
		demoReset: "ক্যাশ মুছে ডেমো খাবার আবার সাজানো হয়েছে।",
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
		liteMode: "লাইট মোড",
		liteModeHint: "কম দামের ফোনের জন্য: চলমান ব্যাকগ্রাউন্ড বন্ধ করে",
		perfMonitor: "ম্যাপ পারফরম্যান্স মনিটর",
		perfMonitorHint: "শুধু ডেভেলপারদের জন্য: WebView সিঙ্কের তথ্য",
		account: "অ্যাকাউন্ট",
		resetDemo: "ডেমো খাবার রিসেট করুন",
		expireNow: "আমার পোস্টের মেয়াদ এখনই শেষ করুন",
		signOut: "সাইন আউট",
	},

	map: {
		swipeToClose: "বন্ধ করতে নিচে টানুন",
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
		shareHereHint: "আপনার লাইভ লোকেশনে খাবার পোস্ট করুন।",
		startBroadcast: "পোস্ট করুন",
		summary: (left, total, status) => `${num(left)}/${num(total)} প্লেট · ${status}`,
		you: "(আপনি)",
		yourLocation: "আপনার লাইভ লোকেশন",
		liveGps: "লাইভ জিপিএস",
		webBlocked: "এই ব্রাউজারে লোকেশন বন্ধ করা আছে।",
		webMealsWithin: (n, km) => `${num(km)} কিমির মধ্যে ${num(n)}টি খাবার`,
	},

	explore: {
		map: "ম্যাপ",
		list: "তালিকা",
		soon: "শিগগিরই শেষ",
		noResults: "এই ফিল্টারে কোনো খাবার নেই।",
		clearFilters: "ফিল্টার মুছুন",
		offline: "আপনি অফলাইনে আছেন। ম্যাপ লোড নাও হতে পারে, তবে তালিকা কাজ করবে।",
		useList: "তালিকা দেখুন",
		approxArea: "আনুমানিক এলাকা। খাবার নেওয়ার পর সঠিক জায়গা দেখাবে।",
	},

	claim: {
		directions: "পথ দেখুন",
		cancel: "নেওয়া বাতিল করুন",
		youClaimed: (n) => `আপনি ${num(n)} প্লেট নিয়েছেন`,
		share: "শেয়ার",
		shareMessage: (title, left, timeLeft) =>
			`Sohom-এ বিনামূল্যে খাবার: ${title}। ${num(left)} প্লেট বাকি, ${timeLeft}। নিতে Sohom অ্যাপ খুলুন।`,
	},

	pickups: {
		title: "আপনার নেওয়া খাবার",
		hint: "সময় শেষ হওয়ার আগে নিয়ে নিন।",
	},

	onboarding: {
		title: "Sohom-এ স্বাগতম",
		find: "প্রতিবেশীদের ভাগ করা বিনামূল্যের খাবার কাছেই খুঁজুন।",
		share: "বাড়তি খাবার আছে? কয়েক ট্যাপে ভাগ করুন।",
		privacy: "আপনার সঠিক জায়গা গোপন থাকে। খাবার নেওয়ার আগে অন্যরা শুধু আনুমানিক এলাকা দেখেন।",
		location: "কাছের খাবার দেখাতে Sohom শুধু অ্যাপ খোলা থাকলে আপনার লোকেশন ব্যবহার করে।",
		start: "শুরু করুন",
	},

	safety: {
		title: "খাবার নিরাপত্তার টিপস",
		tips: [
			"শুধু সেই খাবার দিন যা আপনি নিজে খেতেন।",
			"নেওয়া পর্যন্ত গরম খাবার গরম আর ঠান্ডা খাবার ঠান্ডা রাখুন।",
			'পরিষ্কার, ঢাকনাওয়ালা পাত্র ব্যবহার করুন। কারখানায় প্যাক করা খাবারে "সিল করা" দিন।',
			"বাদামের মতো অ্যালার্জির উপাদান থাকলে বিস্তারিততে লিখুন।",
			"২ ঘণ্টার বেশি বাইরে রাখা রান্না করা খাবার দেবেন না।",
			"নেওয়ার সময় দেখে নিন খাবার তাজা দেখাচ্ছে ও গন্ধ ঠিক আছে।",
			"খোলা, আলোকিত জায়গায় দেখা করুন।",
		],
	},

	menu: {
		title: "সহম মেনু",
		open: "মেনু খুলুন",
		home: "হোম",
		profile: "প্রোফাইল ও সেটিংস",
		safety: "খাবার নিরাপত্তার টিপস",
		support: "গ্রাহক সেবা",
		contacts: "জরুরি ও দরকারি নম্বর",
		community: "কমিউনিটি স্পেস",
		volunteer: "স্বেচ্ছাসেবী শিফট",
		report: "সমস্যা জানান",
		contactUs: "সহমের সাথে যোগাযোগ",
		signOut: "লগ আউট",
		about:
			"যাদের বাড়তি খাবার আছে তাদের সাথে প্রয়োজনে থাকা প্রতিবেশীদের যুক্ত করে সহম। এটি একটি অস্থায়ী বিবরণ।",
		version: (v) => `ভার্সন: ${v}`,
		comingSoon: "এই নম্বরটি এখনো যোগ করা হয়নি।",
		reportSubject: "Sohom: সমস্যা জানান",
	},

	contacts: {
		title: "জরুরি ও দরকারি নম্বর",
		hint: "কল করতে নম্বরে ট্যাপ করুন। স্থানীয় নম্বরগুলো আপাতত অস্থায়ী।",
		emergency: "জাতীয় জরুরি সেবা (পুলিশ, ফায়ার, অ্যাম্বুলেন্স)",
		hospital: "নিকটতম হাসপাতাল",
		police: "স্থানীয় থানা",
		fire: "ফায়ার সার্ভিস স্টেশন",
		ngo: "খাদ্য সহায়তা এনজিও",
		call: (name) => `${name}-এ কল করুন`,
	},

	handoff: {
		pin: (pin) => `পিন ${num(pin)}`,
		showCode: "পিকআপ কোড দেখান",
		codeTitle: "আপনার পিকআপ কোড",
		codeHint: "যিনি খাবার দিচ্ছেন তাকে এটি দেখান। তিনি কোডটি স্ক্যান করবেন বা পিন লিখবেন।",
		offline: "আপনার ফোনে সংরক্ষিত, তাই ইন্টারনেট ছাড়াও কাজ করে।",
		confirm: "সংগ্রহ নিশ্চিত করুন",
		waiting: (n) => `${num(n)} জন অপেক্ষায়`,
		title: "সংগ্রহ নিশ্চিত করুন",
		enterPin: "৪ অঙ্কের পিন লিখুন",
		check: "নিশ্চিত করুন",
		scan: "QR কোড স্ক্যান করুন",
		stopScan: "স্ক্যান বন্ধ করুন",
		cameraNeeded: "পিকআপ কোড স্ক্যান করতে ক্যামেরার অনুমতি দিন।",
		allowCamera: "ক্যামেরার অনুমতি দিন",
		pickupN: (n) => `সংগ্রহ #${num(n)}`,
		pickedUp: "সংগ্রহ হয়েছে",
		notYet: "অপেক্ষায়",
		none: "এখনো কেউ এই খাবার নেয়নি।",
		demoPins: (pins) => `ডেমো পিন: ${num(pins)}`,
	},

	trip: {
		plan: (n) => `যাত্রা সাজান (${num(n)}টি স্টপ)`,
		hint: (max) => `কাছেরটি আগে, এক Google Maps রুটে (সর্বোচ্চ ${num(max)}টি স্টপ)।`,
	},

	volunteer: {
		title: "স্বেচ্ছাসেবী শিফট",
		demo: "ডেমো: সহমের শেয়ার্ড সার্ভার না আসা পর্যন্ত ইভেন্টগুলো শুধু এই ফোনে থাকে।",
		create: "ইভেন্ট তৈরি করুন",
		empty: "সামনে কোনো ইভেন্ট নেই।",
		organizing: "আপনি আয়োজক",
		by: (name) => `আয়োজক ${name}`,
		filled: (n, of) => `${num(n)}/${num(of)} পূর্ণ`,
		signUp: "যুক্ত হন",
		leave: "সরে যান",
		full: "পূর্ণ",
		delete: "ইভেন্ট মুছুন",
		signedOut: "শিফটে যুক্ত হতে সাইন ইন করুন।",
		formTitle: "নতুন স্বেচ্ছাসেবী ইভেন্ট",
		name: "ইভেন্টের নাম",
		namePlaceholder: "যেমন: বিয়ের বাড়তি খাবার বিতরণ",
		place: "স্থান",
		placePlaceholder: "যেমন: কমিউনিটি সেন্টার হল",
		notes: "নোট",
		notesPlaceholder: "স্বেচ্ছাসেবীরা কী করবেন?",
		day: "দিন",
		today: "আজ",
		tomorrow: "আগামীকাল",
		startTime: "প্রথম শিফট শুরু",
		shiftLength: "শিফটের দৈর্ঘ্য",
		hours: (n) => `${num(n)} ঘণ্টা`,
		shiftCount: "শিফটের সংখ্যা",
		slots: "প্রতি শিফটে স্বেচ্ছাসেবী",
		earlier: "আগে",
		later: "পরে",
		fewer: "কম",
		more: "বেশি",
		needName: "নাম ও স্থান লিখুন, আর এমন সময় বেছে নিন যা এখনো পার হয়নি।",
	},

	community: {
		title: "কমিউনিটি",
		subtitle: "সহায়তা ইভেন্ট, আলোচনা, এনজিও সহযোগিতা ও পার্টনার অফার।",
		demoBanner: "লোকাল প্রোটোটাইপ: আপনার নিজের SQL সার্ভার যুক্ত না করা পর্যন্ত পোস্ট শুধু এই ফোনে থাকবে।",
		resetDemo: "উদাহরণ রিসেট",
		newPost: "নতুন পোস্ট",
		empty: "এখনো কোনো কমিউনিটি পোস্ট নেই।",
		emptyFiltered: "এই বিভাগে এখনো কোনো পোস্ট নেই।",
		clearFilter: "সব দেখুন",
		signedOutBanner: "পোস্ট করতে, যেতে ইচ্ছুক জানাতে বা মন্তব্য করতে সাইন ইন করুন।",
		signInToEngage: "কমিউনিটি পোস্টে অংশ নিতে আগে সাইন ইন করুন।",
		notFound: "এই পোস্টটি আর নেই।",
		deletePost: "পোস্ট মুছুন",
		openShifts: "স্বেচ্ছাসেবী শিফট",
		by: (name) => `লিখেছেন ${name}`,
		filters: {
			all: "সব",
			help: "সহায়তা ও ইভেন্ট",
			discussion: "আলোচনা",
			ngo_campaign: "এনজিও সহযোগিতা",
			sponsor: "স্পনসর",
		},
		kindLabel: {
			help: "সহায়তা ও ইভেন্ট",
			discussion: "সদভাব ও আলোচনা",
			ngo_campaign: "এনজিও সহযোগিতা",
			sponsor: "স্পনসরড",
		},
		rsvp: {
			interested: "আগ্রহী",
			willing: "যেতে ইচ্ছুক",
			willingCount: (n) => `${num(n)} জন যেতে ইচ্ছুক`,
			interestedCount: (n) => `${num(n)} জন আগ্রহী`,
			tapToUndo: "বাতিল করতে আপনার বাছাই করা বোতামে আবার ট্যাপ করুন।",
		},
		comments: {
			count: (n) => `${num(n)}টি মন্তব্য`,
			title: "আলোচনা",
			empty: "এখনো কোনো মন্তব্য নেই। আলোচনা শুরু করুন।",
			placeholder: "মতামত, আপডেট বা কীভাবে সাহায্য করবেন লিখুন...",
			send: "মন্তব্য করুন",
			delete: "মুছুন",
		},
		ngo: {
			partners: "সহযোগী সংস্থাসমূহ",
			joinTitle: "এই উদ্যোগে যুক্ত হন",
			joinPlaceholder: "আপনার এনজিও বা দলের নাম",
			joinBtn: "পার্টনার হিসেবে যুক্ত হন",
			leaveBtn: "পার্টনার তালিকা ছাড়ুন",
			fundingTitle: "তহবিল সংগ্রহ (ডেমো)",
			fundingProgress: (raised, goal, pct) =>
				`৳${num(goal)}-এর মধ্যে ৳${num(raised)} সংগৃহীত (${num(pct)}%)`,
			pledgeTitle: "ডেমো অনুদান টেস্ট করুন",
			pledgeHint: "লোকাল ডেমো কাউন্টার। পরে আপনার সার্ভার বা পেমেন্ট গেটওয়ে যুক্ত করুন।",
			pledgeAmount: (bdt) => `+৳${num(bdt)}`,
		},
		sponsor: {
			defaultCta: "বিস্তারিত দেখুন",
		},
		homeCard: {
			title: "কমিউনিটি স্পেস",
			subtitle: (n) => `${num(n)}টি পোস্ট · সহায়তা ইভেন্ট, বন্যা আলোচনা, এনজিও ও স্পনসর`,
		},
		form: {
			title: "নতুন কমিউনিটি পোস্ট",
			postType: "পোস্টের ধরন",
			headingLabel: "শিরোনাম",
			headingPlaceholder: "যেমন: বন্যা ত্রাণ প্যাকিং বা পার্টনার অফার",
			bodyLabel: "বিস্তারিত",
			bodyPlaceholder: "কী হচ্ছে এবং অন্যরা কীভাবে সাহায্য বা যুক্ত হতে পারেন?",
			areaLabel: "এলাকা বা স্থান (ঐচ্ছিক)",
			areaPlaceholder: "যেমন: ধানমন্ডি, সিলেট সদর",
			whenLabel: "সময় (ঐচ্ছিক)",
			whenPlaceholder: "যেমন: শুক্রবার বিকাল ৫:০০টা",
			orgLabel: "সংস্থা বা কোম্পানির নাম",
			orgPlaceholder: "যেমন: সহম ইয়ুথ বা পার্টনার রেস্তোরাঁ",
			partnersLabel: "সহযোগী এনজিও (কমা দিয়ে, ঐচ্ছিক)",
			partnersPlaceholder: "যেমন: বিদ্যানন্দ, লোকাল ইয়ুথ ক্লাব",
			goalLabel: "তহবিল লক্ষ্য টাকা (ঐচ্ছিক)",
			goalPlaceholder: "যেমন: 50000",
			ctaLabel: "বোতামের লেখা (ঐচ্ছিক)",
			ctaPlaceholder: "যেমন: পার্টনার অফার দেখুন",
			ctaUrlLabel: "লিংক URL (ঐচ্ছিক)",
			ctaUrlPlaceholder: "https://...",
			needFields: "পোস্ট করতে শিরোনাম ও বিস্তারিত লিখুন।",
			submit: "পোস্ট করুন",
		},
	},

	error: {
		title: "কিছু একটা সমস্যা হয়েছে",
		fallback: "অপ্রত্যাশিত একটি সমস্যা হয়েছে।",
		retry: "আবার চেষ্টা করুন",
	},
};
