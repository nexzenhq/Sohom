import AsyncStorage from "@react-native-async-storage/async-storage";

import type { CommunityPost } from "@/types/community";
import type { FoodListing, QueuedMutation, UserAccount } from "@/types/food";
import type { VolunteerEvent } from "@/types/volunteer";

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs storage tasks one at a time. AsyncStorage has no transactions, so two
 * overlapping read-modify-writes would otherwise lose one of the changes.
 * Tasks must not call `serial` themselves, or they wait on their own turn.
 */
export const serial = <T>(task: () => Promise<T>): Promise<T> => {
	const run = queue.then(task, task);
	queue = run.catch(() => undefined);
	return run;
};

const KEYS = {
	listings: "@food_service/listings",
	mutations: "@food_service/queued_mutations",
	accounts: "@food_service/accounts",
	volunteerEvents: "@food_service/volunteer_events",
	communityPosts: "@food_service/community_posts",
} as const;

const readJson = async <T>(key: string, fallback: T): Promise<T> => {
	try {
		const raw = await AsyncStorage.getItem(key);
		if (!raw) return fallback;
		return JSON.parse(raw) as T;
	} catch {
		return fallback;
	}
};

const writeJson = async <T>(key: string, value: T): Promise<void> => {
	try {
		await AsyncStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Non-fatal: persistence failure should not crash the UI.
	}
};

export const storage = {
	getListings: () => readJson<FoodListing[]>(KEYS.listings, []),
	setListings: (listings: FoodListing[]) => writeJson(KEYS.listings, listings),

	getQueuedMutations: () => readJson<QueuedMutation[]>(KEYS.mutations, []),
	enqueueMutation: async (mutation: QueuedMutation) => {
		const current = await readJson<QueuedMutation[]>(KEYS.mutations, []);
		await writeJson(KEYS.mutations, [...current, mutation]);
	},
	clearQueuedMutations: () => writeJson(KEYS.mutations, []),

	clearCachedListingsData: async () => {
		try {
			await AsyncStorage.multiRemove([KEYS.listings, KEYS.mutations]);
		} catch {
			// Ignore storage errors on cache reset.
		}
	},

	/** Null until the first save, so the demo event is seeded only once. */
	getVolunteerEvents: () => readJson<VolunteerEvent[] | null>(KEYS.volunteerEvents, null),
	setVolunteerEvents: (events: VolunteerEvent[]) =>
		writeJson(KEYS.volunteerEvents, events),

	/** Null until the first save, so demo community posts are seeded only once. */
	getCommunityPosts: () => readJson<CommunityPost[] | null>(KEYS.communityPosts, null),
	setCommunityPosts: (posts: CommunityPost[]) => writeJson(KEYS.communityPosts, posts),

	getAccounts: () => readJson<UserAccount[]>(KEYS.accounts, []),
	saveAccount: async (account: UserAccount) => {
		const current = await readJson<UserAccount[]>(KEYS.accounts, []);
		const filtered = current.filter(
			(a) => a.username.toLowerCase() !== account.username.toLowerCase(),
		);
		await writeJson(KEYS.accounts, [...filtered, account]);
	},
};
