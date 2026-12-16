"use client";

import { useState } from "react";
import { Icon } from "../../admin/components/Icon";
import { InitialsAvatar } from "../../admin/components/InitialsAvatar";
import { SectionSearch } from "../../admin/components/SectionActions";
import { Skeleton } from "../../admin/components/Skeleton";
import { PageFooter } from "../../admin/components/PageFooter";
import { errorMessage } from "../../admin/views/approvalShared";
import { useGetEmployeesQuery } from "../api/adminUsersApi";
import { useGetEmployeeEventLogsQuery } from "../api/employeeEventLogsApi";
import { PORTAL_SECTIONS } from "../models/employee";
import { hasEdit, hasView, isLinkedResource, isPausedSection, sectionDisplayName } from "../models/permissions";

function EmployeeEventLog({ empId }: { empId: string }) {
  const [page, setPage] = useState(1);
  const logs = useGetEmployeeEventLogsQuery({ empId, page, limit: 20 });
  const data = logs.currentData;
  return <article className="td-activity-feed-card">
    <header><h3>Activity log</h3></header>
    <p className="td-activity-context">Recorded events for {empId}, newest first.</p>
    {logs.isFetching && !data && <div className="api-state" role="status">Loading activity log…</div>}
    {logs.isError && <div className="api-state api-state--error" role="alert">Unable to load activity log. {errorMessage(logs.error)} <button type="button" onClick={() => void logs.refetch()}>Retry</button></div>}
    {!logs.isError && data && <>
      <div className="td-activity-feed-scroll" role="region" aria-label="Employee activity log" tabIndex={0}>
        {data.logs.length ? <ul>{data.logs.map((entry) => {
          const date = new Date(entry.created_at);
          return <li className="td-employee-log-row" key={entry.id}><i /><span>{entry.message || entry.event_log?.event || "Unknown event"}{entry.message && entry.event_log?.event && <small className="td-activity-status">{entry.event_log.event}</small>}</span><time dateTime={entry.created_at}>{Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</time></li>;
        })}</ul> : <p className="td-user-empty td-activity-none">No recorded events for this employee.</p>}
      </div>
      {data.pagination.total > 0 && <PageFooter page={data.pagination.page} totalPages={data.pagination.total_pages} total={data.pagination.total} pageSize={data.pagination.limit} shown={data.logs.length} noun="events" onChange={setPage} disabled={logs.isFetching} />}
    </>}
  </article>;
}

export function EmployeeActivityView({ onManageAccess }: { onBack?: () => void; onManageAccess?: (employeeId: string) => void }) {
  const { data, isLoading, isError, error, refetch } = useGetEmployeesQuery({ all: true, includeRoleMetadata: true });
  const employees = data?.employees ?? [];
  const [query, setQuery] = useState("");
  const [pickedId, setPickedId] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const shown = employees.filter((employee) => !needle || `${employee.name} ${employee.empId} ${employee.email}`.toLowerCase().includes(needle));
  const selected = employees.find((employee) => employee.id === pickedId) ?? shown[0];

  const label = (resource: string) => PORTAL_SECTIONS.find((section) => section.id === resource)?.label ?? sectionDisplayName(resource);
  const access = selected
    ? Object.entries(selected.access)
        .filter(([resource, actions]) => !isLinkedResource(resource) && !isPausedSection(resource) && (actions ?? []).length > 0)
        .map(([resource, actions]) => ({ resource, label: label(resource), level: hasEdit(actions) ? "Edit" : hasView(actions) ? "View" : "" }))
    : [];

  return (
    <section className="td-activity-page">
      <SectionSearch value={query} onChange={setQuery} placeholder="Search an employee to track" />

      <aside className="td-card td-roles-list td-people">
        <header><h3>Employees</h3><p>Pick someone to see their activity</p></header>
        {isLoading ? <div style={{ display: "grid", gap: 8 }}><Skeleton height={40} /><Skeleton height={40} /><Skeleton height={40} /></div> : (
          <ul>
            {shown.map((employee) => (
              <li key={employee.id}>
                <button type="button" className={selected?.id === employee.id ? "is-selected" : ""} onClick={() => setPickedId(employee.id)}>
                  <InitialsAvatar name={employee.name} imageUrl={employee.profileImgUrl} size={30} />
                  <span className="td-person-line"><b>{employee.name}</b><small>{employee.status === "Active" ? "Active" : "Off · can’t sign in"}</small></span>
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="td-empty">No employees match.</li>}
          </ul>
        )}
      </aside>

      <div className="td-activity-main">
        {selected ? (
          <>
            <article className="td-card td-profile-card">
              <div className="td-profile-top">
                <InitialsAvatar name={selected.name} imageUrl={selected.profileImgUrl} size={46} />
                <div>
                  <h3>{selected.name}<span className={`td-pill td-pill--${selected.status === "Active" ? "success" : "neutral"}`}>{selected.status}</span></h3>
                  <p>{[selected.role || "No role", selected.empId, selected.email].join(" · ")}</p>
                </div>
                {onManageAccess && <button type="button" className="td-btn" onClick={() => onManageAccess(selected.id)}><Icon name="shield" size={14} />Manage access</button>}
              </div>
              <div className="td-has-access">
                <small>Has access to</small>
                <div className="td-chip-row">
                  {access.length === 0 && <span className="td-muted">No portal access</span>}
                  {access.map((item) => <span key={item.resource} className="td-access-chip">{item.label}{item.level && <em>{item.level}</em>}</span>)}
                </div>
              </div>
            </article>
            {selected.empId ? <EmployeeEventLog key={selected.empId} empId={selected.empId} /> : <div className="api-state">No employee ID is available for this employee.</div>}
          </>
        ) : isError ? <div className="api-state api-state--error" role="alert">Unable to load employees. {errorMessage(error)} <button type="button" onClick={() => void refetch()}>Retry</button></div> : !isLoading && <div className="api-state">No employees found.</div>}
      </div>
    </section>
  );
}
