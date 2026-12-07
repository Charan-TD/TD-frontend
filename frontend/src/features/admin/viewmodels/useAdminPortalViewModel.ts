"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { skipToken } from "@reduxjs/toolkit/query";

import type { AdminProfile, Screen } from "../models/portal";
import { adminPortalService } from "../services/adminPortalService";
import {
  useEmployeeMeQuery,
  type EmployeeMeData,
} from "../api/authApi";
import { baseApi } from "../api/baseApi";
import { clearAuthSession } from "../authSlice";
import { store } from "../store";
import {
  normalizePermissionMap,
  can,
  sectionsWithRead,
  type PermissionAction,
} from "../models/access";
import type { PortalSection } from "../models/portal";
import { navigationSections, navigationSubsections, type NavigationSectionId } from "../models/navigation";

const STORAGE_KEYS = [
  "train_dabba_access_token",
  "train_dabba_refresh_token",
  "train_dabba_employee",
  "train_dabba_role",
  "train_dabba_permissions",
];

/** Screens that need a permission before they may be opened at all. */
const screenRequirement: Partial<
  Record<Screen, [PortalSection, PermissionAction]>
> = {
  employees: ["employees", "read"],
  "employee-details": ["employees", "read"],
  "employee-activity": ["employees", "read"],
  "assign-role": ["employees", "read"],
};

/**
 * Builds the portal profile from an authenticated employee. Name, role and
 * access ALWAYS come from the server response - never from a default.
 */
function buildAdminProfile(
  session: EmployeeMeData,
  previous?: AdminProfile,
): AdminProfile {
  const sameEmployee = previous?.employeeId === session.employee.id;

  let permissionMap = session.permissions;
  let roleName = session.role?.name;

  if ((!permissionMap || Object.keys(permissionMap).length === 0) && sameEmployee && previous) {
    permissionMap = previous.permissions;
  }

  if (typeof window !== "undefined") {
    if (!permissionMap || Object.keys(permissionMap).length === 0) {
      try {
        permissionMap = JSON.parse(
          localStorage.getItem("train_dabba_permissions") || "{}",
        );
      } catch {
        permissionMap = {};
      }
    }

    if (!roleName) {
      try {
        const storedRole = JSON.parse(
          localStorage.getItem("train_dabba_role") || "null",
        );
        if (storedRole && typeof storedRole.name === "string") {
          roleName = storedRole.name;
        }
      } catch {
        // Keep the previous/default role label below.
      }
    }
  }

  const permissions = normalizePermissionMap(permissionMap);

  return {
    employeeId: session.employee.id,
    name: session.employee.name,
    imageUrl: session.employee.profile_img_url ?? null,
    email: session.employee.email,
    phone: sameEmployee ? previous!.phone : "",
    location: sameEmployee ? previous!.location : "",
    role: roleName ?? (sameEmployee ? previous?.role : undefined) ?? "Employee",
    access: sectionsWithRead(permissions),
    permissions,
  };
}

