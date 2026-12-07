"use client";

import { useState } from "react";
import { useApproveProfileEditMutation, useGetProfileEditRequestsQuery, useRejectProfileEditMutation, type ProfileEditRequest } from "../../restaurants/api/profileEditRequestsApi";
import { ApprovalDialog } from "../components/ApprovalDialog";
import { Icon } from "../components/Icon";
import { SidePanel } from "../components/SidePanel";
import { errorMessage, str } from "./approvalShared";
import { displayProfileChanges, groupLabel, type DisplayChange } from "./profileEditChanges";
import { Value, labelFor } from "./ProfileEditApprovalsPanel";

const when = (value: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : null;
};

type SelectedDetail = { request: ProfileEditRequest; change: DisplayChange; side: "current" | "requested" };
const documentNames: Record<string, string> = {
  pan_card: "pan_document_url", pan_document_id: "pan_document_url", adhaar_card: "aadhaar_document_url", aadhaar_card: "aadhaar_document_url", aadhaar_document_id: "aadhaar_document_url", gst_document: "gst_document_url", gst_document_id: "gst_document_url", fssai: "fssai_document_url", fssai_document_id: "fssai_document_url", business_proof: "business_proof_document_url", business_proof_document_id: "business_proof_document_url", bank_proof: "bank_proof_url", bank_proof_id: "bank_proof_url",
};
const documentFields = new Set([...Object.keys(documentNames), ...Object.values(documentNames)]);
const liveNames: Record<string, string> = { pan_number: "pan", gst: "gstin", business_proof_number: "business_proof_document_number", fssai_expiry_date: "fssai_valid_until" };

