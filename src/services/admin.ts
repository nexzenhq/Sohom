import { apiRequest } from "@/services/api";

export interface AdminOverview {
	users: number;
	admins: number;
	activeSessions: number;
	liveListings: number;
	totalListings: number;
	claims: number;
	volunteerEvents: number;
	communityPosts: number;
	dbSizeBytes: number;
	walSizeBytes: number;
	backupCount: number;
	latestBackup: string | null;
	uptimeSecs: number;
	version: string;
}

export interface AdminUserItem {
	id: string;
	username: string;
	email: string | null;
	phone: string | null;
	role: "user" | "admin";
	isDisabled: boolean;
	createdAt: number;
	activeSessions: number;
}

export interface AdminListingItem {
	id: string;
	title: string;
	serverName: string;
	servings: number;
	remainingServings: number;
	status: string;
	createdAt: number;
	expiresAt: number;
}

export interface AdminAuditEntry {
	id: string;
	actorUsername: string;
	action: string;
	target: string;
	details: string | null;
	createdAt: number;
}

export interface BackupResult {
	filename: string;
	sizeBytes: number;
}

/** Elevated admin API client. Every endpoint is verified server-side by `AdminUser`. */
export const adminApi = {
	getOverview: () => apiRequest<AdminOverview>("/v1/admin/overview"),
	listUsers: () => apiRequest<AdminUserItem[]>("/v1/admin/users"),
	updateUser: (
		id: string,
		patch: { role?: "user" | "admin"; isDisabled?: boolean; revokeSessions?: boolean },
	) =>
		apiRequest<{ ok: boolean }>(`/v1/admin/users/${encodeURIComponent(id)}`, {
			method: "PATCH",
			body: patch,
		}),
	deleteUser: (id: string) =>
		apiRequest<{ ok: boolean }>(`/v1/admin/users/${encodeURIComponent(id)}`, {
			method: "DELETE",
		}),
	listListings: () => apiRequest<AdminListingItem[]>("/v1/admin/listings"),
	deleteListing: (id: string) =>
		apiRequest<{ ok: boolean }>(`/v1/admin/listings/${encodeURIComponent(id)}`, {
			method: "DELETE",
		}),
	triggerBackup: () => apiRequest<BackupResult>("/v1/admin/backup", { method: "POST" }),
	listAudit: (limit = 30) =>
		apiRequest<AdminAuditEntry[]>(`/v1/admin/audit?limit=${limit}`),
};
