import { baseApi } from "../../admin/api/baseApi";

type RecordData = Record<string, unknown>;
export type RiderRequestStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "ALL";
export type RiderRequestList = { requests: RecordData[]; totalPages: number; total: number | null };

const REQUESTS_PATH = "/admin/rider-requests";

export const riderRequestsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRiderRequests: builder.query<RiderRequestList, { status: RiderRequestStatus; search: string; page: number; limit: number }>({
      query: (params) => ({ url: REQUESTS_PATH, params }),
      transformResponse: (response: { data?: unknown }) => {
        const data = response.data;
        const object = data && typeof data === "object" && !Array.isArray(data) ? data as RecordData : {};
        const requests = Array.isArray(data) ? data : object.requests ?? object.rider_requests ?? object.riderRequests;
        const pagination = (object.pagination ?? {}) as RecordData;
        const rows = Array.isArray(requests) ? requests as RecordData[] : [];
        const rawTotal = pagination.total ?? object.total;
        const total = rawTotal == null ? null : Number(rawTotal);
        const pages = Number(pagination.totalPages ?? pagination.total_pages ?? object.totalPages ?? 1);
        return { requests: rows, totalPages: Number.isFinite(pages) && pages > 0 ? pages : 1, total: total !== null && Number.isFinite(total) && total >= 0 ? total : null };
      },
      providesTags: [{ type: "Rider", id: "REQUESTS" }],
    }),
    getRiderRequest: builder.query<RecordData, string>({
      query: (id) => `${REQUESTS_PATH}/${encodeURIComponent(id)}`,
      transformResponse: (response: { data: RecordData }) => response.data,
      providesTags: (_result, _error, id) => [{ type: "Rider", id: `REQUEST-${id}` }],
    }),
    getRiderApprovalHistory: builder.query<unknown, string>({
      query: (id) => `/admin/riders/${encodeURIComponent(id)}/approval-history`,
      transformResponse: (response: { data: unknown }) => response.data,
    }),
    decideRiderRequest: builder.mutation<unknown, { id: string; decision: "accept" | "reject"; reason?: string }>({
      query: ({ id, decision, reason }) => ({
        url: `${REQUESTS_PATH}/${encodeURIComponent(id)}/${decision}`,
        method: "PATCH",
        ...(decision === "reject" ? { body: { rejection_reason: reason } } : {}),
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Rider", id: "REQUESTS" }, { type: "Rider", id: `REQUEST-${id}` }],
    }),
  }),
});
export const { useGetRiderRequestsQuery, useGetRiderRequestQuery, useGetRiderApprovalHistoryQuery, useDecideRiderRequestMutation } = riderRequestsApi;
