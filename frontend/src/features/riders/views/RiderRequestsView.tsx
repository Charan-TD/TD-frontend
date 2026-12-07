"use client";

import { useState, type ReactNode } from "react";
import { ApprovalDialog } from "../../admin/components/ApprovalDialog";
import { SidePanel } from "../../admin/components/SidePanel";
import { ListPagination } from "../../admin/components/ListPagination";
import { InitialsAvatar } from "../../admin/components/InitialsAvatar";
import { Skeleton } from "../../admin/components/Skeleton";
import { SectionActions, SectionSearch } from "../../admin/components/SectionActions";
import { errorMessage, formatDate } from "../../admin/views/approvalShared";
import { useDecideRiderRequestMutation, useGetRiderApprovalHistoryQuery, useGetRiderRequestQuery, useGetRiderRequestsQuery, type RiderRequestStatus } from "../api/riderRequestsApi";
import { riderDocuments, riderRecord } from "../models/riderDocuments";

type Raw = Record<string, unknown>;
const record = (value: unknown): Raw => value && typeof value === "object" && !Array.isArray(value) ? value as Raw : {};
const value = (v: unknown) => v == null || v === "" ? "—" : String(v);
const requestId = (row: Raw) => String(row.request_id ?? record(row.request).id ?? row.id ?? "");
const riderId = (data: Raw) => String(riderRecord(data).id ?? record(data.request).rider_uuid ?? record(data.request).rider_id ?? data.rider_uuid ?? "");

function DetailSkeleton({ rows = 4 }: { rows?: number }) {
  return <div className="td-rider-detail-skeleton" role="status" aria-label="Loading rider details" aria-busy="true">{Array.from({ length: rows }, (_, index) => <div key={index}><Skeleton width="32%" height={11} /><Skeleton width="60%" height={13} /></div>)}</div>;
}

function RiderCardSkeleton() {
  return <article className="td-dp-card" role="status" aria-label="Loading rider request" aria-busy="true">
    <header><div className="td-avatar"><Skeleton width={40} height={40} /></div><span><Skeleton width="48%" height={14} /><Skeleton width="68%" height={11} /></span></header>
    <dl>{["Mobile", "Restaurant", "Vehicle RC", "Licence"].map((label) => <div key={label}><dt>{label}</dt><dd><Skeleton width="70%" height={13} /></dd></div>)}</dl>
    <ul className="td-dp-checks" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <li key={index}><Skeleton width={18} height={18} /><Skeleton width="55%" /></li>)}</ul>
    <footer><Skeleton width={70} height={32} /><Skeleton width={45} height={12} /><Skeleton width={78} height={32} /></footer>
  </article>;
}

function LoadingValue({ data, loading }: { data: unknown; loading: boolean }) {
  return loading && (data == null || data === "") ? <Skeleton width="65%" height={13} /> : <>{value(data)}</>;
}

function Fields({ data }: { data: Raw }) {
  return <dl>{Object.entries(data).filter(([, v]) => v != null && typeof v !== "object").map(([key, v]) => {
    const label = key.replace(/_/g, " ");
    const isUrl = typeof v === "string" && /^https?:\/\//i.test(v);
    return <div key={key}><dt>{label}</dt><dd>{isUrl ? <a href={v} target="_blank" rel="noreferrer">Open document</a> : value(v)}</dd></div>;
  })}</dl>;
}

function RequestDetails({ id }: { id: string }) {
  const detail = useGetRiderRequestQuery(id, { refetchOnMountOrArgChange: true });
  const data = record(detail.data);
  const internalId = riderId(data);
  const history = useGetRiderApprovalHistoryQuery(internalId, { skip: !internalId, refetchOnMountOrArgChange: true });
  const historyData = history.data;
  const attempts = Array.isArray(historyData) ? historyData : record(historyData).history ?? record(historyData).requests ?? record(historyData).attempts;
  if (detail.isLoading) return <DetailSkeleton rows={8} />;
  if (detail.isError) return <p role="alert">Unable to load request: {errorMessage(detail.error)}</p>;
  return <div className="td-ord-panel">
    {(["request", "rider", "restaurant"] as const).map((key) => Object.keys(record(data[key])).length > 0 && <section key={key}><h4>{key[0].toUpperCase() + key.slice(1)}</h4><Fields data={record(data[key])} /></section>)}
    {!data.request && !data.rider && <section><h4>Details</h4><Fields data={data} /></section>}
    <section><h4>Approval history</h4>{!internalId ? <p>Rider ID unavailable.</p> : history.isLoading ? <DetailSkeleton rows={3} /> : history.isError ? <p role="alert">Unable to load history: {errorMessage(history.error)}</p> : Array.isArray(attempts) && attempts.length ? attempts.map((attempt, index) => <Fields key={index} data={record(attempt)} />) : <p>No approval history available.</p>}</section>
  </div>;
}