function ChangeDetails({ selection, restaurant, onClose }: { selection: SelectedDetail; restaurant: Record<string, unknown>; onClose: () => void }) {
  const { request, change, side } = selection;
  const requested = side === "requested";
  const allFields = change.fields ?? [];
  const fields = allFields.filter((field) => !field.endsWith("_url") || !allFields.some((other) => documentNames[other] === field));
  const get = (field: string) => {
    const live = restaurant[field] ?? restaurant[liveNames[field]];
    const current = Object.hasOwn(request.previousValues, field) ? request.previousValues[field] : live;
    return requested && Object.hasOwn(request.requestedChanges, field) ? request.requestedChanges[field] : current;
  };
  return <SidePanel open onClose={onClose} title={`${requested ? "Requested" : "Current"} ${groupLabel(change.field) ?? "details"}`}>
    <dl className="review-rows">
      {fields.map((field) => {
        const raw = get(field);
        const urlKey = documentNames[field] ?? (field.endsWith("_url") ? field : undefined);
        const source = requested ? request.requestedChanges : request.previousValues;
        const link = (typeof raw === "string" && /^https?:\/\//i.test(raw)) ? raw : urlKey && typeof source[urlKey] === "string" ? source[urlKey] : !requested && urlKey && typeof restaurant[urlKey] === "string" ? restaurant[urlKey] : null;
        return <div key={field}><dt>{documentFields.has(field) ? "Document" : labelFor(field)}</dt><dd>{documentFields.has(field) ? (typeof link === "string" && /^https?:\/\//i.test(link) ? <a href={link} target="_blank" rel="noopener noreferrer">View document</a> : raw ? "Document link unavailable" : "Not provided") : str(raw)}</dd></div>;
      })}
    </dl>
  </SidePanel>;
}

export function RestaurantProfileEditsBanner({ restaurantIds, ownerName, restaurant, initialRequest }: { restaurantIds: string[]; ownerName: string | null; restaurant: Record<string, unknown>; initialRequest?: ProfileEditRequest }) {
  const { data: pending = [] } = useGetProfileEditRequestsQuery("pending");
  const [approve] = useApproveProfileEditMutation();
  const [reject] = useRejectProfileEditMutation();
  const [open, setOpen] = useState(!!initialRequest);
  const [approveIds, setApproveIds] = useState<string[] | null>(null);
  const [rejectIds, setRejectIds] = useState<string[] | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState<SelectedDetail | null>(null);
  const ids = restaurantIds.map((id) => id.toLowerCase());
  const pendingRequests = pending.filter((item) => ids.includes(item.restaurantId.toLowerCase()));
  const historical = initialRequest && initialRequest.status !== "pending" ? initialRequest : null;
  const requests = historical ? [historical] : pendingRequests;
  if (!requests.length) return null;
  const rows = requests.flatMap((request) => displayProfileChanges(request.requestedChanges, request.previousValues, restaurant).map((change) => ({ request, change })));
  const decide = async (selected: string[], action: "approve" | "reject") => {
    setBusy(true); setError(null);
    const failures: string[] = [];
    for (const id of selected) {
      try {
        if (action === "approve") await approve(id).unwrap();
        else await reject({ id, rejection_reason: reason.trim() }).unwrap();
      } catch (failure) { failures.push(errorMessage(failure)); }
    }
    setBusy(false); setApproveIds(null); setRejectIds(null); setReason("");
    if (failures.length) setError(`${selected.length - failures.length} of ${selected.length} requests processed. ${failures.length} failed: ${failures.join("; ")}`);
  };
  const allIds = requests.map((request) => request.id);
  const submitted = requests.length === 1 ? when(requests[0].createdAt) : null;
  return <div className={`td-rd-edits${open ? " td-rd-edits--open" : ""}`}>
    <div className="td-rd-edits-head">
      <button type="button" className="td-rd-edits-toggle" aria-expanded={open} aria-label={open ? "Hide changes" : "Show changes"} onClick={() => setOpen(!open)}><span className={open ? "is-open" : undefined}><Icon name="chevron-down" size={14} /></span></button>
      <div><b>{historical ? `Profile edit request ${historical.status}` : `Owner changed ${rows.length} detail${rows.length === 1 ? "" : "s"} - waiting for your approval`}</b><small>{historical ? (historical.rejectionReason ? `Reason: ${historical.rejectionReason}` : "Review the requested changes below.") : `${ownerName ? `Requested by ${ownerName}` : "Requested"}${submitted ? ` on ${submitted}` : ""}. ${requests.length > 1 ? `${requests.length} pending requests. ` : ""}Customers keep seeing the current details until you approve.`}</small></div>
      {!historical && <div className="td-rd-edits-actions"><button type="button" className="td-outline-btn" disabled={busy} onClick={() => { setError(null); setRejectIds(allIds); }}>Reject all</button><button type="button" className="td-btn td-btn--primary td-btn--small" disabled={busy} onClick={() => { setError(null); setApproveIds(allIds); }}>Approve all</button></div>}
    </div>
    {error && <div className="api-state api-state--error" role="alert">{error}</div>}
    {open && <div className="td-table-scroll"><table className="td-table td-rd-edits-table"><thead><tr><th>Field</th><th>Current</th><th>New</th><th className="td-th-right">Action</th></tr></thead><tbody>
      {rows.map(({ request, change }, index) => {
        const { field, current, requested, currentMap, requestedMap } = change;
        const grouped = !!change.fields;
        const value = (side: "current" | "requested", item: unknown, map?: string) => grouped ? <button type="button" className="td-view-link" onClick={() => setSelection({ request, change, side })}>{str(item) === "-" ? (groupLabel(field) ?? "View details") : str(item)}</button> : <><Value field={field} value={item} />{map && <> · <a className="td-view-link" href={map} target="_blank" rel="noopener noreferrer">View on map</a></>}</>;
        return <tr key={`${request.id}-${field}-${index}`}><td>{groupLabel(field) ?? labelFor(field)}</td><td className="td-muted">{value("current", current, currentMap)}</td><td><strong>{value("requested", requested, requestedMap)}</strong></td><td className="td-th-right">{!historical && <span className="td-rd-edits-row"><button type="button" className="td-outline-btn td-outline-btn--danger" disabled={busy} onClick={() => { setError(null); setRejectIds([request.id]); }}>Reject</button><button type="button" className="td-outline-btn td-rd-edits-approve" disabled={busy} onClick={() => { setError(null); setApproveIds([request.id]); }}>Approve</button></span>}</td></tr>;
      })}
      {!rows.length && <tr><td colSpan={4}>No change details were returned.</td></tr>}
    </tbody></table>{!historical && <div className="api-state" role="note">Each action applies to the entire submitted request, including its other changes.</div>}</div>}
    <ApprovalDialog open={!!approveIds || !!rejectIds} action={rejectIds ? "reject" : "approve"}
      title={rejectIds ? "Reject requested changes?" : "Approve requested changes?"}
      description={rejectIds ? "All changes in the selected requests will be rejected." : "All changes in the selected requests will be applied to the restaurant."}
      details={[["Restaurant", typeof restaurant.name === "string" ? restaurant.name : "Restaurant"], ["Requests", String((rejectIds ?? approveIds)?.length ?? 0)]]}
      reason={reason} onReasonChange={setReason} busy={busy}
      onCancel={() => { setApproveIds(null); setRejectIds(null); setReason(""); }}
      onConfirm={() => { if (rejectIds) void decide(rejectIds, "reject"); else if (approveIds) void decide(approveIds, "approve"); }} />
    {selection && <ChangeDetails selection={selection} restaurant={restaurant} onClose={() => setSelection(null)} />}
  </div>;
}
