"use client";

import { useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { useGetAdminComplaintMetricsQuery, useGetAdminComplaintQuery, useGetAdminComplaintsQuery, useReplyToAdminComplaintMutation, type ComplaintStatus } from "../api/complaintsApi";
import { InitialsAvatar } from "../components/InitialsAvatar";
import { PageFooter } from "../components/PageFooter";
import { PeriodFilter, periodDate } from "../components/PeriodFilter";
import type { Period } from "../models/dashboardPeriod";
import { SectionSearch } from "../components/SectionActions";
import { SidePanel } from "../components/SidePanel";
import { SkeletonTable } from "../components/Skeleton";
import { StatusTabs } from "../components/StatusTabs";
import { TransientSuccessMessage } from "../components/TransientSuccessMessage";
import { errorMessage } from "./approvalShared";
import { RestaurantComplaintConversation } from "./RestaurantComplaintConversation";
import { RestaurantRaisedComplaintsView } from "./RestaurantRaisedComplaintsView";

type Filter = "all" | ComplaintStatus;
const label: Record<ComplaintStatus, string> = { PENDING: "Pending", REPLIED: "Replied", RESOLVED: "Resolved" };
const dateOf = (value: string | null | undefined) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
};

export function ComplaintsView({ canRead, canReply, initialKind = "customer" }: { canRead: boolean; canReply: boolean; initialKind?: "customer" | "restaurant" }) {
  const [kind, setKind] = useState<string>(initialKind);
  return <><StatusTabs label="Complaint source" value={kind} onChange={setKind} tabs={[{ id: "customer", label: "From customers" }, { id: "restaurant", label: "From restaurants" }]} />{kind === "customer" ? <CustomerComplaintsView canRead={canRead} canReply={canReply} /> : <RestaurantRaisedComplaintsView canRead={canRead} canReply={canReply} />}</>;
}