function RiderRequestCard({ row, status, canUpdate, busy, onView, onDecision }: {
  row: Raw; status: RiderRequestStatus; canUpdate: boolean; busy: boolean;
  onView: (id: string) => void; onDecision: (id: string, name: string, action: "accept" | "reject") => void;
}) {
  const id = requestId(row);
  const detail = useGetRiderRequestQuery(id, { skip: !id, refetchOnMountOrArgChange: true });
  const data = record(detail.data);
  const rider = { ...riderRecord(row), ...riderRecord(data) };
  const restaurant = { ...record(row.restaurant), ...record(data.restaurant) };
  const request = { ...record(row.request), ...record(data.request) };
  const state = String(request.approval_status ?? row.approval_status ?? row.status ?? request.status ?? "").toUpperCase();
  const pending = state === "PENDING" || (!state && status === "PENDING");
  const rawName = rider.rider_name ?? rider.full_name ?? row.full_name ?? row.rider_name;
  const name = value(rawName);
  const submitted = request.submitted_at ?? row.submitted_at ?? row.created_at;
  const documents = riderDocuments(rider);
  const imageUrl = rider.rider_profile_img ?? rider.profile_image_url;
  return <article className="td-dp-card">
    <header><InitialsAvatar name={name} imageUrl={typeof imageUrl === "string" ? imageUrl : undefined} size={40} /><span><strong><LoadingValue data={rawName} loading={detail.isLoading} /></strong><small>Rider · {submitted ? `submitted ${formatDate(String(submitted))}` : "application"}</small></span><i className={`td-dp-state${state === "REJECTED" ? " is-warn" : ""}`}>{pending ? "Pending review" : state === "ACCEPTED" ? "Approved" : (state || "Pending")}</i></header>
    <dl><div><dt>Mobile</dt><dd><LoadingValue loading={detail.isLoading} data={rider.phone_number ?? rider.phone ?? rider.mobile ?? row.phone_number ?? row.phone} /></dd></div><div><dt>Restaurant</dt><dd><LoadingValue loading={detail.isLoading} data={restaurant.name ?? row.restaurant_name} /></dd></div><div><dt>Vehicle RC</dt><dd><LoadingValue loading={detail.isLoading} data={rider.Bike_RC_number ?? rider.bike_rc_number ?? row.Bike_RC_number} /></dd></div><div><dt>Licence</dt><dd><LoadingValue loading={detail.isLoading} data={rider.license_number ?? row.license_number} /></dd></div></dl>
    {!id ? <p className="td-rider-doc-state">Request ID unavailable.</p> : detail.isError ? <p className="td-rider-doc-state" role="alert">Unable to load rider details. <button type="button" className="td-view-link" onClick={() => void detail.refetch()}>Retry</button></p> : !detail.currentData ? <ul className="td-dp-checks" aria-label="Loading documents" aria-busy="true">{documents.map((doc) => <li key={doc.label}><Skeleton width={18} height={18} /><Skeleton width="55%" /></li>)}</ul> : <ul className="td-dp-checks">{documents.map((doc) => <li key={doc.label} className={doc.available ? undefined : "is-unavailable"}><span aria-hidden="true">{doc.available ? "✓" : "–"}</span>{doc.available ? doc.label : `${doc.label} link unavailable`}</li>)}</ul>}
    <footer>{pending && canUpdate && <button type="button" className="td-btn td-btn--small td-btn--reject" disabled={!id || busy} onClick={() => onDecision(id, name, "reject")}>Reject</button>}<button type="button" className="td-view-link" disabled={!id} onClick={() => onView(id)}>View</button>{pending && canUpdate && <button type="button" className="td-btn td-btn--small td-btn--approve" disabled={!id || busy} onClick={() => onDecision(id, name, "accept")}>Approve</button>}</footer>

  </article>;
}

