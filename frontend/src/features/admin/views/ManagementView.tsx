"use client";

import { useState } from "react";

import type { CustomerUser } from "../models/customerUser";

import { TransientSuccessMessage } from "../components/TransientSuccessMessage";
import { StatusTabs } from "../components/StatusTabs";
import { UserDetailsPanel } from "./UserDetailsPanel";
import { UserActivityView } from "./UserActivityView";
import { ComplaintsView } from "./ComplaintsView";
import { setActivityFocus } from "../viewmodels/activityFocus";
import { RefundsScreen, SettlementsScreen, TransactionsScreen } from "../../payments/views/PaymentScreens";
import { EmergencyPayoutsScreen } from "../../payments/views/EmergencyPayoutsScreen";
import { SectionSearch } from "../components/SectionActions";
import { PageFooter } from "../components/PageFooter";
import { InitialsAvatar } from "../components/InitialsAvatar";
import { StatusSwitch } from "../components/StatusSwitch";
import { useGetUserQuery } from "../api/usersApi";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { SkeletonTable } from "../components/Skeleton";
import { noAccess } from "../models/disabledReason";

import {
  isUserBlocked,
  useUsersViewModel,
} from "../viewmodels/usersViewModel";


import type { Restaurant } from "../../restaurants/api/restaurantsApi";
import { RestaurantListView } from "./RestaurantListView";
import { RecommendedMenuView } from "./RecommendedMenuView";
import { RestaurantApprovalsView } from "./RestaurantApprovalsView";
import { RestaurantDetailsView } from "./RestaurantDetailsView";
import { OrdersView } from "../../orders/views/OrdersView";
import { GroupOrdersView } from "../../orders/views/GroupOrdersView";
import { DeliveryPartnersView } from "../../riders/views/DeliveryPartnersView";
import { StationsView } from "../../stations/views/StationsView";
import { OperationsAnalyticsView, OrdersAnalyticsView, UsersAnalyticsView } from "../../analytics/views/AnalyticsViews";
import { RestaurantReport, SalesReport, StationReport } from "../../analytics/views/LiveAnalyticsViews";
import { ReplyModerationView } from "../../feedback/ReplyModerationView";
import { CampaignsView } from "../../marketing/views/CampaignsView";
import { MarketingPerformanceView } from "../../marketing/views/MarketingPerformanceView";
import { OffersView } from "../../marketing/views/OffersView";

type Props = {
  notificationRestaurantId: string | null;
  onCloseNotificationRestaurant: () => void;
  canUpdateRiders: boolean;
  canUpdatePayments: boolean;
  selectedSubsection: string;
  onSelectSubsection: (subsection: string) => void;
  /** Whether the signed-in person may block / unblock users. */
  canUpdateUsers: boolean;
  canReadComplaints: boolean;
  canReplyComplaints: boolean;
  canModerateReplies: boolean;
  /** What the signed-in person may do with stations. */
  stationAccess: { insert: boolean; update: boolean };
  /** Whether the signed-in person may add restaurant categories. */
  canAddRestaurantCategory: boolean;
  canBlockRestaurants: boolean;
  canUnblockRestaurants: boolean;
  canAssignGroupOrders: boolean;
};

