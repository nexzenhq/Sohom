import AsyncStorage from "@react-native-async-storage/async-storage";

import type { FoodListing, QueuedMutation, UserAccount } from "@/types/food";

const KEYS = {
	listings: "@food_service/listings",
	mutations: "@food_service/queued_mutations",
	accounts: "@food_service/accounts",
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

	getAccounts: () => readJson<UserAccount[]>(KEYS.accounts, []),
	saveAccount: async (account: UserAccount) => {
		const current = await readJson<UserAccount[]>(KEYS.accounts, []);
		const filtered = current.filter(
			(a) => a.username.toLowerCase() !== account.username.toLowerCase(),
		);
		await writeJson(KEYS.accounts, [...filtered, account]);
	},
};
