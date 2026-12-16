import { baseApi } from "../../admin/api/baseApi";

export type EmployeeEventLogs = {
  emp_id: string;
  logs: { id: string; event_log: { event: string }; message: string | null; created_at: string }[];
  pagination: { page: number; limit: number; total: number; total_pages: number };
};

export const employeeEventLogsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getEmployeeEventLogs: builder.query<EmployeeEventLogs, { empId: string; page: number; limit: number }>({
      query: ({ empId, page, limit }) => ({ url: `/employees/${encodeURIComponent(empId)}/event-logs`, params: { page, limit } }),
      transformResponse: (response: { data: EmployeeEventLogs }) => response.data,
    }),
  }),
});

export const { useGetEmployeeEventLogsQuery } = employeeEventLogsApi;
