"use client";

import { useEffect, useId } from "react";

type Props = {
  open: boolean;
  action: "approve" | "reject";
  title: string;
  description: string;
  details?: [string, string][];
  reason?: string;
  onReasonChange?: (value: string) => void;
  error?: string | null;
  busy?: boolean;
  confirmLabel?: string;
  busyLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ApprovalDialog({ open, action, title, description, details = [], reason = "", onReasonChange, error, busy = false, confirmLabel, busyLabel, onConfirm, onCancel }: Props) {
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);
  if (!open) return null;
  const rejecting = action === "reject";
  return <div className="modal-backdrop" onClick={() => { if (!busy) onCancel(); }}>
    <div className={`modal-card modal-card--pop approval-confirm${rejecting ? " approval-confirm--reject" : ""}`} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} onClick={(event) => event.stopPropagation()}>
      <div className="approval-confirm-icon" aria-hidden="true">{rejecting ? "×" : "✓"}</div>
      <h3 id={`${id}-title`}>{title}</h3>
      <p id={`${id}-description`}>{description}</p>
      {details.length > 0 && <dl className="approval-confirm-details">{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      {rejecting && <label className="approval-confirm-reason" htmlFor={`${id}-reason`}>Reason for rejection<textarea id={`${id}-reason`} rows={3} value={reason} onChange={(event) => onReasonChange?.(event.target.value)} placeholder="Explain what needs to be corrected" disabled={busy} autoFocus /></label>}
      {error && <div className="api-state api-state--error" role="alert">{error}</div>}
      <div className="approval-confirm-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onCancel}>Cancel</button><button type="button" className="primary-button" disabled={busy || (rejecting && !reason.trim())} onClick={onConfirm}>{busy ? (busyLabel ?? (rejecting ? "Rejecting..." : "Approving...")) : (confirmLabel ?? (rejecting ? "Reject" : "Approve"))}</button></div>
    </div>
  </div>;
}
