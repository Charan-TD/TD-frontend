import { baseApi } from "./baseApi";

export type ComplaintStatus = "PENDING" | "REPLIED" | "RESOLVED";
export type ComplaintFilters = { search?: string; status?: ComplaintStatus; start_date?: string; end_date?: string };
export type Complaint = { complaint_number: string; customer_name: string | null; description: string; status: ComplaintStatus; created_at: string };
export type ComplaintDetail = Complaint & { id: string; order_number: string | null; category: string | null; resolved_at: string | null; messages: { id: string; sender_type: "CUSTOMER" | "EMPLOYEE" | "RESTAURANT" | "ADMIN"; message: string; created_at: string }[] };
export type RestaurantComplaintMessage = { id: string; sender_type: "EMPLOYEE" | "RESTAURANT"; sender_id: string; receiver_type: "EMPLOYEE" | "RESTAURANT"; receiver_id: string | null; message: string; created_at: string };
export type RestaurantComplaintConversation = { complaint_number: string; order_number: string; category: string; customer_message: string; status: ComplaintStatus; restaurant_name: string; escalated_to: string; escalated_at: string; handled_by: string | null; messages: RestaurantComplaintMessage[] };
export type ComplaintMetrics = { total_no_of_complaints: number; pending: number; replied: number; resolved: number };
type ComplaintPage = { data: Complaint[]; pagination: { page: number; limit: number; total_records: number; total_pages: number; has_next_page: boolean; has_previous_page: boolean } };

export const complaintsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdminComplaints: builder.query<ComplaintPage, ComplaintFilters & { page: number }>({
      query: (params) => ({ url: "/admin/complaints", params }),
      providesTags: [{ type: "Complaint", id: "LIST" }],
    }),
    getAdminComplaintMetrics: builder.query<ComplaintMetrics, ComplaintFilters>({
      query: (params) => ({ url: "/admin/complaints/metrics", params }),
      transformResponse: (response: { data: ComplaintMetrics }) => response.data,
      providesTags: [{ type: "Complaint", id: "LIST" }],
    }),
    getAdminComplaint: builder.query<ComplaintDetail, string>({
      query: (number) => `/admin/complaints/${encodeURIComponent(number)}`,
      transformResponse: (response: { data: ComplaintDetail }) => response.data,
      providesTags: (_result, _error, number) => [{ type: "Complaint", id: number }],
    }),
    getRestaurantComplaintMessages: builder.query<RestaurantComplaintConversation, string>({
      query: (number) => `/admin/complaints/${encodeURIComponent(number)}/restaurant/messages`,
      transformResponse: (response: { data: RestaurantComplaintConversation }) => response.data,
      providesTags: (_result, _error, number) => [{ type: "Complaint", id: `RESTAURANT-${number}` }],
    }),
    escalateComplaint: builder.mutation<unknown, { number: string; message?: string }>({
      query: ({ number, message }) => ({ url: `/admin/complaints/${encodeURIComponent(number)}/escalate`, method: "POST", body: message ? { message } : {} }),
      invalidatesTags: (_result, error, { number }) => error ? [] : [{ type: "Complaint", id: `RESTAURANT-${number}` }, { type: "Complaint", id: number }, { type: "Complaint", id: "LIST" }],
    }),
    sendRestaurantComplaintMessage: builder.mutation<unknown, { number: string; message: string }>({
      query: ({ number, message }) => ({ url: `/admin/complaints/${encodeURIComponent(number)}/restaurant/messages`, method: "POST", body: { message } }),
      invalidatesTags: (_result, error, { number }) => error ? [] : [{ type: "Complaint", id: `RESTAURANT-${number}` }],
    }),
    replyToAdminComplaint: builder.mutation<unknown, { number: string; message: string }>({
      query: ({ number, message }) => ({ url: `/admin/complaints/${encodeURIComponent(number)}/reply`, method: "POST", body: { message } }),
      invalidatesTags: (_result, _error, { number }) => [{ type: "Complaint", id: number }, { type: "Complaint", id: "LIST" }],
    }),
  }),
});

export const { useGetAdminComplaintsQuery, useGetAdminComplaintMetricsQuery, useGetAdminComplaintQuery, useReplyToAdminComplaintMutation, useGetRestaurantComplaintMessagesQuery, useEscalateComplaintMutation, useSendRestaurantComplaintMessageMutation } = complaintsApi;