export function RiderRequestsView({ tabs, canUpdate }: { tabs: ReactNode; canUpdate: boolean }) {
  const [status, setStatus] = useState<RiderRequestStatus>("PENDING");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ id: string; name: string; action: "accept" | "reject" } | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const requests = useGetRiderRequestsQuery({ status, search: search.trim(), page, limit: 20 });
  const listLoading = requests.isFetching && !requests.currentData;
  const [decide, decision] = useDecideRiderRequestMutation();
  const submit = async (id: string, action: "accept" | "reject") => {
    if (!canUpdate) return;
    if (action === "reject" && !reason.trim()) { setError("Enter a rejection reason."); return; }
    setError("");
    try {
      await decide({ id, decision: action, reason: reason.trim() }).unwrap();
      setConfirmation(null); setReason(""); setSelected(null);
    } catch (err) {
      const code = record(err).status;
      const serverMessage = record(record(err).data).message;
      setError(code === 409
        ? `The rider request could not be processed${typeof serverMessage === "string" && serverMessage.trim() ? `: ${serverMessage}` : ". It may have already been reviewed or replaced by a newer request."} Refreshing the list.`
        : errorMessage(err));
    }
  };
  return <section className="td-page">
    <SectionSearch value={search} onChange={(next) => { setSearch(next); setPage(1); }} placeholder="Search name or mobile" />
    <SectionActions><label className="td-select"><select aria-label="Approval status" value={status} onChange={(e) => { setStatus(e.target.value as RiderRequestStatus); setPage(1); }}><option value="PENDING">Pending</option><option value="ACCEPTED">Approved</option><option value="REJECTED">Rejected</option><option value="ALL">All statuses</option></select></label></SectionActions>
    <div className="td-table-card"><div className="td-table-card-head td-table-card-head--end">{tabs}</div></div>
    {error && <div className="api-state api-state--error" role="alert">{error}</div>}
    {requests.isError && <div className="api-state api-state--error" role="alert">Unable to load rider requests: {errorMessage(requests.error)}</div>}
    {listLoading && <div className="td-dp-grid"><RiderCardSkeleton /><RiderCardSkeleton /></div>}
    <div className="td-dp-grid">{requests.currentData?.requests.map((row) => <RiderRequestCard key={requestId(row)} row={row} status={status} canUpdate={canUpdate} busy={decision.isLoading} onView={setSelected} onDecision={(id, name, action) => { setConfirmation({ id, name, action }); setReason(""); setError(""); }} />)}</div>
    <ApprovalDialog open={!!confirmation} action={confirmation?.action === "reject" ? "reject" : "approve"} title={confirmation?.action === "reject" ? "Reject this rider?" : "Approve this rider?"} description={confirmation?.action === "reject" ? "Give a reason for rejecting this application." : "This rider application will be approved."} details={confirmation ? [["Rider", confirmation.name]] : []} reason={reason} onReasonChange={setReason} error={error} busy={decision.isLoading} onCancel={() => { setConfirmation(null); setReason(""); setError(""); }} onConfirm={() => { if (confirmation) void submit(confirmation.id, confirmation.action); }} />
    {!listLoading && !requests.isError && !requests.currentData?.requests.length && <div className="api-state">No rider requests found.</div>}
    {requests.currentData && requests.currentData.totalPages > 1 && <ListPagination page={page} count={requests.currentData.totalPages} onChange={setPage} />}
    <SidePanel open={!!selected} onClose={() => setSelected(null)} title="Rider request" footer={<button type="button" className="td-btn td-btn--small" onClick={() => setSelected(null)}>Close</button>}>{selected && <RequestDetails id={selected} />}</SidePanel>
  </section>;
}
