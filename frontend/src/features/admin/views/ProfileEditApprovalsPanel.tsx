"use client";

import { InitialsAvatar } from "../components/InitialsAvatar";
import { PageFooter } from "../components/PageFooter";
import { useMemo, useState } from "react";
import { ApprovalDialog } from "../components/ApprovalDialog";
import { SkeletonTable } from "../components/Skeleton";
import { TransientSuccessMessage } from "../components/TransientSuccessMessage";
import { useGetRestaurantsQuery } from "../../restaurants/api/restaurantsApi";
import {
  useGetRegistrationRequestsQuery,
  useGetRestaurantReviewQuery,
} from "../../restaurants/api/registrationRequestsApi";
import {
  useApproveProfileEditMutation,
  useGetProfileEditRequestsQuery,
  useRejectProfileEditMutation,
  type ProfileEditRequest,
  type ProfileEditStatus,
} from "../../restaurants/api/profileEditRequestsApi";
import { displayProfileChanges } from "./profileEditChanges";
import { errorMessage, formatDate, ridersOwnerLabel, str } from "./approvalShared";

const FIELD_LABELS: Record<string, string> = {
  rest_name: "Restaurant name",
  owner_name: "Owner name",
  restaurant_type: "Type",
  riders_owner: "Delivery riders",
  lat: "Latitude",
  lon: "Longitude",
  city: "City",
  state: "State",
  pincode: "Pincode",
  landmark: "Landmark",
  house_no: "House no.",
  gst: "GST number",
  pan_number: "PAN number",
  aadhaar_number: "Aadhaar number",
  pan_card: "PAN document",
  adhaar_card: "Aadhaar document",
  gst_document: "GST document",
};

const DOCUMENT_FIELDS = new Set(["pan_card", "adhaar_card", "gst_document"]);

export const labelFor = (key: string) =>
  FIELD_LABELS[key] ?? key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const isUrl = (value: unknown): value is string => typeof value === "string" && /^https?:\/\//i.test(value);

export function Value({ field, value }: { field: string; value: unknown }) {
  if (isUrl(value)) {
    return (
      <a href={value} target="_blank" rel="noopener noreferrer">
        View
      </a>
    );
  }
  if (DOCUMENT_FIELDS.has(field)) return <>{value ? "Uploaded file" : "-"}</>;
  if (field === "riders_owner") return <>{ridersOwnerLabel(value)}</>;
  return <>{str(value)}</>;
}

const shortId = (request: ProfileEditRequest) => `Restaurant ${request.restaurantId.slice(0, 8)}`;

