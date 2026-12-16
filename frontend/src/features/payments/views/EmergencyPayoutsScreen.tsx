"use client";

import { useState } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import "./payouts.css";
import { PageFooter } from "../../admin/components/PageFooter";
import { PeriodFilter, periodDate } from "../../admin/components/PeriodFilter";
import type { Period } from "../../admin/models/dashboardPeriod";
import { ConfirmDialog } from "../../admin/components/ConfirmDialog";
import { usePaymentSettingsQuery, useUpdatePaymentSettingsMutation, useCommissionSettingsQuery, useUpdateCommissionSettingsMutation, useEmergencyPayoutsQuery, useEmergencyPayoutQuery, useReviewEmergencyPayoutMutation } from "../api/paymentsApi";

function errorText(error: unknown) {
  const e = error as { status?: number | string; data?: { message?: string } } | undefined;
  if (e?.status === 409) return "This request has already been reviewed or the balance changed. Refresh and review the current details.";
  if (e?.status === 403) return "You do not have permission to perform this action.";
  return e?.data?.message || "Something went wrong. Please try again.";
}
const money = (value: string | undefined) => value == null ? "—" : `₹${value}`;

function Settings({ canUpdate }: { canUpdate: boolean }) {
  const settings = usePaymentSettingsQuery();
  const [update, mutation] = useUpdatePaymentSettingsMutation();
  const [message, setMessage] = useState("");
  return <section className="payout-settings"><div className="payout-heading"><div><span className="payout-eyebrow">PAYOUT SETTINGS</span><h2>Payout intervals</h2><p>Configure the intervals for regular and emergency payouts.</p></div></div>
    {settings.isLoading && <p>Loading settings…</p>}
    {settings.isError && <p role="alert">{errorText(settings.error)} <button type="button" onClick={() => void settings.refetch()}>Retry</button></p>}
    {settings.data && <form key={`${settings.data.regular_payout_days}-${settings.data.emergency_payout_days}`} onSubmit={async (event) => {
      event.preventDefault(); setMessage("");
      const form = new FormData(event.currentTarget);
      const regular = Number(form.get("regular")); const emergency = Number(form.get("emergency"));
      if (!Number.isSafeInteger(regular) || regular < 1 || !Number.isSafeInteger(emergency) || emergency < 1) { setMessage("Intervals must be positive whole numbers."); return; }
      try { await update({ regular_payout_days: regular, emergency_payout_days: emergency }).unwrap(); await settings.refetch(); setMessage("Payout intervals saved."); } catch { /* Error is displayed below. */ }
    }} className="payout-settings-form">
      <label><span>Regular payouts</span><small>Interval between regular payouts</small><div className="payout-input"><input name="regular" type="number" min="1" step="1" required defaultValue={settings.data.regular_payout_days} disabled={!canUpdate || mutation.isLoading} /><span>days</span></div></label>{" "}
      <label><span>Emergency payouts</span><small>Interval between emergency payouts</small><div className="payout-input"><input name="emergency" type="number" min="1" step="1" required defaultValue={settings.data.emergency_payout_days} disabled={!canUpdate || mutation.isLoading} /><span>days</span></div></label>{" "}
      <button className="td-btn payout-primary" type="submit" disabled={!canUpdate || mutation.isLoading}>Save intervals</button>
      {!canUpdate && <p>You have read-only access.</p>}{message && <p role="status">{message}</p>}{mutation.isError && <p role="alert">{errorText(mutation.error)}</p>}
    </form>}
  </section>;
}

