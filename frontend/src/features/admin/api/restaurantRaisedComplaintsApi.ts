import { baseApi } from "./baseApi";
import type { ComplaintStatus } from "./complaintsApi";

export type RestaurantRaisedComplaint = { complaint_number: string; restaurant_id: string; restaurant_name: string; order_id: string | null; subject: string; description: string; status: ComplaintStatus; handled_by: string | null; handled_by_name: string | null; created_at: string; updated_at: string; resolved_at: string | null };
export type RestaurantRaisedMessage = { id: string; complaint_id: string; sender_type: "RESTAURANT" | "EMPLOYEE"; sender_id: string; sender_name: string | null; receiver_type: string; receiver_id: string | null; message: string; created_at: string };
type Pagination = { page: number; limit: number; total_records: number; total_pages: number; has_next_page: boolean; has_previous_page: boolean };
type Page<T> = { data: T[]; pagination: Pagination };
export type RestaurantComplaintFilters = { page: number; limit?: number; search?: string; status?: ComplaintStatus; restaurant_id?: string; handled_by?: string; from_date?: string; to_date?: string };
const path = (number: string) => `/admin/restaurant-complaints/${encodeURIComponent(number)}`;
const tags = (number: string) => [{ type: "Complaint" as const, id: `RAISED-${number}` }, { type: "Complaint" as const, id: "RAISED-LIST" }];

export const restaurantRaisedComplaintsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRestaurantRaisedComplaints: builder.query<Page<RestaurantRaisedComplaint>, RestaurantComplaintFilters>({ query: (params) => ({ url: "/admin/restaurant-complaints", params }), providesTags: [{ type: "Complaint", id: "RAISED-LIST" }] }),
    getRestaurantRaisedComplaint: builder.query<RestaurantRaisedComplaint, string>({ query: path, transformResponse: (response: { data: RestaurantRaisedComplaint }) => response.data, providesTags: (_result, _error, number) => tags(number) }),
    getRestaurantRaisedMessages: builder.query<Page<RestaurantRaisedMessage>, { number: string; page: number }>({ query: ({ number, page }) => ({ url: `${path(number)}/messages`, params: { page, limit: 10 } }), providesTags: (_result, _error, { number }) => tags(number) }),
    replyToRestaurantRaisedComplaint: builder.mutation<unknown, { number: string; message: string }>({ query: ({ number, message }) => ({ url: `${path(number)}/messages`, method: "POST", body: { message } }), invalidatesTags: (_result, error, { number }) => error ? [] : tags(number) }),
    assignRestaurantRaisedComplaint: builder.mutation<unknown, { number: string; employee_id: string }>({ query: ({ number, employee_id }) => ({ url: `${path(number)}/assign`, method: "PATCH", body: { employee_id } }), invalidatesTags: (_result, error, { number }) => error ? [] : tags(number) }),
    resolveRestaurantRaisedComplaint: builder.mutation<unknown, string>({ query: (number) => ({ url: `${path(number)}/status`, method: "PATCH", body: { status: "RESOLVED" } }), invalidatesTags: (_result, error, number) => error ? [] : tags(number) }),
  }),
});
export const { useGetRestaurantRaisedComplaintsQuery, useGetRestaurantRaisedComplaintQuery, useGetRestaurantRaisedMessagesQuery, useReplyToRestaurantRaisedComplaintMutation, useAssignRestaurantRaisedComplaintMutation, useResolveRestaurantRaisedComplaintMutation } = restaurantRaisedComplaintsApi;
