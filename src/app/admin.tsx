import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatRow } from "@/components/ui/StatRow";
import { useStrings } from "@/i18n";
import { adminApi } from "@/services/admin";
import { useNoticeStore } from "@/stores/notice-store";
import {
	selectAdminActive,
	selectUsername,
	useSessionStore,
} from "@/stores/session-store";
import type { ListingStatus } from "@/types/food";

type AdminTab = "overview" | "users" | "listings" | "audit";

const formatListingStatus = (status: string, labels: Record<ListingStatus, string>) => {
	switch (status) {
		case "active":
		case "paused":
		case "claimed":
		case "expired":
			return labels[status];
		default:
			return status;
	}
};

const adminKeys = {
	all: ["admin"] as const,
	overview: ["admin", "overview"] as const,
	users: ["admin", "users"] as const,
	listings: ["admin", "listings"] as const,
	audit: ["admin", "audit"] as const,
};

/**
 * Hidden admin-only console reached via long-press on the Profile title.
 * Every query and mutation is also enforced server-side by the Rust `AdminUser` extractor.
 */
const AdminScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const queryClient = useQueryClient();
	const isAdmin = useSessionStore(selectAdminActive);
	const currentUsername = useSessionStore(selectUsername);
	const showNotice = useNoticeStore((s) => s.showNotice);
	const [tab, setTab] = useState<AdminTab>("overview");
	const [refreshing, setRefreshing] = useState(false);

	const enabled = isAdmin;

	const overviewQuery = useQuery({
		queryKey: adminKeys.overview,
		queryFn: adminApi.getOverview,
		enabled,
	});

	const usersQuery = useQuery({
		queryKey: adminKeys.users,
		queryFn: adminApi.listUsers,
		enabled: enabled && tab === "users",
	});

	const listingsQuery = useQuery({
		queryKey: adminKeys.listings,
		queryFn: adminApi.listListings,
		enabled: enabled && tab === "listings",
	});

	const auditQuery = useQuery({
		queryKey: adminKeys.audit,
		queryFn: () => adminApi.listAudit(40),
		enabled: enabled && tab === "audit",
	});

	const invalidateAll = () => {
		void queryClient.invalidateQueries({ queryKey: adminKeys.all });
		void queryClient.invalidateQueries({ queryKey: ["listings"] });
	};

	const handleRefresh = async () => {
		setRefreshing(true);
		await queryClient.invalidateQueries({ queryKey: adminKeys.all });
		setRefreshing(false);
	};

	const backupMutation = useMutation({
		mutationFn: adminApi.triggerBackup,
		onSuccess: (res) => {
			showNotice("success", t.admin.backupDone(res.filename));
			invalidateAll();
		},
		onError: () => showNotice("error", t.notice.actionFailed),
	});

	const updateUserMutation = useMutation({
		mutationFn: (args: {
			id: string;
			patch: { role?: "user" | "admin"; isDisabled?: boolean; revokeSessions?: boolean };
		}) => adminApi.updateUser(args.id, args.patch),
		onSuccess: () => {
			showNotice("success", t.admin.userUpdated);
			invalidateAll();
		},
		onError: () => showNotice("error", t.notice.actionFailed),
	});

	const deleteUserMutation = useMutation({
		mutationFn: adminApi.deleteUser,
		onSuccess: () => {
			showNotice("info", t.admin.userDeleted);
			invalidateAll();
		},
		onError: () => showNotice("error", t.notice.actionFailed),
	});

	const deleteListingMutation = useMutation({
		mutationFn: adminApi.deleteListing,
		onSuccess: () => {
			showNotice("info", t.admin.listingRemoved);
			invalidateAll();
		},
		onError: () => showNotice("error", t.notice.actionFailed),
	});

	const header = (
		<View className="min-h-11 flex-row items-center gap-3">
			<IconButton
				icon="chevron-back"
				accessibilityLabel={t.common.goBack}
				variant="card"
				onPress={() => router.back()}
			/>
			<AppText variant="headline" className="flex-1">
				{t.admin.title}
			</AppText>
			<Badge label={t.admin.roleAdmin} tone="accent" dot />
		</View>
	);

	if (!enabled) {
		return (
			<Screen role="none">
				{header}
				<Card>
					<AppText variant="callout" tone="muted">
						{t.admin.denied}
					</AppText>
				</Card>
			</Screen>
		);
	}

	const tabOptions = [
		{ value: "overview", label: t.admin.tabs.overview },
		{ value: "users", label: t.admin.tabs.users },
		{ value: "listings", label: t.admin.tabs.listings },
		{ value: "audit", label: t.admin.tabs.audit },
	] as const;

	const overview = overviewQuery.data;

	return (
		<Screen role="none" refreshing={refreshing} onRefresh={handleRefresh}>
			{header}

			<SegmentedControl options={tabOptions} value={tab} onChange={setTab} />

			{tab === "overview" ? (
				overviewQuery.isLoading || !overview ? (
					<ActivityIndicator colorClassName="accent-accent" />
				) : (
					<>
						<Card>
							<StatRow
								stats={[
									{ label: t.admin.users, value: t.num(overview.users) },
									{ label: t.admin.admins, value: t.num(overview.admins) },
									{ label: t.admin.sessions, value: t.num(overview.activeSessions) },
								]}
							/>
						</Card>

						<Card>
							<StatRow
								stats={[
									{ label: t.admin.liveListings, value: t.num(overview.liveListings) },
									{ label: t.admin.claims, value: t.num(overview.claims) },
									{ label: t.admin.community, value: t.num(overview.communityPosts) },
								]}
							/>
						</Card>

						<Card className="gap-3">
							<SectionHeader title={t.admin.database} icon="server-outline" />
							<View className="flex-row flex-wrap gap-2">
								<Badge
									label={t.admin.dbSize(
										Math.max(1, Math.round(overview.dbSizeBytes / 1024)),
									)}
									tone="neutral"
								/>
								<Badge
									label={t.admin.walSize(Math.round(overview.walSizeBytes / 1024))}
									tone="neutral"
								/>
								<Badge
									label={t.admin.backupsCount(overview.backupCount)}
									tone="success"
								/>
								<Badge
									label={t.admin.uptime(Math.floor(overview.uptimeSecs / 60))}
									tone="accent"
								/>
							</View>
							<AppText variant="caption" tone="muted">
								{overview.latestBackup
									? t.admin.latestBackup(overview.latestBackup)
									: t.admin.noBackups}
							</AppText>
							<Button
								fullWidth
								tone="primary"
								icon="cloud-download-outline"
								label={t.admin.runBackup}
								loading={backupMutation.isPending}
								onPress={() => backupMutation.mutate()}
							/>
						</Card>
					</>
				)
			) : null}

			{tab === "users" ? (
				usersQuery.isLoading ? (
					<ActivityIndicator colorClassName="accent-accent" />
				) : (
					<View className="gap-3">
						{(usersQuery.data ?? []).map((u) => {
							const isSelf = u.username === currentUsername;
							return (
								<Card key={u.id} className="gap-3">
									<View className="flex-row flex-wrap items-center justify-between gap-2">
										<AppText variant="headline">{u.username}</AppText>
										<View className="flex-row gap-1.5">
											<Badge
												label={u.role === "admin" ? t.admin.roleAdmin : t.admin.roleUser}
												tone={u.role === "admin" ? "accent" : "neutral"}
												dot
											/>
											{u.isDisabled ? (
												<Badge label={t.admin.disabled} tone="danger" />
											) : null}
										</View>
									</View>

									<AppText variant="caption" tone="muted">
										{[u.email, u.phone, t.admin.activeSessions(u.activeSessions)]
											.filter(Boolean)
											.join(" · ")}
									</AppText>

									{!isSelf ? (
										<View className="flex-row flex-wrap gap-2 border-t border-border pt-2">
											<Button
												size="compact"
												tone="secondary"
												label={u.role === "admin" ? t.admin.demote : t.admin.promote}
												loading={updateUserMutation.isPending}
												onPress={() =>
													updateUserMutation.mutate({
														id: u.id,
														patch: { role: u.role === "admin" ? "user" : "admin" },
													})
												}
											/>
											<Button
												size="compact"
												tone="secondary"
												label={u.isDisabled ? t.admin.enable : t.admin.disable}
												loading={updateUserMutation.isPending}
												onPress={() =>
													updateUserMutation.mutate({
														id: u.id,
														patch: { isDisabled: !u.isDisabled },
													})
												}
											/>
											<Button
												size="compact"
												tone="ghost"
												label={t.admin.revokeSessions}
												loading={updateUserMutation.isPending}
												onPress={() =>
													updateUserMutation.mutate({
														id: u.id,
														patch: { revokeSessions: true },
													})
												}
											/>
											<Button
												size="compact"
												tone="danger"
												icon="trash-outline"
												label={t.admin.deleteUser}
												loading={deleteUserMutation.isPending}
												onPress={() => deleteUserMutation.mutate(u.id)}
											/>
										</View>
									) : null}
								</Card>
							);
						})}
					</View>
				)
			) : null}

			{tab === "listings" ? (
				listingsQuery.isLoading ? (
					<ActivityIndicator colorClassName="accent-accent" />
				) : (listingsQuery.data ?? []).length === 0 ? (
					<Card>
						<AppText variant="callout" tone="muted">
							{t.admin.noListings}
						</AppText>
					</Card>
				) : (
					<View className="gap-3">
						{(listingsQuery.data ?? []).map((item) => (
							<Card key={item.id} className="gap-2">
								<View className="flex-row items-center justify-between gap-2">
									<AppText variant="headline" className="flex-1">
										{item.title}
									</AppText>
									<Badge
										label={formatListingStatus(item.status, t.status)}
										tone="neutral"
									/>
								</View>
								<AppText variant="caption" tone="muted">
									{[
										t.map.by(item.serverName),
										t.map.portions(item.remainingServings, item.servings),
										t.day(item.createdAt),
									].join(" · ")}
								</AppText>
								<Button
									size="compact"
									tone="danger"
									icon="trash-outline"
									label={t.admin.deleteListing}
									loading={deleteListingMutation.isPending}
									onPress={() => deleteListingMutation.mutate(item.id)}
								/>
							</Card>
						))}
					</View>
				)
			) : null}

			{tab === "audit" ? (
				auditQuery.isLoading ? (
					<ActivityIndicator colorClassName="accent-accent" />
				) : (auditQuery.data ?? []).length === 0 ? (
					<Card>
						<AppText variant="callout" tone="muted">
							{t.admin.noAudit}
						</AppText>
					</Card>
				) : (
					<Card className="gap-3">
						{(auditQuery.data ?? []).map((entry) => (
							<View key={entry.id} className="gap-0.5 border-b border-border pb-2">
								<AppText variant="callout" className="font-sans-semibold">
									{`${entry.actorUsername} · ${entry.action}`}
								</AppText>
								<AppText variant="caption" tone="muted">
									{[entry.target, entry.details, t.day(entry.createdAt)]
										.filter(Boolean)
										.join(" · ")}
								</AppText>
							</View>
						))}
					</Card>
				)
			) : null}
		</Screen>
	);
};

export default AdminScreen;
