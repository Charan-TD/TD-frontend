"use client";

import { useState } from "react";

import { AppShell } from "./components/AppShell";
import { can } from "./models/access";
import { navigationSubsections, type NavigationSectionId } from "./models/navigation";
import type { PortalSection } from "./models/portal";
import { DashboardView } from "./views/DashboardView";
import { EditProfileView } from "./views/EditProfileView";
import { LoginView } from "./views/LoginView";
import { ManagementView } from "./views/ManagementView";
import { ProfileView } from "./views/ProfileView";
import { useAdminPortalViewModel } from "./viewmodels/useAdminPortalViewModel";
import { EmployeesView } from "../employees/views/EmployeesView";
import { EmployeeActivityView } from "../employees/views/EmployeeActivityView";
import { AssignRoleView } from "../employees/views/AssignRoleView";

// The dashboard greeting uses the signed-in employee's own name.
const buildPageCopy = (employeeName: string) => ({
  dashboard: { title: `Hello ${employeeName.trim() || "there"} `, subtitle: "Hereâ€™s a focused operational view of Train Dabba today." },
  management: { title: "Platform Operations", subtitle: "Live oversight of customers, fleet, vendors, and station hubs." },
  employees: { title: "Team & Access Control", subtitle: "Manage staff accounts, department roles, and administrative privileges." },
  "employee-details": { title: "Staff Profile", subtitle: "Review account information, assigned responsibilities, and status." },
  "employee-activity": { title: "Employee Activity", subtitle: "See which employee performed which administrative action." },
  "assign-role": { title: "Role Privileges", subtitle: "Configure reusable roles and assign platform access." },
  profile: { title: "My Profile", subtitle: "Your account credentials, access level, and admin activity." },
});

export function App() {
  const vm = useAdminPortalViewModel();
  const [notificationRestaurantId, setNotificationRestaurantId] = useState<string | null>(null);
  const { isRestoring } = vm;
  const pageCopy = buildPageCopy(vm.admin.name);
  if (isRestoring) return null;
  if (vm.screen === "login") return <LoginView onSignIn={vm.startSession} />;
  if (vm.screen === "edit-profile") return <EditProfileView admin={vm.admin} savedMessage={vm.savedMessage} onBack={() => vm.navigate("profile")} onSave={vm.saveProfile} />;

  // Dashboard cards and list rows open the matching section.
  const openSection = (section: PortalSection, subsectionId?: string) => {
    if (section === "employees") return vm.navigate("employees");
    const first = navigationSubsections[section as NavigationSectionId]?.[0];
    vm.selectManagementService(first?.managementId ?? section, subsectionId ?? first?.id ?? `${section}-all`);
  };

  const shellProps = {
    screen: vm.screen, admin: vm.admin, noticeOpen: vm.noticeOpen,
    selectedManagementId: vm.selectedManagementId, selectedSubsection: vm.selectedSubsection, managementOpen: vm.managementOpen,
    onNavigate: (screen: Parameters<typeof vm.navigate>[0]) => { setNotificationRestaurantId(null); vm.navigate(screen); },
    onSelectManagement: (service: string, subsection?: string) => { setNotificationRestaurantId(null); vm.selectManagementService(service, subsection); },
    onOpenRestaurantNotification: (id: string) => { setNotificationRestaurantId(id); vm.selectManagementService("restaurants", "restaurants-all"); },
    onToggleManagement: () => vm.setManagementOpen(!vm.managementOpen), onToggleNotice: () => vm.setNoticeOpen(!vm.noticeOpen),
    onQuickAddEmployee: () => vm.triggerQuickAction("add-employee"),
  };

  if (vm.screen === "employees") return <AppShell title={pageCopy.employees.title} subtitle={pageCopy.employees.subtitle} {...shellProps}>{<EmployeesView permissions={vm.admin.permissions} onOpenDetails={vm.selectEmployee} autoOpenCreate={vm.pendingAction === "add-employee"} onAutoOpenHandled={vm.clearPendingAction} />}</AppShell>;
  // An employee opens as a panel over the staff list.
  if (vm.screen === "employee-details" && vm.selectedEmployeeId) return <AppShell title={pageCopy.employees.title} subtitle={pageCopy.employees.subtitle} {...shellProps}>{<EmployeesView permissions={vm.admin.permissions} onOpenDetails={vm.selectEmployee} detailsId={vm.selectedEmployeeId} onCloseDetails={() => vm.navigate("employees")} onAssignRole={() => vm.navigate("assign-role")} />}</AppShell>;
  if (vm.screen === "employee-activity") return <AppShell title={pageCopy["employee-activity"].title} subtitle={pageCopy["employee-activity"].subtitle} {...shellProps}>{<EmployeeActivityView onManageAccess={vm.selectEmployee} />}</AppShell>;
  if (vm.screen === "assign-role") return <AppShell title={pageCopy["assign-role"].title} subtitle={pageCopy["assign-role"].subtitle} {...shellProps}>{<AssignRoleView permissions={vm.admin.permissions} onBack={() => vm.navigate("employees")} />}</AppShell>;

  const copy = pageCopy[vm.screen];
  return <AppShell title={copy.title} subtitle={copy.subtitle} {...shellProps}>
    {vm.screen === "dashboard" && <DashboardView access={vm.admin.access} onOpenSection={openSection} adminName={vm.admin.name} />}
    {vm.screen === "management" && <ManagementView notificationRestaurantId={notificationRestaurantId} onCloseNotificationRestaurant={() => setNotificationRestaurantId(null)} canUpdateRiders={can(vm.admin.permissions, "riders", "update")} canUpdatePayments={can(vm.admin.permissions, "payments", "update")} canAssignGroupOrders={can(vm.admin.permissions, "orders", "update")} onSelectSubsection={(subsection) => vm.selectManagementService(subsection.split("-")[0], subsection)} selectedSubsection={vm.selectedSubsection} canUpdateUsers={can(vm.admin.permissions, "users", "update")} canReadComplaints={can(vm.admin.permissions, "restaurants", "read")} canReplyComplaints={can(vm.admin.permissions, "restaurants", "update")} canModerateReplies={can(vm.admin.permissions, "restaurants", "update")} canAddRestaurantCategory={can(vm.admin.permissions, "restaurants", "insert")} canBlockRestaurants={can(vm.admin.permissions, "restaurants", "update") || can(vm.admin.permissions, "restaurants", "delete")} canUnblockRestaurants={can(vm.admin.permissions, "restaurants", "update")} stationAccess={{ insert: can(vm.admin.permissions, "stations", "insert"), update: can(vm.admin.permissions, "stations", "update") }} />}
    {vm.screen === "profile" && <ProfileView admin={vm.admin} onEdit={() => vm.navigate("edit-profile")} />}
  </AppShell>;
}