function CustomerComplaintsView({ canRead, canReply }: { canRead: boolean; canReply: boolean }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState<Period | null>(null);
  const from = period ? periodDate(period.from) : "";
  const to = period ? periodDate(period.to) : "";
  const [selected, setSelected] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");
  const invalidDates = !!from && !!to && from > to;
  const baseFilters = { ...(search.trim() && { search: search.trim() }), ...(from && { start_date: from }), ...(to && { end_date: to }) };
  const skip = !canRead || invalidDates;
  const list = useGetAdminComplaintsQuery({ ...baseFilters, page, ...(filter !== "all" && { status: filter }) }, { skip });
  const metrics = useGetAdminComplaintMetricsQuery(baseFilters, { skip });
  const detail = useGetAdminComplaintQuery(canRead && selected ? selected : skipToken);
  const [sendReply, replyState] = useReplyToAdminComplaintMutation();
  const rows = list.currentData?.data ?? [];
  const pagination = list.currentData?.pagination;
  const close = () => { if (replyState.isLoading) return; setSelected(null); setReply(""); replyState.reset(); };
  const send = async () => {
    if (!selected || !reply.trim() || !canReply) return;
    try {
      await sendReply({ number: selected, message: reply.trim() }).unwrap();
      setReply("");
      setMessage(`Reply sent for ${selected}.`);
    } catch { /* The error is shown in the panel. */ }
  };
  const counts = metrics.currentData;
  const tiles = [
    { label: "Total complaints", value: counts?.total_no_of_complaints, tone: "neutral" },
    { label: "Pending", value: counts?.pending, tone: "danger" },
    { label: "Replied", value: counts?.replied, tone: "info" },
    { label: "Resolved", value: counts?.resolved, tone: "success" },
  ];

  return <section className="td-page">
    <SectionSearch value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search complaint or order number" />
    <TransientSuccessMessage message={message} />
    {!canRead && <div className="api-state" role="alert">You need restaurant read permission to view complaints.</div>}
    <div className="td-reply-filters">
      <PeriodFilter period={period} onChange={(value) => { setPeriod(value); setPage(1); }} onClear={() => { setPeriod(null); setPage(1); }} />
    </div>
    {invalidDates && <div className="api-state api-state--error" role="alert">The start date must be on or before the end date.</div>}
    {canRead && !invalidDates && metrics.isError && <div className="api-state api-state--error" role="alert">Unable to load complaint counts. {errorMessage(metrics.error)} <button type="button" onClick={() => void metrics.refetch()}>Retry</button></div>}
    <div className="td-stats">{tiles.map((tile) => <div key={tile.label} className="td-stat td-stat--static"><span className={`td-stat-icon td-dot-icon td-dot-icon--${tile.tone}`}><i /></span><span className="td-stat-body"><strong>{tile.value ?? "—"}</strong><small>{tile.label}</small></span></div>)}</div>
    <div className="td-table-card">
      <div className="td-table-card-head td-table-card-head--end"><StatusTabs placement="inline" label="Filter complaints by status" value={filter} onChange={(value) => { setFilter(value as Filter); setPage(1); }} tabs={[{ id: "all", label: "All", count: counts?.total_no_of_complaints }, { id: "PENDING", label: "Pending", count: counts?.pending }, { id: "REPLIED", label: "Replied", count: counts?.replied }, { id: "RESOLVED", label: "Resolved", count: counts?.resolved }]} /></div>
      {!skip && list.isError && <div className="api-state api-state--error" role="alert">Unable to load complaints. {errorMessage(list.error)} <button type="button" onClick={() => void list.refetch()}>Retry</button></div>}
      {!skip && list.isFetching && !list.currentData && <SkeletonTable columns={["Complaint", "Raised by", "Status", "Date", "Action"]} />}
      {!skip && list.currentData && !list.isError && <><div className="td-table-scroll"><table className="td-table"><thead><tr><th>Complaint</th><th>Raised by</th><th>Status</th><th>Date</th><th className="td-th-right">Action</th></tr></thead><tbody>{rows.map((complaint) => <tr key={complaint.complaint_number}><td><div className="td-contact"><strong>{complaint.complaint_number}</strong><small>{complaint.description}</small></div></td><td><div className="td-member"><InitialsAvatar name={complaint.customer_name} size={28} /><span>{complaint.customer_name || "Customer"}</span></div></td><td>{label[complaint.status] ?? complaint.status}</td><td className="td-muted">{dateOf(complaint.created_at)}</td><td className="td-th-right"><button type="button" className="td-outline-btn" onClick={() => { setSelected(complaint.complaint_number); setMessage(""); }}>View</button></td></tr>)}</tbody></table>{!rows.length && <div className="api-state">No complaints found.</div>}</div>{pagination && pagination.total_records > 0 && <PageFooter page={pagination.page} totalPages={pagination.total_pages} total={pagination.total_records} pageSize={pagination.limit} shown={rows.length} noun="complaints" onChange={setPage} disabled={list.isFetching} />}</>}
    </div>
    {selected && <SidePanel open onClose={close} closeDisabled={replyState.isLoading} className="td-complaint-panel" title={selected} description="Complaint details and conversations" footer={<button type="button" className="td-btn" disabled={replyState.isLoading} onClick={close}>Close</button>}>
      {detail.isFetching && !detail.currentData && <div className="api-state">Loading complaint?</div>}
      {detail.isError && <div className="api-state api-state--error" role="alert">Unable to load complaint. {errorMessage(detail.error)} <button type="button" onClick={() => void detail.refetch()}>Retry</button></div>}
      {detail.currentData && <div className="td-complaint-layout">
        <section className="td-complaint-summary" aria-label="Complaint details">
          <div className="td-complaint-summary-top"><div><span className="td-complaint-eyebrow">Complaint category</span><h3>{detail.currentData.category || "Complaint"}</h3></div><span className={`td-complaint-status td-complaint-status--${detail.currentData.status.toLowerCase()}`}>{label[detail.currentData.status] ?? detail.currentData.status}</span></div>
          <div className="td-complaint-meta"><span>{detail.currentData.customer_name || "Customer"}</span>{detail.currentData.order_number && <span>{detail.currentData.order_number}</span>}<span>{dateOf(detail.currentData.created_at)}</span></div>
          <div className="td-complaint-original"><span className="td-complaint-eyebrow">Customer complaint</span><p>{detail.currentData.description}</p></div>
        </section>
        <RestaurantComplaintConversation key={selected} number={selected} status={detail.currentData.status} canReply={canReply} />
        <section className="td-complaint-section" aria-labelledby="customer-conversation-heading">
          <div className="td-complaint-section-heading"><div><h4 id="customer-conversation-heading">Customer conversation</h4><p>Messages between you and the customer</p></div></div>
          <div className="td-complaint-messages">{(detail.currentData.messages ?? []).map((entry) => <div className="td-complaint-box" key={entry.id}><small>{entry.sender_type} ? {dateOf(entry.created_at)}</small><p>{entry.message}</p></div>)}{!detail.currentData.messages?.length && <p className="td-complaint-empty">No messages yet.</p>}</div>
          {detail.currentData.status === "RESOLVED" ? <p className="td-complaint-note">This complaint is resolved and cannot receive replies.</p> : canReply ? <div className="td-complaint-compose"><label className="td-complaint-reply"><span>Reply to customer</span><textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} placeholder="Write your reply to the customer?" disabled={replyState.isLoading} /></label><div className="td-complaint-actions"><button type="button" className="td-btn td-btn--primary" disabled={!reply.trim() || replyState.isLoading} onClick={() => void send()}>{replyState.isLoading ? "Sending?" : "Send reply"}</button></div></div> : <p className="td-complaint-note">You need restaurant update permission to reply.</p>}
          {replyState.isError && <div className="api-state api-state--error" role="alert">Unable to send reply. {errorMessage(replyState.error)}</div>}
        </section>
      </div>}
    </SidePanel>}
  </section>;
}
