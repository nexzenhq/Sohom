import type { Claim, FoodListing, FoodTag, GeoPoint } from "@/types/food";

const MIN = 60 * 1000;

/** Fixed PINs for the demo claims on your own broadcast, so the handoff can be tested alone. */
export const DEMO_SERVER_PINS = ["1234", "4321", "2468"] as const;

export const isDemoListing = (listing: FoodListing) => listing.id.startsWith("demo-");

interface DemoMeal {
	id: string;
	title: string;
	description: string;
	serverName: string;
	/** Offset from the viewer in degrees (~111 m per 0.001). */
	offset: [number, number];
	servings: number;
	remaining: number;
	minutesLeft: number;
	tags: FoodTag[];
	paused?: boolean;
	/** The viewer has already claimed one serving here. */
	claimedByYou?: boolean;
}

/** Meals from demo neighbors, covering every state the app shows. */
const DEMO_MEALS: DemoMeal[] = [
	{
		id: "demo-community-kitchen",
		title: "Community Kitchen Meals",
		description: "Warm rice & curry boxes ready for pickup.",
		serverName: "chef_rahim",
		offset: [0.0022, 0.0018],
		servings: 12,
		remaining: 8,
		minutesLeft: 90,
		tags: ["halal"],
		claimedByYou: true,
	},
	{
		id: "demo-local-share",
		title: "Local Food Share",
		description: "Fresh sandwiches and fruit packs.",
		serverName: "maya_kitchen",
		offset: [-0.0019, 0.0025],
		servings: 6,
		remaining: 4,
		minutesLeft: 60,
		tags: ["veg", "sealed"],
		claimedByYou: true,
	},
	{
		id: "demo-bakery-bread",
		title: "End-of-day bread",
		description: "Loaves and buns from today's bake. Ending soon.",
		serverName: "sweet_crumbs",
		offset: [0.0035, -0.0012],
		servings: 10,
		remaining: 9,
		minutesLeft: 20,
		tags: ["veg"],
	},
	{
		id: "demo-wedding-biryani",
		title: "Wedding biryani",
		description: "Leftover chicken biryani, packed in boxes. Almost gone.",
		serverName: "rahman_family",
		offset: [-0.0041, -0.0022],
		servings: 30,
		remaining: 2,
		minutesLeft: 120,
		tags: ["halal"],
	},
	{
		id: "demo-iftar-boxes",
		title: "Iftar boxes",
		description: "Dates, chickpeas and juice. On hold until volunteers arrive.",
		serverName: "mosque_youth",
		offset: [0.0008, 0.0049],
		servings: 15,
		remaining: 15,
		minutesLeft: 75,
		tags: ["halal", "sealed"],
		paused: true,
	},
	{
		id: "demo-fruit-packs",
		title: "Fruit & yogurt packs",
		description: "Sealed cups from the shop fridge.",
		serverName: "green_grocer",
		offset: [-0.0052, 0.0011],
		servings: 8,
		remaining: 5,
		minutesLeft: 45,
		tags: ["veg", "sealed"],
		claimedByYou: true,
	},
	{
		id: "demo-peanut-cookies",
		title: "Peanut cookies",
		description: "Homemade. Contains peanuts.",
		serverName: "home_baker_nila",
		offset: [0.0057, 0.003],
		servings: 12,
		remaining: 10,
		minutesLeft: 50,
		tags: ["veg", "nuts"],
	},
];

const claim = (listingId: string, claimer: string, pin: string, i: number): Claim => ({
	id: `${listingId}-claim-${i}`,
	claimer,
	pin,
	pickedUpAt: null,
});

/**
 * Demo listings around `origin`. With a `viewer`, also adds their own broadcast with
 * three waiting pickups (PINs in DEMO_SERVER_PINS) and a few meals they already claimed.
 */
export const buildDemoListings = (
	origin: GeoPoint,
	viewer: string | null,
): FoodListing[] => {
	const now = Date.now();
	const at = ([lat, lng]: [number, number]) => ({
		latitude: origin.latitude + lat,
		longitude: origin.longitude + lng,
	});

	const meals = DEMO_MEALS.map((meal): FoodListing => {
		const yours = viewer && meal.claimedByYou;
		const remaining = yours ? meal.remaining - 1 : meal.remaining;
		return {
			id: meal.id,
			title: meal.title,
			description: meal.description,
			servings: meal.servings,
			remainingServings: remaining,
			serverName: meal.serverName,
			location: at(meal.offset),
			status: meal.paused ? "paused" : "active",
			createdAt: now - 15 * MIN,
			expiresAt: now + meal.minutesLeft * MIN,
			claims: yours
				? [claim(meal.id, viewer, String(1000 + meal.remaining * 37), 0)]
				: [],
			tags: meal.tags,
		};
	});

	if (!viewer) return meals;

	const ownId = "demo-your-broadcast";
	const own: FoodListing = {
		id: ownId,
		title: "Your demo: rice & dal",
		description: "A sample meal you're sharing. Three neighbors are on their way.",
		servings: 8,
		remainingServings: 5,
		serverName: viewer,
		location: at([0.0004, -0.0006]),
		status: "active",
		createdAt: now - 5 * MIN,
		expiresAt: now + 60 * MIN,
		claims: DEMO_SERVER_PINS.map((pin, i) =>
			claim(ownId, ["neighbor_a", "neighbor_b", "neighbor_c"][i] ?? "neighbor", pin, i),
		),
		tags: ["halal"],
	};
	// Newest first, so the app finds this as the viewer's current broadcast.
	return [own, ...meals];
};
