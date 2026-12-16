"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { InitialsAvatar } from "../components/InitialsAvatar";
import { SectionSearch } from "../components/SectionActions";
import { useGetActivityUsersInfiniteQuery, useGetCustomerActivityQuery, type ActivityPeriod, type ActivityType, type CustomerActivity } from "../api/usersApi";
import { takeActivityFocus } from "../viewmodels/activityFocus";
import { isUserBlocked } from "../viewmodels/usersViewModel";
import { errorMessage } from "./approvalShared";

type Activity = CustomerActivity["activity"][number];
const dayLabel = (d: Date) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((today.getTime() - date.getTime()) / 86400000);
  const formatted = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return diff === 0 ? `Today · ${formatted}` : diff === 1 ? `Yesterday · ${formatted}` : formatted;
};
const dateTime = (value: string | null) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
};
const eventLabel = (event: Activity) => {
  const labels: Record<string, string> = { ORDER_PLACED: "Order placed", COMPLAINT_CREATED: "Complaint raised", COMPLAINT_RESOLVED: "Complaint resolved" };
  const name = labels[event.event] ?? event.event.toLowerCase().replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase());
  return `${name} · ${event.reference}`;
};

export function UserActivityView() {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string | null>(() => takeActivityFocus());
  const [category, setCategory] = useState<ActivityType>("all");
  const [range, setRange] = useState<ActivityPeriod>("7d");
  const [page, setPage] = useState(1);
  const usersQuery = useGetActivityUsersInfiniteQuery(search);
  const users = useMemo(() => {
    const unique = new Map(usersQuery.currentData?.pages.flatMap((item) => item.users).map((item) => [item.id, item]) ?? []);
    return [...unique.values()];
  }, [usersQuery.currentData]);
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const { fetchNextPage, hasNextPage, isFetching, isError } = usersQuery;
  useEffect(() => {
    const root = listRef.current, sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasNextPage || isFetching || isError) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void fetchNextPage(); }, { root, rootMargin: "100px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetching, isError, usersQuery.currentData]);
  const user = users.find((u) => u.id === picked || u.customer_id === picked) ?? users[0] ?? null;
  const customerId = user?.customer_id || user?.id;
  const activity = useGetCustomerActivityQuery(customerId ? { customerId, period: range, type: category, page } : skipToken);
  const data = activity.currentData;
  const groups = (data?.activity ?? []).reduce<{ key: string; label: string; items: Activity[] }[]>((acc, event) => {
    const date = new Date(event.occurred_at);
    const key = Number.isNaN(date.getTime()) ? "unknown" : date.toDateString();
    const last = acc[acc.length - 1];
    if (last?.key === key) last.items.push(event);
    else acc.push({ key, label: key === "unknown" ? "Unknown date" : dayLabel(date), items: [event] });
    return acc;
  }, []);
  const spent = data?.summary.total_spent;
  const spentNumber = spent == null ? NaN : Number(spent);
  const spentLabel = Number.isFinite(spentNumber) ? `₹${spentNumber.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "Unavailable";

  return <section className="td-activity-view">
    <SectionSearch value={search} onChange={(value) => { setSearch(value); setPicked(null); setPage(1); }} placeholder="Search a user to track" />
    <aside className="td-activity-users">
      <header><h3>Users</h3><p>Pick a user to see their activity</p></header>
      <div className="td-activity-users-scroll" ref={listRef}><ul>
        {users.map((u) => <li key={u.id}><button type="button" className={u.id === user?.id ? "is-active" : ""} onClick={() => { setPicked(u.id); setPage(1); }}><InitialsAvatar name={u.full_name} imageUrl={u.profile_image_url} size={32} /><span><b>{u.full_name || "Unnamed user"}</b><small>{isUserBlocked(u) ? "Blocked" : u.phone || "—"}</small></span></button></li>)}
        {!users.length && !usersQuery.isError && <li className="td-user-empty">{usersQuery.isFetching ? "Loading users…" : "No users found."}</li>}
      </ul>{usersQuery.isFetchingNextPage && <div className="td-activity-loading" role="status"><span className="td-activity-spinner" aria-hidden="true" />Loading more users…</div>}{usersQuery.isError && <div className="td-activity-loading" role="alert">Unable to load users. <button type="button" onClick={() => { if (users.length) void fetchNextPage(); else void usersQuery.refetch(); }}>Retry</button></div>}<div ref={sentinelRef} aria-hidden="true" /></div>
    </aside>
    {user ? <div className="td-activity-main-col">
      <div className="td-activity-profile"><InitialsAvatar name={user.full_name} imageUrl={user.profile_image_url} size={52} /><div><h3>{data?.customer.full_name || user.full_name || "Unnamed user"}<span className={`td-user-pill${isUserBlocked(user) ? " is-blocked" : ""}`}>{isUserBlocked(user) ? "Blocked" : "Active"}</span></h3><p>{[data?.customer.phone ?? user.phone, data?.customer.email ?? user.email, user.created_at ? `Joined ${new Date(user.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}` : null].filter(Boolean).join(" · ")}</p></div></div>
      {activity.isFetching && !data && <div className="api-state" role="status">Loading activity…</div>}
      {activity.isError && <div className="api-state api-state--error" role="alert">Unable to load customer activity. {errorMessage(activity.error)} <button type="button" onClick={() => void activity.refetch()}>Retry</button></div>}
      {!activity.isError && data && <div className="td-activity-tiles"><div><small>Orders in period</small><strong>{data.summary.order_count}</strong></div><div><small>Delivered order total</small><strong>{spentLabel}</strong></div><div><small>Complaints in period</small><strong>{data.summary.complaint_count}</strong></div><div><small>Latest order in period</small><strong className="td-activity-date">{dateTime(data.summary.latest_order_at)}</strong></div></div>}
      <div className="td-activity-feed-card"><header><h3>Activity</h3><select value={category} onChange={(e) => { setCategory(e.target.value as ActivityType); setPage(1); }} aria-label="Activity type"><option value="all">All activity</option><option value="order">Orders</option><option value="complaint">Complaints</option></select><select value={range} onChange={(e) => { setRange(e.target.value as ActivityPeriod); setPage(1); }} aria-label="Time range"><option value="7d">Last 7 days</option><option value="15d">Last 15 days</option><option value="1m">Last month</option><option value="1y">Last year</option></select></header>
        {!activity.isError && data && <><p className="td-activity-context">Summary covers this period. Order totals include delivered normal orders; group requests are excluded.</p><div className="td-activity-feed-scroll" role="region" aria-label="Activity timeline" tabIndex={0}>{groups.map((group, groupIndex) => <div key={`${group.key}-${groupIndex}`}><div className="td-activity-day">{group.label}</div><ul>{group.items.map((event, index) => { const date = new Date(event.occurred_at); return <li key={`${event.event}-${event.reference}-${event.occurred_at}-${index}`}><i /><span>{eventLabel(event)}<small className="td-activity-status">Current status: {event.current_status.replace(/_/g, " ")}</small></span><em>{event.type === "order" ? "Orders" : "Complaints"}</em><time dateTime={event.occurred_at}>{Number.isNaN(date.getTime()) ? "—" : date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</time></li>; })}</ul></div>)}{!groups.length && <p className="td-user-empty td-activity-none">No activity in this period.</p>}</div>{data.pagination.total_pages > 1 && <div className="td-activity-more"><button type="button" className="td-outline-btn" disabled={page <= 1 || activity.isFetching} onClick={() => setPage((n) => n - 1)}>Previous</button><span>Page {data.pagination.page} of {data.pagination.total_pages}</span><button type="button" className="td-outline-btn" disabled={page >= data.pagination.total_pages || activity.isFetching} onClick={() => setPage((n) => n + 1)}>Next</button></div>}</>}
      </div>
    </div> : <div className="api-state">Select a user to see their activity.</div>}
  </section>;
}
