import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Joins class names and lets later Tailwind classes override earlier ones (`cn("p-4", "p-2")` → `"p-2"`). */
export const cn = (...inputs: ClassValue[]) => {
	return twMerge(clsx(inputs));
};
