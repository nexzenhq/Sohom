import { useEffect, useState } from "react";

/** The current time, refreshed every `intervalMs`, for countdowns like "23 min left". */
export const useNow = (intervalMs = 30_000) => {
	const [now, setNow] = useState(Date.now);

	// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- ticks a clock timer so countdowns stay current
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), intervalMs);
		return () => clearInterval(timer);
	}, [intervalMs]);

	return now;
};