function CommissionSettings({ canUpdate }: { canUpdate: boolean }) {
  const settings = useCommissionSettingsQuery();
  const [update, mutation] = useUpdateCommissionSettingsMutation();
  const [message, setMessage] = useState("");

  return <section className="payout-settings"><div className="payout-heading"><div><span className="payout-eyebrow">COMMISSION SETTINGS</span><h2>TrainDhaba commission</h2><p>Set the global commission percentage.</p></div></div>
    {settings.isLoading && <p>Loading commission…</p>}
    {settings.isError && <p role="alert">{errorText(settings.error)} <button type="button" onClick={() => void settings.refetch()}>Retry</button></p>}
    {settings.data && <form className="payout-settings-form payout-commission-form" onSubmit={async (event) => {
      event.preventDefault();
      setMessage("");
      mutation.reset();
      const value = String(new FormData(event.currentTarget).get("commission") ?? "").trim();
      if (!/^\d+(?:\.\d{1,2})?$/.test(value) || Number(value) > 100) { setMessage("Enter a percentage from 0 to 100 with up to two decimal places."); return; }
      try {
        await update({ traindhaba_commission: value }).unwrap();
        void settings.refetch();
        setMessage("Commission saved.");
      } catch { /* Error is displayed below. */ }
    }}>
      <label><span>Commission percentage</span><small>Global TrainDhaba commission</small><div className="payout-input"><input name="commission" type="number" min="0" max="100" step="0.01" required defaultValue={settings.data.traindhaba_commission} disabled={!canUpdate || mutation.isLoading} /><span>%</span></div></label>
      <button className="td-btn payout-primary" type="submit" disabled={!canUpdate || mutation.isLoading}>{mutation.isLoading ? "Saving…" : "Save commission"}</button>
      {!canUpdate && <p>You have read-only access.</p>}{message && <p role="status">{message}</p>}{mutation.isError && <p role="alert">{errorText(mutation.error)}</p>}
    </form>}
  </section>;
}

