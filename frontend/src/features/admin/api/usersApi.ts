import { baseApi } from "./baseApi";
import type { CustomerUser } from "../models/customerUser";
import type { Pagination } from "./apiTypes";

const USERS_PATH = "/customer-users";

export type ActivityPeriod = "7d" | "15d" | "1m" | "1y";
export type ActivityType = "all" | "order" | "complaint";
export type CustomerActivity = {
  customer: { customer_id: string; full_name: string | null; phone: string | null; email: string | null; status: string; created_at: string };
  period: ActivityPeriod; start_at: string; end_at: string;
  summary: { order_count: number; total_spent: string | null; complaint_count: number; latest_order_at: string | null };
  activity: { type: "order" | "complaint"; event: string; reference: string; occurred_at: string; current_status: string }[];
  pagination: { page: number; limit: number; total: number; total_pages: number };
};

type CustomerUserList = {
  customers: CustomerUser[];
  pagination: Pagination;
};

export type GetUsersResponse = {
  users: CustomerUser[];
  pagination: Pagination;
  hasMore: boolean;
};

const normalizeUsers = (response: { success: boolean; data: CustomerUserList }): GetUsersResponse => {
  const data = response.data;
  const pagination = data?.pagination ?? { page: 1, limit: 10, total: 0, totalPages: 1 };
  const users = (data?.customers ?? []).map((user) => {
    const customerId = String(user.customer_id ?? user.id ?? "");
    return { ...user, id: String(user.id ?? customerId), customer_id: customerId };
  });
  return { users, pagination, hasMore: pagination.page < pagination.totalPages };
};

export const usersApi = baseApi.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getCustomerActivity: builder.query<CustomerActivity, { customerId: string; period: ActivityPeriod; type: ActivityType; page: number }>({
      query: ({ customerId, ...params }) => ({ url: `${USERS_PATH}/${encodeURIComponent(customerId)}/activity`, params }),
      transformResponse: (response: { data: CustomerActivity }) => response.data,
      providesTags: (_result, _error, { customerId }) => [{ type: "User", id: customerId }],
    }),
    getUser: builder.query<CustomerUser, string>({
      query: (id) => `${USERS_PATH}/${encodeURIComponent(id)}`,
      transformResponse: (response: { data: CustomerUser }) => response.data,
      providesTags: (_result, _error, id) => [{ type: "User", id }, { type: "User", id: "LIST" }],
    }),
    getUsers: builder.query<
      GetUsersResponse,
      { search?: string; page?: number; limit?: number; status?: "all" | "blocked" | "active" }
    >({
      query: ({ page = 1, limit = 10, status = "all", search = "" }) => ({
        url: USERS_PATH,
        method: "GET",
        params: {
          page,
          limit,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(status !== "all" ? { status: status === "active" ? "ACTIVE" : "INACTIVE" } : {}),
        },
      }),
      transformResponse: normalizeUsers,
      providesTags: (result) =>
        result
          ? [
              ...result.users.map((user) => ({ type: "User" as const, id: user.id })),
              { type: "User" as const, id: "LIST" },
            ]
          : [{ type: "User" as const, id: "LIST" }],
    }),

    getActivityUsers: builder.infiniteQuery<GetUsersResponse, string, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (lastPage) => lastPage.hasMore && lastPage.users.length ? lastPage.pagination.page + 1 : undefined,
      },
      query: ({ queryArg, pageParam }) => ({
        url: USERS_PATH,
        params: { page: pageParam, limit: 15, ...(queryArg.trim() ? { search: queryArg.trim() } : {}) },
      }),
      transformResponse: normalizeUsers,
      providesTags: [{ type: "User", id: "LIST" }],
    }),

    updateUserStatus: builder.mutation<CustomerUser | undefined, { id: string; status: string; reason: string }>({
      query: ({ id, status, reason }) => ({
        url: `${USERS_PATH}/${encodeURIComponent(id)}/status`,
        method: "PATCH",
        body: { status: status.toUpperCase(), reason },
      }),
      transformResponse: (response: { data?: CustomerUser } & Partial<CustomerUser>) => response.data ?? (response.status ? response as CustomerUser : undefined),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "User", id },
        { type: "User", id: "LIST" },
      ],
    }),
  }),
});

export const { useGetUserQuery, useGetUsersQuery, useGetActivityUsersInfiniteQuery, useGetCustomerActivityQuery, useUpdateUserStatusMutation } = usersApi;