/** A name stored on the request itself (previous values), if the backend included one. */
function nameFromRequest(request: ProfileEditRequest): string | null {
  for (const key of ["name", "rest_name", "restaurant_name"]) {
    const value = request.previousValues[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

/**
 * The restaurants list can miss a restaurant (it is paged and filtered), so when
 * the name is not already known, load that one restaurant by its id.
 */
function ProfileEditCard({ request, knownName, logoUrl, onOpen, onApprove, onReject }: { request: ProfileEditRequest; knownName: string | null; logoUrl: string | null; onOpen: () => void; onApprove: () => void; onReject: () => void }) {
  const { data } = useGetRestaurantReviewQuery(request.restaurantId, { skip: !!knownName || !request.restaurantId });
  const name = knownName ?? data?.name ?? shortId(request);
  const fields = displayProfileChanges(request.requestedChanges).map(({ field }) => labelFor(field)).join(", ") || "-";
  return <article className="td-approval-card">
    <header><InitialsAvatar name={name} imageUrl={logoUrl} size={36} /><span><button type="button" className="td-approval-name" onClick={onOpen}>{name}</button><small>Profile edit ? Submitted {formatDate(request.createdAt)}</small></span><button type="button" className="td-view-link td-approval-view" onClick={onOpen}>View</button></header>
    <dl><div><dt>Changes</dt><dd>{fields}</dd></div></dl>
    <footer>{request.status === "pending" && <><button type="button" className="td-btn td-btn--small td-btn--reject" onClick={onReject}>Reject</button><button type="button" className="td-btn td-btn--small td-btn--approve" onClick={onApprove}>Approve</button></>}</footer>
  </article>;
}

export function ProfileEditApprovalsPanel({ filter, search, onViewRestaurant }: { filter: ProfileEditStatus; search: string; onViewRestaurant: (request: ProfileEditRequest) => void }) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ProfileEditRequest | null>(null);
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [success, setSuccess] = useState<{ message: string; id: number } | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: requests = [],
    isLoading,
    isError,
    error,
  } = useGetProfileEditRequestsQuery(filter);
  const { data: restaurants = [] } = useGetRestaurantsQuery();
  // Registration requests carry each restaurant's name with its id, and cover restaurants
  // the restaurants list may leave out.
  const registrations = [
    useGetRegistrationRequestsQuery("pending"),
    useGetRegistrationRequestsQuery("approved"),
    useGetRegistrationRequestsQuery("rejected"),
  ];
  const [approve, { isLoading: approving }] = useApproveProfileEditMutation();
  const [reject, { isLoading: rejectingNow }] = useRejectProfileEditMutation();

  // The request rows carry only a restaurant id, so look the name up.
  const pending = registrations[0].data;
  const approved = registrations[1].data;
  const rejected = registrations[2].data;
  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const list of [pending, approved, rejected]) {
      for (const request of list ?? []) {
        if (request.restaurantId && request.restaurantName !== "Unnamed restaurant") {
          map.set(request.restaurantId, request.restaurantName);
        }
      }
    }
    for (const restaurant of restaurants) map.set(restaurant.id, restaurant.name);
    return map;
  }, [pending, approved, rejected, restaurants]);
  const logos = useMemo(() => {
    const map = new Map<string, string>();
    for (const list of [pending, approved, rejected]) for (const request of list ?? []) if (request.restaurantId && request.logoUrl) map.set(request.restaurantId, request.logoUrl);
    for (const restaurant of restaurants) if (restaurant.logoUrl) map.set(restaurant.id, restaurant.logoUrl);
    return map;
  }, [pending, approved, rejected, restaurants]);
  const knownNameOf = (request: ProfileEditRequest) =>
    names.get(request.restaurantId) ?? nameFromRequest(request);

  // The open request also needs its name in titles and messages.
  const { data: selectedRestaurant } = useGetRestaurantReviewQuery(selected?.restaurantId ?? "", {
    skip: !selected || !!knownNameOf(selected),
  });
  const nameOf = (request: ProfileEditRequest) =>
    knownNameOf(request) ?? (selected?.id === request.id ? selectedRestaurant?.name : undefined) ?? shortId(request);

  const closeAll = () => {
    setSelected(null);
    setConfirmApprove(false);
    setRejecting(false);
    setReason("");
    setActionError(null);
  };

  const onApprove = async () => {
    if (!selected) return;
    try {
      await approve(selected.id).unwrap();
      setSuccess((previous) => ({ message: "Restaurant profile changes approved successfully.", id: (previous?.id ?? 0) + 1 }));
      closeAll();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  const onReject = async () => {
    if (!selected || !reason.trim()) return;
    try {
      await reject({ id: selected.id, rejection_reason: reason.trim() }).unwrap();
      setSuccess((previous) => ({ message: "Restaurant profile changes rejected successfully.", id: (previous?.id ?? 0) + 1 }));
      closeAll();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  const term = search.trim().toLowerCase();
  const matching = requests.filter((request) => !term || [knownNameOf(request), request.restaurantId, ...Object.values(request.previousValues)].some((value) => typeof value === "string" && value.toLowerCase().includes(term)));
  const totalPages = Math.max(1, Math.ceil(matching.length / 10));
  const currentPage = Math.min(page, totalPages);
  const visible = matching.slice((currentPage - 1) * 10, currentPage * 10);
  const [resetKey, setResetKey] = useState(`${filter}|${search}`);
  if (resetKey !== `${filter}|${search}`) { setResetKey(`${filter}|${search}`); setPage(1); }

  return (
    <div className="approval-panel">
      <TransientSuccessMessage key={success?.id} message={success?.message} />
      {isError && (
        <div className="api-state api-state--error">
          Unable to load profile edit requests. Server said: {errorMessage(error)}
        </div>
      )}

      {isLoading && <SkeletonTable columns={["Restaurant", "Submitted", "Changes", "Status"]} />}

      {!isLoading && !isError && matching.length === 0 && (
        <div className="api-state">{term ? `No profile edit requests match "${search.trim()}".` : `No ${filter} profile edit requests.`}</div>
      )}
      {!isLoading && !isError && matching.length > 0 && <>
        <div className="td-approval-grid">
          {visible.map((request) => <ProfileEditCard key={request.id} request={request} knownName={knownNameOf(request)} logoUrl={logos.get(request.restaurantId) ?? null}
            onOpen={() => onViewRestaurant(request)}
            onApprove={() => { setActionError(null); setSelected(request); setConfirmApprove(true); }}
            onReject={() => { setActionError(null); setSelected(request); setRejecting(true); }} />)}
        </div>
        <PageFooter page={currentPage} totalPages={totalPages} total={matching.length} pageSize={10} shown={visible.length} noun="profile edit requests" onChange={setPage} />
      </>}

      <ApprovalDialog open={confirmApprove || rejecting} action={rejecting ? "reject" : "approve"}
        title={rejecting ? "Reject these changes?" : "Approve these changes?"}
        description={rejecting ? "The restaurant will see your reason for rejection." : "The requested changes will be applied to this restaurant."}
        details={selected ? [["Restaurant", nameOf(selected)]] : []} reason={reason} onReasonChange={setReason}
        error={actionError} busy={approving || rejectingNow} onConfirm={rejecting ? onReject : onApprove}
        onCancel={closeAll} />

    </div>
  );
}