export function EmergencyPayoutsScreen({ canUpdate }: { canUpdate: boolean }) {
  const [page, setPage] = useState(1); const [status, setStatus] = useState(""); const [restaurant, setRestaurant] = useState(""); const [period, setPeriod] = useState<Period | null>(null); const from = period ? periodDate(period.from) : ""; const to = period ? periodDate(period.to) : ""; const [selected, setSelected] = useState<string | null>(null); const [reason, setReason] = useState(""); const [action, setAction] = useState<"APPROVE" | "REJECT" | null>(null); const [message, setMessage] = useState("");
  const [reasonError, setReasonError] = useState("");
  const validDates = !from || !to || from <= to;
  const list = useEmergencyPayoutsQuery({ page, ...(status && { status }), ...(restaurant.trim() && { restaurant_id: restaurant.trim() }), ...(from && { from_date: from }), ...(to && { to_date: to }) }, { skip: !validDates });
  const detail = useEmergencyPayoutQuery(selected ?? skipToken);
  const [review, reviewState] = useReviewEmergencyPayoutMutation();
  const submit = async () => {
    if (!selected || !action || (action === "REJECT" && !reason.trim())) return;
    try { await review({ id: selected, action, ...(action === "REJECT" ? { rejection_reason: reason.trim() } : {}) }).unwrap(); setMessage(action === "APPROVE" ? "Payout approved." : "Payout rejected."); setAction(null); setReason(""); await Promise.all([list.refetch(), detail.refetch()]); }
    catch { await Promise.all([list.refetch(), detail.refetch()]); }
  };
  return <section className="td-perf payout-page"><Settings canUpdate={canUpdate} /><CommissionSettings canUpdate={canUpdate} /><section className="payout-requests"><div className="payout-heading"><div><span className="payout-eyebrow">PAYOUT REQUESTS</span><h2>Emergency payout requests</h2><p>Review requests and manage payout decisions.</p></div></div>
    <div className="payout-filters"><label>Status <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">All</option><option value="PENDING">Pending</option><option value="COMPLETED">Completed</option><option value="REJECTED">Rejected</option></select></label>{" "}
    <label>Restaurant ID <input value={restaurant} onChange={e => { setRestaurant(e.target.value); setPage(1); }} /></label>{" "}
    <PeriodFilter period={period} onChange={value => { setPeriod(value); setPage(1); }} onClear={() => { setPeriod(null); setPage(1); }} /></div>
    {!validDates && <p role="alert">The start date must be before the end date.</p>}
    {validDates && list.isFetching && <p>Loading requests…</p>}{validDates && list.isError && <p role="alert">{errorText(list.error)} <button type="button" onClick={() => void list.refetch()}>Retry</button></p>}
    {validDates && list.currentData && <><div className="td-table-card payout-table"><div className="td-table-scroll"><table className="td-table"><thead><tr><th>Restaurant</th><th>Requested</th><th>Gross</th><th>Deductions</th><th>Net</th><th>Status</th><th /></tr></thead><tbody>{list.currentData.payouts.map(row => <tr key={row.id}><td><div className="td-contact"><strong>{row.restaurant_name}</strong><small>{row.restaurant_id}</small></div></td><td>{row.requested_at ? new Date(row.requested_at).toLocaleString() : "—"}</td><td>{money(row.gross_amount)}</td><td>{money(row.deduction_amount)}</td><td>{money(row.net_amount)}</td><td><span className={`payout-status payout-status--${row.status.toLowerCase()}`}>{row.status.toLowerCase()}</span></td><td><button className="payout-link" type="button" onClick={() => { setSelected(row.id); setAction(null); setMessage(""); setReason(""); }}>View</button></td></tr>)}</tbody></table></div>
    {!list.currentData.payouts.length && <p>No emergency payout requests found.</p>}
    {list.currentData.pagination.total_records > 0 && <PageFooter page={list.currentData.pagination.current_page} totalPages={list.currentData.pagination.total_pages} total={list.currentData.pagination.total_records} pageSize={list.currentData.pagination.page_size} shown={list.currentData.payouts.length} noun="requests" onChange={setPage} />}</div></>}
    {selected && <section className="payout-details"><h3>Request details</h3><button type="button" onClick={() => { setSelected(null); setAction(null); }}>Close</button>{detail.isFetching && <p>Loading details…</p>}{detail.isError && <p role="alert">{errorText(detail.error)} <button type="button" onClick={() => void detail.refetch()}>Retry</button></p>}
    {detail.currentData && <><p>{detail.currentData.restaurant_name} · {detail.currentData.restaurant_id} · {detail.currentData.status}</p><p>Gross: {money(detail.currentData.gross_amount)} · Deductions: {money(detail.currentData.deduction_amount)} · Net: {money(detail.currentData.net_amount)} · Wallet: {money(detail.currentData.wallet_balance)}</p>{detail.currentData.breakdown && <p>COD fee deductions: {String(detail.currentData.breakdown.cod_fee_deductions ?? "—")}</p>}
    {canUpdate && detail.currentData.status === "PENDING" && <><button className="td-btn payout-primary" type="button" disabled={reviewState.isLoading} onClick={() => { reviewState.reset(); setAction("APPROVE"); }}>Approve</button>{" "}<button className="td-btn payout-reject" type="button" disabled={reviewState.isLoading} onClick={() => { reviewState.reset(); setAction("REJECT"); }}>Reject</button></>}
    {action && detail.currentData.status === "PENDING" && <ConfirmDialog open tone={action === "REJECT" ? "danger" : "default"} title={`${action === "APPROVE" ? "Approve" : "Reject"} payout?`} message={<><p>Confirm {action.toLowerCase()} for <strong>{detail.currentData.restaurant_name}</strong> ({money(detail.currentData.net_amount)})?</p>{action === "REJECT" && <label className="approval-confirm-reason">Rejection reason<textarea rows={3} value={reason} onChange={e => { setReason(e.target.value); setReasonError(""); }} /></label>}{reasonError && <p role="alert">{reasonError}</p>}{reviewState.isError && <p role="alert">{errorText(reviewState.error)}</p>}</>} confirmLabel={action === "APPROVE" ? "Approve" : "Reject"} busy={reviewState.isLoading} busyLabel="Saving…" onCancel={() => { setAction(null); setReasonError(""); }} onConfirm={() => { if (action === "REJECT" && !reason.trim()) { setReasonError("Enter a rejection reason."); return; } void submit(); }} />}</>}
    {message && <p role="status">{message}</p>}{reviewState.isError && <p role="alert">{errorText(reviewState.error)}</p>}</section>}
  </section></section>;
}

