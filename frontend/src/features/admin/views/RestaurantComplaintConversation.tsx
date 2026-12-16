"use client";

import { useState } from "react";
import { useEscalateComplaintMutation, useGetRestaurantComplaintMessagesQuery, useSendRestaurantComplaintMessageMutation, type ComplaintStatus } from "../api/complaintsApi";
import { errorMessage, formatDate } from "./approvalShared";

export function RestaurantComplaintConversation({ number, status, canReply }: { number: string; status: ComplaintStatus; canReply: boolean }) {
  const [message, setMessage] = useState("");
  const conversation = useGetRestaurantComplaintMessagesQuery(number);
  const [escalate, escalation] = useEscalateComplaintMutation();
  const [send, sending] = useSendRestaurantComplaintMessageMutation();
  const notFound = conversation.isError && "status" in conversation.error && conversation.error.status === 404;
  const escalated = Boolean(conversation.currentData?.escalated_at || conversation.currentData?.escalated_to);
  const busy = escalation.isLoading || sending.isLoading;
  const unavailable = conversation.isError && !notFound && !escalated;
  const resolved = status === "RESOLVED" || conversation.currentData?.status === "RESOLVED";

  const submit = async () => {
    const text = message.trim();
    if (!canReply || resolved || busy || unavailable || conversation.isFetching || text.length > 5000 || (escalated && !text)) return;
    try {
      if (!escalated) await escalate({ number, ...(text && { message: text }) }).unwrap();
      else await send({ number, message: text }).unwrap();
      setMessage("");
    } catch { /* Display the server error below. */ }
  };

  return <section className="td-complaint-section" aria-labelledby="restaurant-conversation-heading">
    <div className="td-complaint-section-heading"><div><h4 id="restaurant-conversation-heading">Restaurant conversation</h4><p>Escalation and follow-up with the restaurant</p></div>{escalated && <span className="td-complaint-status td-complaint-status--escalated">Escalated</span>}</div>
    {conversation.isFetching && !conversation.currentData && <p className="td-muted">Loading restaurant conversation…</p>}
    {conversation.isError && !notFound && <div className="api-state api-state--error" role="alert">Unable to load restaurant conversation. {errorMessage(conversation.error)} <button type="button" onClick={() => void conversation.refetch()}>Retry</button></div>}
    {notFound && <p className="td-complaint-empty">This complaint has not been escalated to its restaurant.</p>}
    {!conversation.isFetching && !conversation.isError && conversation.currentData && !escalated && <p className="td-complaint-empty">This complaint has not been escalated to its restaurant.</p>}
    {conversation.currentData && !conversation.isError && escalated && <>
      <p className="td-complaint-note">{conversation.currentData.restaurant_name} · Escalated {formatDate(conversation.currentData.escalated_at)}</p>
      <div className="td-complaint-messages">
      {(conversation.currentData.messages ?? []).map((entry) => <div className="td-complaint-box" key={entry.id}><small>{entry.sender_type === "RESTAURANT" ? "Restaurant" : "Employee"} · {formatDate(entry.created_at)}</small><p>{entry.message}</p></div>)}
      {!conversation.currentData.messages?.length && <p className="td-complaint-empty">No restaurant messages yet.</p>}
      </div>
    </>}
    {resolved ? <p className="td-complaint-note">Resolved complaints cannot receive restaurant messages.</p> : canReply ? <div className="td-complaint-compose">
      <label className="td-complaint-reply"><span>{escalated ? "Message to restaurant" : "Message to restaurant (optional)"}</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={5000} rows={3} placeholder={escalated ? "Write a message to the restaurant…" : "Add context for the restaurant…"} disabled={busy || conversation.isFetching} /></label>
      <div className="td-complaint-actions"><button type="button" className="td-btn td-btn--primary" disabled={busy || unavailable || conversation.isFetching || (escalated && !message.trim())} onClick={() => void submit()}>{busy ? "Sending…" : escalated ? "Send to restaurant" : "Escalate to restaurant"}</button></div>
    </div> : <p className="td-complaint-note">You need restaurant update permission to send messages or escalate.</p>}
    {(escalation.isError || sending.isError) && <div className="api-state api-state--error" role="alert">Unable to {escalated ? "send message" : "escalate complaint"}. {errorMessage(escalation.error || sending.error)}</div>}
  </section>;
}