export function ManagementView({
  notificationRestaurantId,
  onCloseNotificationRestaurant,
  canUpdateRiders,
  canUpdatePayments,
  selectedSubsection,
  onSelectSubsection,
  canUpdateUsers,
  canReadComplaints,
  canReplyComplaints,
  canModerateReplies,
  stationAccess,
  canAddRestaurantCategory,
  canBlockRestaurants,
  canUnblockRestaurants,
  canAssignGroupOrders,
}: Props) {
  const section =
    selectedSubsection.split("-")[0] || "users";

  if (section === "users") {
    return (
      <UsersWorkspace
        onSelectSubsection={onSelectSubsection}
        subsection={selectedSubsection as UserWorkspaceMap}
        canUpdateUsers={canUpdateUsers}
        canReadComplaints={canReadComplaints}
        canReplyComplaints={canReplyComplaints}
      />
    );
  }

  if (section === "riders") {
    return (
      <DeliveryPartnersView
        canUpdateRiders={canUpdateRiders}
        subsection={selectedSubsection}
        onSelectSubsection={onSelectSubsection}
      />
    );
  }

  if (section === "restaurants") {
    if (notificationRestaurantId && selectedSubsection === "restaurants-all") return <RestaurantDetailsView key={notificationRestaurantId} restaurantId={notificationRestaurantId} restaurantName="Restaurant" onBack={onCloseNotificationRestaurant} />;
    return (
      <RestaurantWorkspace
        subsection={selectedSubsection}
        onSelectSubsection={onSelectSubsection}
        canAddCategory={canAddRestaurantCategory}
        canBlockRestaurants={canBlockRestaurants}
        canUnblockRestaurants={canUnblockRestaurants}
      />
    );
  }

  if (section === "grouporders") return <GroupOrdersView canAssign={canAssignGroupOrders} />;

  if (section === "orders") {
    return (
      <OrdersView />
    );
  }

  if (section === "sales") {
    if (selectedSubsection === "sales-payouts") return <EmergencyPayoutsScreen canUpdate={canUpdatePayments} />;
    if (selectedSubsection === "sales-settlements") return <SettlementsScreen />;
    if (selectedSubsection === "sales-refunds") return <RefundsScreen />;
    return <TransactionsScreen />;
  }

  if (section === "stations") {
    return (
      <StationsView
        canInsert={stationAccess.insert}
        canUpdate={stationAccess.update}
      />
    );
  }

  if (section === "feedback") {
    return selectedSubsection === "feedback-complaints" ? <ComplaintsView key="feedback-complaints" canRead={canReadComplaints} canReply={canReplyComplaints} initialKind="restaurant" /> : <ReplyModerationView canModerate={canModerateReplies} />;
  }

  if (section === "marketing") {
    return (
      <MarketingWorkspace
        subsection={selectedSubsection}
      />
    );
  }

  if (section === "reports") {
    return (
      <ReportsWorkspace
        subsection={selectedSubsection}
        canReadRestaurants={canReadComplaints}
      />
    );
  }

  return (
    <section className="management-hero">
      <div>
        <h2>Management</h2>
        <p>Operational workspace</p>
      </div>
    </section>
  );
}

type UserWorkspaceMap =
  | "users-all"
  | "users-blocked"
  | "users-complaints"
  | "users-activity";

function UsersWorkspace({
  subsection,
  canUpdateUsers,
  canReadComplaints,
  canReplyComplaints,
  onSelectSubsection,
}: {
  onSelectSubsection: (subsection: string) => void;
  subsection: UserWorkspaceMap;
  canUpdateUsers: boolean;
  canReadComplaints: boolean;
  canReplyComplaints: boolean;
}) {
  if (subsection === "users-complaints") return <ComplaintsView canRead={canReadComplaints} canReply={canReplyComplaints} />;
  if (subsection === "users-activity") return <UserActivityView />;

  return (
    <UsersTable
      onSelectSubsection={onSelectSubsection}
      blockedOnly={subsection === "users-blocked"}
      canUpdateUsers={canUpdateUsers}
    />
  );
}

function UserReasonLabel({ user }: { user: CustomerUser }) {
  const blocked = isUserBlocked(user);
  const listReason = user.reason?.trim() || user.status_reason?.trim();
  const details = useGetUserQuery(user.id, { skip: !blocked || !!listReason || !user.id });
  const reason = listReason || details.currentData?.reason?.trim() || details.currentData?.status_reason?.trim();
  return blocked && reason ? <span className="td-st-reason">Reason: {reason}</span> : null;
}