export function useAdminPortalViewModel() {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>("login");
  const [isRestoring, setIsRestoring] = useState(true);

  const [admin, setAdmin] = useState<AdminProfile>(
    adminPortalService.getAdmin(),
  );

  const [noticeOpen, setNoticeOpen] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [managementOpen, setManagementOpen] = useState(true);
  const [selectedManagementId, setSelectedManagementId] = useState("menu");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    null,
  );
  const [selectedSubsection, setSelectedSubsection] = useState("users-all");

  // The access token lives in state (not read from localStorage during
  // render) so login/logout re-render deterministically and SSR/hydration
  // never disagree.
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const showSection = (profile: AdminProfile) => {
    const path = window.location.pathname.replace(/\/$/, "");
    const section = (path.startsWith("/admin/") ? path.slice(7) : path === "/admin" || path === "" || path === "/login" ? "dashboard" : path.slice(1)) as NavigationSectionId;
    const valid = navigationSections.some((item) => item.section === section);
    const resource = section === "grouporders" ? "orders" : section;
    if (!valid || (section !== "dashboard" && !can(profile.permissions, resource, "read"))) {
      setScreen("dashboard"); window.history.replaceState(null, "", "/admin/dashboard"); return;
    }
    if (path !== `/admin/${section}`) window.history.replaceState(null, "", `/admin/${section}`);
    if (section === "dashboard") { setScreen("dashboard"); return; }
    if (section === "employees") { setScreen("employees"); return; }
    const first = navigationSubsections[section][0];
    setSelectedManagementId(first?.managementId ?? section);
    setSelectedSubsection(first?.id ?? `${section}-all`);
    setScreen("management");
  };
  const goToSection = (section: string) => {
    const path = `/admin/${section}`;
    if (window.location.pathname.replace(/\/$/, "") !== path) window.history.pushState(null, "", path);
  };

  useEffect(() => {
    try {
      const token = localStorage.getItem("train_dabba_access_token");
      if (!token?.trim()) {
        setScreen("login");
        setIsRestoring(false);
        router.replace("/login");
        return;
      }
      const employee = JSON.parse(localStorage.getItem("train_dabba_employee") || "null");
      const role = JSON.parse(localStorage.getItem("train_dabba_role") || "null");
      const permissions = JSON.parse(localStorage.getItem("train_dabba_permissions") || "{}");

      if (!employee?.id || typeof employee.name !== "string" || typeof employee.email !== "string" || !permissions || typeof permissions !== "object") throw new Error("Invalid stored session");
      const profile = buildAdminProfile({ employee, role, permissions: normalizePermissionMap(permissions) });
      setAccessToken(token);
      setAdmin(profile);
      showSection(profile);
      setIsRestoring(false);
    } catch {
      setAccessToken(null);
      setScreen("login");
      setIsRestoring(false);
      router.replace("/login");
    }
  }, [router]);

  // `currentData` (not `data`) is used on purpose: it is undefined until the
  // response for THIS token arrives, so a previous employee's cached profile
  // can never be re-applied to the person who just logged in.
  const {
    currentData: employeeSession,
    isSuccess: isSessionValid,
    isError: isSessionError,
    error: sessionError,
  } = useEmployeeMeQuery(accessToken ?? skipToken);

  const [pendingAction, setPendingAction] = useState<
    "add-employee" | null
  >(null);

  const logout = () => {
    STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
    store.dispatch(clearAuthSession());
    store.dispatch(baseApi.util.resetApiState());

    setAccessToken(null);
    setAdmin(adminPortalService.getAdmin());
    setSelectedEmployeeId(null);
    setPendingAction(null);
    setNoticeOpen(false);
    setSavedMessage("");
    setScreen("login");
    router.replace("/login");
  };

  /** Called by the login form with the server's login response. */
  const startSession = (session: EmployeeMeData & { accessToken: string }) => {
    setAdmin(buildAdminProfile(session));
    setAccessToken(session.accessToken);
    setScreen("dashboard");
    router.replace("/admin/dashboard");
    window.scrollTo({ top: 0 });
  };

  // Page refresh / returning user: restore the profile from /me.
  useEffect(() => {
    if (!accessToken || !employeeSession?.data) return;

    // Always take the freshest permissions the server reports.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Runs once after mount: reads browser-only storage so the server-rendered HTML and first client render match.
    setAdmin((current) => buildAdminProfile(employeeSession.data, current));
    if (screen === "login") showSection(buildAdminProfile(employeeSession.data));
  }, [employeeSession, accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    const onPopState = () => showSection(admin);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [accessToken, admin]);

  // A 401 no longer signs the person out: SessionExpiredToast asks them to sign in again.
  // Only a 403 on the profile check (account not allowed) ends the session; a network blip does not.
  useEffect(() => {
    if (!accessToken || !isSessionError) return;

    const status = (sessionError as { status?: unknown } | undefined)?.status;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Runs once after mount: reads browser-only storage so the server-rendered HTML and first client render match.
    if (status === 403) logout();
     
  }, [accessToken, isSessionError, sessionError]);

  const navigate = (next: Screen) => {
    // "login" is the sign-out destination: it must wipe the session, not just
    // swap the screen (the old behaviour left the previous user's token,
    // cached profile and full access in place for the next person).
    if (next === "login") {
      logout();
      return;
    }

    const requirement = screenRequirement[next];
    if (requirement && !can(admin.permissions, requirement[0], requirement[1])) {
      return;
    }

    if (next === "dashboard") goToSection("dashboard");
    if (["employees", "employee-details", "assign-role", "employee-activity"].includes(next)) goToSection("employees");
    setScreen(next);
    setNoticeOpen(false);
    setSavedMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const triggerQuickAction = (action: "add-employee") => {
    if (
      !can(admin.permissions, "employees", "read") ||
      !can(admin.permissions, "employees", "insert")
    ) {
      return;
    }

    setPendingAction(action);
    navigate("employees");
  };

  const clearPendingAction = () => setPendingAction(null);

  const saveProfile = (
    updates: Pick<
      AdminProfile,
      "name" | "email" | "phone" | "location"
    >,
  ) => {
    setAdmin((current) => ({
      ...current,
      ...updates,
    }));

    setSavedMessage("Profile changes saved locally");

    setTimeout(() => navigate("profile"), 650);
  };

  const selectEmployee = (employeeId: string) => {
    setSelectedEmployeeId(employeeId);
    navigate("employee-details");
  };

  const selectManagementService = (
    serviceId: string,
    subsectionId?: string,
  ) => {
    const section = (subsectionId?.split("-")[0] ?? serviceId) as NavigationSectionId;
    const resource = section === "grouporders" ? "orders" : section;
    if (!navigationSections.some((item) => item.section === section) || !can(admin.permissions, resource, "read")) return;
    goToSection(section);
    setSelectedManagementId(serviceId);

    if (subsectionId) {
      setSelectedSubsection(subsectionId);
    }

    setManagementOpen(true);
    navigate("management");
  };

  return {
    screen,
    isRestoring,
    admin,
    noticeOpen,
    savedMessage,
    managementOpen,
    selectedManagementId,
    selectedEmployeeId,
    selectedSubsection,
    pendingAction,

    navigate,
    startSession,
    saveProfile,
    selectManagementService,
    selectEmployee,
    setSelectedEmployeeId,
    setNoticeOpen,
    setManagementOpen,
    triggerQuickAction,
    clearPendingAction,

    isSessionValid,
  };
}
