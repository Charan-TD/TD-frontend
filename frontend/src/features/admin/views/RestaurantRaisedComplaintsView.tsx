"use client";

import { useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { useAssignRestaurantRaisedComplaintMutation, useGetRestaurantRaisedComplaintQuery, useGetRestaurantRaisedComplaintsQuery, useGetRestaurantRaisedMessagesQuery, useReplyToRestaurantRaisedComplaintMutation, useResolveRestaurantRaisedComplaintMutation } from "../api/restaurantRaisedComplaintsApi";
import type { ComplaintStatus } from "../api/complaintsApi";
import { PageFooter } from "../components/PageFooter";
import { PeriodFilter, periodDate } from "../components/PeriodFilter";
import type { Period } from "../models/dashboardPeriod";
import { SectionSearch } from "../components/SectionActions";
import { SidePanel } from "../components/SidePanel";
import { SkeletonTable } from "../components/Skeleton";
import { StatusTabs } from "../components/StatusTabs";
import { errorMessage } from "./approvalShared";
import { useGetEmployeesQuery } from "../../employees/api/adminUsersApi";

const labels: Record<ComplaintStatus, string> = { PENDING: "Pending", REPLIED: "Replied", RESOLVED: "Resolved" };
const date = (value: string | null) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

export function RestaurantRaisedComplaintsView({ canRead, canReply }: { canRead: boolean; canReply: boolean }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [period, setPeriod] = useState<Period | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const list = useGetRestaurantRaisedComplaintsQuery({ page, limit: 10, ...(search.trim() && { search: search.trim() }), ...(status !== "all" && { status: status as ComplaintStatus }), ...(period && { from_date: periodDate(period.from), to_date: periodDate(period.to) }) }, { skip: !canRead });
  const pagination = list.currentData?.pagination;
  const rows = list.currentData?.data ?? [];
  return <section className="td-page">
    <SectionSearch value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search restaurant complaints" />
    {!canRead && <div className="api-state" role="alert">You need restaurant read permission to view complaints.</div>}
    <div className="td-reply-filters"><PeriodFilter period={period} onChange={(value) => { setPeriod(value); setPage(1); }} onClear={() => { setPeriod(null); setPage(1); }} /></div>
    <div className="td-table-card">
      <div className="td-table-card-head td-table-card-head--end"><StatusTabs placement="inline" label="Filter restaurant complaints by status" value={status} onChange={(value) => { setStatus(value); setPage(1); }} tabs={[{ id: "all", label: "All" }, { id: "PENDING", label: "Pending" }, { id: "REPLIED", label: "Replied" }, { id: "RESOLVED", label: "Resolved" }]} /></div>
      {canRead && list.isError && <div className="api-state api-state--error" role="alert">Unable to load restaurant complaints. {errorMessage(list.error)} <button type="button" onClick={() => void list.refetch()}>Retry</button></div>}
      {canRead && list.isFetching && !list.currentData && <SkeletonTable columns={["Complaint", "Restaurant", "Subject", "Status", "Assigned to", "Action"]} />}
      {canRead && list.currentData && !list.isError && <><div className="td-table-scroll"><table className="td-table"><thead><tr><th>Complaint</th><th>Restaurant</th><th>Subject</th><th>Status</th><th>Assigned to</th><th className="td-th-right">Action</th></tr></thead><tbody>{rows.map((item) => <tr key={item.complaint_number}><td><div className="td-contact"><strong>{item.complaint_number}</strong><small>{date(item.created_at)}</small></div></td><td>{item.restaurant_name}</td><td><div className="td-contact"><strong>{item.subject}</strong><small>{item.order_id || "No order"}</small></div></td><td>{labels[item.status] ?? item.status}</td><td>{item.handled_by_name || "Unassigned"}</td><td className="td-th-right"><button type="button" className="td-outline-btn" onClick={() => setSelected(item.complaint_number)}>View</button></td></tr>)}</tbody></table>{!rows.length && <div className="api-state">No restaurant complaints found.</div>}</div>{pagination && pagination.total_records > 0 && <PageFooter page={pagination.page} totalPages={pagination.total_pages} total={pagination.total_records} pageSize={pagination.limit} shown={rows.length} noun="complaints" onChange={setPage} disabled={list.isFetching} />}</>}
    </div>
    {selected && <RestaurantRaisedDetail key={selected} number={selected} canReply={canReply} onClose={() => setSelected(null)} />}
  </section>;
}

function RestaurantRaisedDetail({ number, canReply, onClose }: { number: string; canReply: boolean; onClose: () => void }) {
  const [message, setMessage] = useState("");
  const [employee, setEmployee] = useState("");
  const [page, setPage] = useState(1);
  const detail = useGetRestaurantRaisedComplaintQuery(number || skipToken);
  const item = detail.currentData;
  const resolved = item?.status === "RESOLVED";
  const employees = useGetEmployeesQuery({ all: true }, { skip: !canReply || !item || resolved });
  const messages = useGetRestaurantRaisedMessagesQuery({ number, page });
  const [reply, replyState] = useReplyToRestaurantRaisedComplaintMutation();
  const [assign, assignState] = useAssignRestaurantRaisedComplaintMutation();
  const [resolve, resolveState] = useResolveRestaurantRaisedComplaintMutation();
  const busy = replyState.isLoading || assignState.isLoading || resolveState.isLoading;
  const submitReply = async () => { if (!message.trim() || !canReply || resolved) return; try { await reply({ number, message: message.trim() }).unwrap(); setMessage(""); } catch { /* Display the error below. */ } };
  const submitAssign = async () => { if (!employee.trim() || !canReply || resolved) return; try { await assign({ number, employee_id: employee.trim() }).unwrap(); setEmployee(""); } catch { /* Display the error below. */ } };
  const submitResolve = async () => { try { await resolve(number).unwrap(); } catch { /* Display the error below. */ } };
  return <SidePanel open onClose={onClose} closeDisabled={busy} className="td-complaint-panel" title={number} description="Restaurant complaint details" footer={<button type="button" className="td-btn" disabled={busy} onClick={onClose}>Close</button>}>
    {detail.isFetching && !item && <div className="api-state">Loading complaint…</div>}
    {detail.isError && <div className="api-state api-state--error" role="alert">Unable to load complaint. {errorMessage(detail.error)} <button type="button" onClick={() => void detail.refetch()}>Retry</button></div>}
    {item && <div className="td-complaint-layout"><section className="td-complaint-summary"><div className="td-complaint-summary-top"><div><span className="td-complaint-eyebrow">Subject</span><h3>{item.subject}</h3></div><span className={`td-complaint-status td-complaint-status--${item.status.toLowerCase()}`}>{labels[item.status]}</span></div><div className="td-complaint-meta"><span>{item.restaurant_name} ({item.restaurant_id})</span><span>Order: {item.order_id || "—"}</span><span>Created: {date(item.created_at)}</span><span>Updated: {date(item.updated_at)}</span><span>Resolved: {date(item.resolved_at)}</span><span>Assigned to: {item.handled_by_name || item.handled_by || "Unassigned"}</span></div><div className="td-complaint-original"><span className="td-complaint-eyebrow">Description</span><p>{item.description}</p></div></section>
      <section className="td-complaint-section td-complaint-assignment"><div className="td-complaint-section-heading"><div><h4>Assigned employee</h4><p>Responsible for handling this complaint</p></div></div><div className="td-assignment-current"><span className="td-assignment-avatar" aria-hidden="true">{(item.handled_by_name || "?").trim().charAt(0).toUpperCase()}</span><div><small>Currently assigned to</small><strong>{item.handled_by_name || item.handled_by || "Unassigned"}</strong></div></div>
        {resolved ? <p className="td-complaint-note">Assignment cannot be changed after resolution.</p> : !canReply ? <p className="td-complaint-note">You need restaurant update permission to assign this complaint.</p> : <div className="td-assignment-form"><label className="td-complaint-reply"><span>{item.handled_by ? "Reassign employee" : "Assign an employee"}</span>{employees.isError ? <input value={employee} onChange={(event) => setEmployee(event.target.value)} placeholder="Enter employee ID" disabled={busy} /> : <select value={employee} onChange={(event) => setEmployee(event.target.value)} disabled={busy || employees.isFetching}><option value="">{employees.isFetching ? "Loading employees…" : "Select an employee"}</option>{employees.data?.employees.filter((person) => person.status === "Active").map((person) => <option key={person.id} value={person.id}>{person.name} ({person.empId})</option>)}</select>}</label>{employees.isError && <p className="td-complaint-note">Employee list unavailable. Enter an employee ID to assign. <button type="button" className="td-link-button" onClick={() => void employees.refetch()}>Retry</button></p>}{!employees.isFetching && !employees.isError && !employees.data?.employees.some((person) => person.status === "Active") && <p className="td-complaint-note">No active employees available.</p>}<button type="button" className="td-btn td-btn--primary" disabled={busy || !employee.trim() || employee === item.handled_by} onClick={() => void submitAssign()}>{assignState.isLoading ? "Assigning…" : item.handled_by ? "Reassign" : "Assign employee"}</button>{assignState.isError && <div className="api-state api-state--error" role="alert">Unable to assign employee. {errorMessage(assignState.error)}</div>}</div>}
      </section>
      <section className="td-complaint-section"><div className="td-complaint-section-heading"><div><h4>Conversation</h4><p>Messages with the restaurant</p></div></div>
        {messages.isFetching && !messages.currentData && <p>Loading messages…</p>}
        {messages.isError && <div className="api-state api-state--error" role="alert">Unable to load messages. {errorMessage(messages.error)} <button type="button" onClick={() => void messages.refetch()}>Retry</button></div>}
        {messages.currentData && !messages.isError && <><div className="td-complaint-messages">{messages.currentData.data.map((entry) => <div className="td-complaint-box" key={entry.id}><small>{entry.sender_name || (entry.sender_type === "RESTAURANT" ? "Restaurant" : "Employee")} · {date(entry.created_at)}</small><p>{entry.message}</p></div>)}{!messages.currentData.data.length && <p className="td-complaint-empty">No messages yet.</p>}</div>{messages.currentData.pagination.total_pages > 1 && <PageFooter page={messages.currentData.pagination.page} totalPages={messages.currentData.pagination.total_pages} total={messages.currentData.pagination.total_records} pageSize={messages.currentData.pagination.limit} shown={messages.currentData.data.length} noun="messages" onChange={setPage} disabled={messages.isFetching} />}</>}
        {resolved ? <p className="td-complaint-note">This complaint is resolved.</p> : canReply && <div className="td-complaint-compose"><label className="td-complaint-reply"><span>Reply to restaurant</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={5000} rows={3} disabled={busy} /></label><div className="td-complaint-actions"><button type="button" className="td-btn td-btn--primary" disabled={busy || !message.trim()} onClick={() => void submitReply()}>Send reply</button></div></div>}
        {replyState.isError && <div className="api-state api-state--error" role="alert">Unable to send reply. {errorMessage(replyState.error)}</div>}
      </section>
      {canReply && !resolved && <section className="td-complaint-section td-complaint-resolution"><div className="td-complaint-section-heading"><div><h4>Resolve complaint</h4><p>Mark this complaint as resolved when no further action is needed.</p></div></div><div className="td-complaint-actions"><button type="button" className="td-btn" disabled={busy} onClick={() => void submitResolve()}>{resolveState.isLoading ? "Resolving…" : "Resolve complaint"}</button></div>{resolveState.isError && <div className="api-state api-state--error" role="alert">Unable to resolve complaint. {errorMessage(resolveState.error)}</div>}</section>}
    </div>}
  </SidePanel>;
}
