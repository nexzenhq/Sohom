import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "sohom_auth_token";
const REQUEST_TIMEOUT_MS = 12_000;

export const API_BASE_URL =
	process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "") || null;

export const isRemoteApiEnabled = API_BASE_URL !== null;

let cachedToken: string | null | undefined;

/** Reads the bearer token from SecureStore (or AsyncStorage on web). */
export const getAuthToken = async (): Promise<string | null> => {
	if (cachedToken !== undefined) return cachedToken;
	try {
		cachedToken =
			Platform.OS === "web"
				? await AsyncStorage.getItem(TOKEN_KEY)
				: await SecureStore.getItemAsync(TOKEN_KEY);
	} catch {
		cachedToken = null;
	}
	return cachedToken;
};

/** Saves or clears the bearer token securely on the device. */
export const setAuthToken = async (token: string | null): Promise<void> => {
	cachedToken = token;
	try {
		if (Platform.OS === "web") {
			if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
			else await AsyncStorage.removeItem(TOKEN_KEY);
			return;
		}
		if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
		else await SecureStore.deleteItemAsync(TOKEN_KEY);
	} catch {
		// Non-fatal: in-memory token still keeps the current session working.
	}
};

export class ApiError extends Error {
	readonly status: number;
	readonly code: string;

	constructor(status: number, code: string, message: string) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.code = code;
	}
}

export const resolveAssetUrl = (pathOrUrl: string | null | undefined): string | null => {
	if (!pathOrUrl) return null;
	if (/^https?:\/\//i.test(pathOrUrl) || pathOrUrl.startsWith("file://")) {
		return pathOrUrl;
	}
	if (!API_BASE_URL) return pathOrUrl;
	return `${API_BASE_URL}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
};

interface ApiRequestOptions {
	method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
	body?: unknown;
	auth?: boolean;
}

/**
 * Typed JSON client for the Raspberry Pi Rust backend (`sohom-api`).
 * Attaches the bearer token when present and enforces a mobile-safe timeout.
 */
export const apiRequest = async <T>(
	path: string,
	options: ApiRequestOptions = {},
): Promise<T> => {
	if (!API_BASE_URL) {
		throw new ApiError(0, "networkError", "API base URL is not configured");
	}

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

	try {
		const headers: Record<string, string> = {
			Accept: "application/json",
		};
		if (options.body !== undefined) {
			headers["Content-Type"] = "application/json";
		}
		if (options.auth !== false) {
			const token = await getAuthToken();
			if (token) headers.Authorization = `Bearer ${token}`;
		}

		const response = await fetch(`${API_BASE_URL}${path}`, {
			method: options.method ?? "GET",
			headers,
			body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
			signal: controller.signal,
		});

		if (response.status === 204) {
			return undefined as T;
		}

		const text = await response.text();
		let parsed: unknown = null;
		if (text) {
			try {
				parsed = JSON.parse(text);
			} catch {
				parsed = { message: text };
			}
		}

		if (!response.ok) {
			const errObj =
				parsed && typeof parsed === "object"
					? (parsed as { error?: unknown; message?: unknown })
					: {};
			const code = typeof errObj.error === "string" ? errObj.error : "requestFailed";
			const message =
				typeof errObj.message === "string" ? errObj.message : `HTTP ${response.status}`;
			throw new ApiError(response.status, code, message);
		}

		return parsed as T;
	} catch (error) {
		if (error instanceof ApiError) throw error;
		throw new ApiError(0, "networkError", "Could not reach the Sohom server");
	} finally {
		clearTimeout(timer);
	}
};

/** Uploads a local picked avatar photo to the Rust server for 256px JPEG compression. */
export const uploadAvatarFile = async (localUri: string): Promise<string | null> => {
	if (!API_BASE_URL) return localUri;
	const token = await getAuthToken();
	if (!token) throw new ApiError(401, "unauthorized", "Sign in required");

	const form = new FormData();
	if (Platform.OS === "web") {
		const blob = await (await fetch(localUri)).blob();
		form.append("file", blob, "avatar.jpg");
	} else {
		// React Native's FormData accepts `{ uri, name, type }` file descriptors.
		const filePart = {
			uri: localUri,
			name: "avatar.jpg",
			type: "image/jpeg",
		};
		form.append("file", filePart as unknown as Blob);
	}

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 20_000);
	try {
		const response = await fetch(`${API_BASE_URL}/v1/avatars`, {
			method: "PUT",
			headers: { Authorization: `Bearer ${token}` },
			body: form,
			signal: controller.signal,
		});
		const data = (await response.json()) as {
			avatarUrl?: string | null;
			error?: string;
			message?: string;
		};
		if (!response.ok) {
			throw new ApiError(
				response.status,
				data.error ?? "uploadFailed",
				data.message ?? "Upload failed",
			);
		}
		return resolveAssetUrl(data.avatarUrl);
	} catch (error) {
		if (error instanceof ApiError) throw error;
		throw new ApiError(0, "networkError", "Avatar upload failed");
	} finally {
		clearTimeout(timer);
	}
};
