"use client";

import { useState } from "react";
import { useGetRegistrationRequestsQuery, type RegistrationStatus } from "../../restaurants/api/registrationRequestsApi";
import { useGetProfileEditRequestsQuery, type ProfileEditRequest } from "../../restaurants/api/profileEditRequestsApi";
import { SectionSearch } from "../components/SectionActions";
import { StatusTabs } from "../components/StatusTabs";
import { RegistrationApprovalsPanel } from "./RegistrationApprovalsPanel";
import { ProfileEditApprovalsPanel } from "./ProfileEditApprovalsPanel";
import { RestaurantDetailsView } from "./RestaurantDetailsView";

export function RestaurantApprovalsView() {
  const [filter, setFilter] = useState<RegistrationStatus>("pending");
  const [search, setSearch] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [profileRequest, setProfileRequest] = useState<ProfileEditRequest | null>(null);

  // Same arguments as the panel uses, so these share its cached results.
  const pending = useGetRegistrationRequestsQuery("pending");
  const approved = useGetRegistrationRequestsQuery("approved");
  const rejected = useGetRegistrationRequestsQuery("rejected");
  const pendingEdits = useGetProfileEditRequestsQuery("pending");
  const approvedEdits = useGetProfileEditRequestsQuery("approved");
  const rejectedEdits = useGetProfileEditRequestsQuery("rejected");
  if (profileRequest) return <RestaurantDetailsView restaurantId={profileRequest.restaurantId} restaurantName="Restaurant" onBack={() => setProfileRequest(null)} profileEditRequest={profileRequest} />;

  return (
    <section className="td-page">
      {!reviewOpen && <SectionSearch value={search} onChange={setSearch} placeholder="Search approvals by restaurant, owner or phone" />}

      <div className={reviewOpen ? undefined : "td-table-card"}>
        {!reviewOpen && <div className="td-table-card-head">
          <h3>Approvals</h3>
            <StatusTabs placement="inline" label="Filter approvals by status" value={filter} onChange={(value) => setFilter(value as RegistrationStatus)}
              tabs={[
                { id: "pending", label: "Pending", count: pending.data && pendingEdits.data ? pending.data.length + pendingEdits.data.length : undefined },
                { id: "approved", label: "Approved", count: approved.data && approvedEdits.data ? approved.data.length + approvedEdits.data.length : undefined },
                { id: "rejected", label: "Rejected", count: rejected.data && rejectedEdits.data ? rejected.data.length + rejectedEdits.data.length : undefined },
              ]} />
        </div>}
        <div className={reviewOpen ? undefined : "td-approval-body"}>
          <div hidden={reviewOpen}><h4 className="td-approvals-section-title">Registration applications</h4></div>
          <RegistrationApprovalsPanel filter={filter} search={search} onReviewChange={setReviewOpen} />
          {!reviewOpen && <section className="td-approvals-profile-section" aria-labelledby="profile-edit-heading">
            <h4 id="profile-edit-heading" className="td-approvals-section-title">Profile edit requests</h4>
            <ProfileEditApprovalsPanel filter={filter} search={search} onViewRestaurant={setProfileRequest} />
          </section>}
        </div>
      </div>
    </section>
  );
}