function UsersTable({
  blockedOnly,
  canUpdateUsers,
  onSelectSubsection,
}: {
  onSelectSubsection: (subsection: string) => void;
  blockedOnly: boolean;
  canUpdateUsers: boolean;
}) {
  const blockUserHint = (user: CustomerUser) =>
    noAccess(isUserBlocked(user) ? "unblock users" : "block users");

  const [userFilter, setUserFilter] = useState<"all" | "active" | "blocked">(blockedOnly ? "blocked" : "all");
  const vm = useUsersViewModel(userFilter);
  const [blockingUser, setBlockingUser] = useState<CustomerUser | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const activating = !!blockingUser && isUserBlocked(blockingUser);
  const blockDetails = useGetUserQuery(blockingUser?.id ?? "", { skip: !activating || !blockingUser?.id, refetchOnMountOrArgChange: true });
  const previousReason = blockDetails.currentData?.reason || blockDetails.currentData?.status_reason || blockingUser?.reason || blockingUser?.status_reason;
  const changeStatus = (user: CustomerUser) => {
    setReasonError("");
    setBlockReason("");
    setBlockingUser(user);
  };

  const joined = (value: string | null | undefined) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? `Joined ${date.toLocaleDateString("en-GB", { month: "short", year: "numeric" })}` : null;
  };

  return (
    <section className="td-page">
      <SectionSearch value={vm.search} onChange={vm.onSearch} placeholder="Search users by name, phone or email" />
      <TransientSuccessMessage message={vm.successMessage} />

      {vm.errorMessage && <div className="api-state api-state--error">{vm.errorMessage}</div>}

      <div className={"td-table-card" + (vm.isFetching ? " is-refreshing" : "")}>
        <div className="td-table-card-head">
          <h3>User List</h3>
          <StatusTabs placement="inline" label="Filter users by status" value={userFilter} onChange={(value) => { vm.onSearch(vm.search); setUserFilter(value as "all" | "active" | "blocked"); }}
            tabs={[{ id: "all", label: "All", count: vm.userCounts.all }, { id: "active", label: "Active", count: vm.userCounts.active }, { id: "blocked", label: "Blocked", count: vm.userCounts.blocked }]} />
        </div>

        {vm.isLoading && <SkeletonTable columns={["Customer", "Phone", "Email", "Status"]} />}
        {vm.isError && <div className="api-state api-state--error">Unable to load users. Check the API connection and refresh.</div>}

        {!vm.isLoading && !vm.isError && (
          <>
            <div className="td-table-scroll">
              <table className="td-table">
                <thead>
                  <tr><th>Customer</th><th>Phone</th><th>Email</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {vm.users.map((user) => (
                    <tr
                      key={user.customer_id || user.id}
                      className="is-clickable"
                      tabIndex={0}
                      aria-label={`Open details for ${user.full_name || "user"}`}
                      onClick={() => vm.setSelectedUser(user)}
                      onKeyDown={(event) => {
                        if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) {
                          event.preventDefault();
                          vm.setSelectedUser(user);
                        }
                      }}
                    >
                      <td>
                        <div className="td-member">
                          <InitialsAvatar name={user.full_name} imageUrl={user.profile_image_url} size={36} />
                          <span><strong>{user.full_name ?? "Unnamed user"}</strong><small>{joined(user.created_at) ?? `ID ${user.customer_id || user.id}`}</small><UserReasonLabel user={user} /></span>
                        </div>
                      </td>
                      <td className="td-muted">{user.phone ?? "-"}</td>
                      <td className="td-muted">{user.email ?? "-"}</td>
                      <td>
                        <StatusSwitch
                          checked={!isUserBlocked(user)}
                          onLabel="Active"
                          offLabel="Blocked"
                          label={`${isUserBlocked(user) ? "Unblock" : "Block"} ${user.full_name || "user"}`}
                          disabled={!canUpdateUsers || vm.isUpdating}
                          tooltip={!canUpdateUsers ? blockUserHint(user) : vm.isUpdating ? "Please wait, another user's status is being updated" : undefined}
                          tooltipKind={canUpdateUsers ? undefined : "access"}
                          onChange={() => changeStatus(user)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!vm.users.length && <div className="api-state">No users found.</div>}
            </div>

            {vm.users.length > 0 && <PageFooter page={vm.page} totalPages={vm.totalPages} total={vm.totalUsers} pageSize={vm.pageSize} shown={vm.users.length} noun="users" onChange={vm.setPage} disabled={vm.isFetching} />}
          </>
        )}
      </div>

      {vm.selectedUser && (
        <UserDetailsPanel
          user={vm.selectedUser}
          onClose={() =>
            vm.setSelectedUser(null)
          }
          onToggleBlock={() =>
            changeStatus(vm.selectedUser!)
          }
          onViewActivity={() => { setActivityFocus(vm.selectedUser!.id); onSelectSubsection("users-activity"); }}
          onViewAllOrders={() => onSelectSubsection("orders-all")}
          isUpdating={vm.isUpdating}
          canUpdate={canUpdateUsers}
          successMessage={vm.successMessage}
        />
      )}
      <ConfirmDialog open={!!blockingUser} title={activating ? "Activate user?" : "Block user?"} tone={activating ? "default" : "danger"} confirmLabel={activating ? "Activate user" : "Block user"} busyLabel="Saving…" busy={vm.isUpdating}
        message={<div className={activating ? "td-user-reactivation" : undefined}>
          {activating && <><p className="td-user-reactivation-intro">Review why <strong>{blockingUser?.full_name || "this user"}</strong> was blocked before restoring access.</p><div className="td-user-block-reason"><span className="td-user-block-reason-label">Reason for blocking</span><p>{blockDetails.isFetching ? "Loading block reason…" : previousReason || (blockDetails.isError ? "Unable to load the block reason." : "No block reason is available.")}</p>{blockDetails.isError && <button type="button" className="td-link-button" onClick={() => void blockDetails.refetch()}>Retry</button>}</div></>}
          {!activating && <p>Enter the reason for blocking {blockingUser?.full_name || "this user"}.</p>}
          <label className="approval-confirm-reason">{activating ? "Reason for activation" : "Reason"}<textarea rows={3} value={blockReason} maxLength={500} placeholder={activating ? "Explain why this user is being reactivated" : undefined} onChange={(event) => { setBlockReason(event.target.value); setReasonError(""); }} /></label>
          {reasonError && <div className="api-state api-state--error" role="alert">{reasonError}</div>}{vm.errorMessage && <div className="api-state api-state--error" role="alert">{vm.errorMessage}</div>}
        </div>}
        onConfirm={() => { if (activating && (blockDetails.isFetching || (blockDetails.isError && !previousReason))) { setReasonError("Load the block reason before activating this user."); return; } if (!blockReason.trim()) { setReasonError(`Enter a reason for ${activating ? "activating" : "blocking"} this user.`); return; } if (blockingUser) void vm.toggleBlock(blockingUser, blockReason.trim()).then((ok) => { if (ok) setBlockingUser(null); }); }}
        onCancel={() => setBlockingUser(null)} />
    </section>
  );
}

function MarketingWorkspace({ subsection }: { subsection: string }) {
  if (subsection === "marketing-campaigns") return <CampaignsView />;
  if (subsection === "marketing-coupons") return <OffersView kind="coupon" />;
  return <OffersView />;
}

function ReportsWorkspace({ subsection, canReadRestaurants }: { subsection: string; canReadRestaurants: boolean }) {
  if (subsection === "reports-orders") return <OrdersAnalyticsView />;
  if (subsection === "reports-users") return <UsersAnalyticsView />;
  if (subsection === "reports-operations") return <OperationsAnalyticsView />;
  if (subsection === "reports-marketing") return <MarketingPerformanceView />;
  if (!canReadRestaurants) return <div className="api-state" role="alert">You need restaurant read permission to view this report.</div>;
  if (subsection === "reports-restaurants") return <RestaurantReport />;
  if (subsection === "reports-stations") return <StationReport />;
  return <SalesReport />;
}

function RestaurantWorkspace({
  subsection,
  onSelectSubsection,
  canAddCategory,
  canBlockRestaurants,
  canUnblockRestaurants,
}: {
  subsection: string;
  onSelectSubsection: (subsection: string) => void;
  canAddCategory: boolean;
  canBlockRestaurants: boolean;
  canUnblockRestaurants: boolean;
}) {
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);

  const [restaurantSubsection, setRestaurantSubsection] = useState(subsection);
  if (restaurantSubsection !== subsection) {
    setRestaurantSubsection(subsection);
    setSelectedRestaurant(null);
  }

  if (subsection === "restaurants-approvals") {
    return <RestaurantApprovalsView />;
  }

  if (subsection === "restaurants-menu") {
    return <RecommendedMenuView canAddCategory={canAddCategory} />;
  }

  if (selectedRestaurant) {
    return (
      <RestaurantDetailsView
        restaurantId={selectedRestaurant.id}
        restaurantName={selectedRestaurant.name}
        fallback={{ ...selectedRestaurant.record, id: selectedRestaurant.id, name: selectedRestaurant.name }}
        onBack={() => setSelectedRestaurant(null)}
      />
    );
  }

  return (
    <RestaurantListView
      onSelect={setSelectedRestaurant}
      onReviewApprovals={() => onSelectSubsection("restaurants-approvals")}
      canBlockRestaurants={canBlockRestaurants}
      canUnblockRestaurants={canUnblockRestaurants}
    />
  );
}
