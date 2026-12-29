import { QueryClient } from "@tanstack/react-query";

/** Shared TanStack Query client, provided in the root layout. */
export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			retry: 1,
			staleTime: 15_000,
		},
	},
});
