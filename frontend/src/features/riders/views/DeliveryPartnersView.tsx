"use client";

import { PartnerApprovalsView } from "./PartnerApprovalsView";
import { PartnersListView } from "./PartnersListView";

export function DeliveryPartnersView({ subsection, onSelectSubsection, canUpdateRiders }: { subsection: string; onSelectSubsection: (subsection: string) => void; canUpdateRiders: boolean }) {
  if (subsection === "riders-approvals") return <PartnerApprovalsView canUpdateRiders={canUpdateRiders} />;
  const handlers = subsection === "riders-handlers";
  return <PartnersListView key={handlers ? "handler" : "rider"} kind={handlers ? "handler" : "rider"} onReview={() => onSelectSubsection("riders-approvals")} />;
}
