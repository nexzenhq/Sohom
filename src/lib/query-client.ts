import { QueryClient } from '@tanstack/react-query';

/** Shared TanStack Query client, provided in the root layout. */
export const queryClient = new QueryClient({
  defaultOptions: {
    // Data is local (AsyncStorage) today, so a single retry is enough.
    queries: { retry: 1 },
  },
});
