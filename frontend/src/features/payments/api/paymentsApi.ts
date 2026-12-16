import { baseApi } from "../../admin/api/baseApi";

type Response<T> = { success: boolean; data: T };
export type PayoutSettings = { regular_payout_days: number; emergency_payout_days: number };
export type CommissionSettings = { traindhaba_commission: string };
export type Payout = { id: string; restaurant_id: string; restaurant_name: string; riders_owner: string; gross_amount: string; deduction_amount: string; net_amount: string; status: "PENDING" | "COMPLETED" | "REJECTED"; requested_at: string; wallet_balance?: string; breakdown?: Record<string, unknown> };
export type PayoutFilters = { page: number; status?: string; restaurant_id?: string; from_date?: string; to_date?: string };
type PayoutList = { payouts: Payout[]; pagination: { current_page: number; page_size: number; total_records: number; total_pages: number } };
export const paymentsApi = baseApi.injectEndpoints({ endpoints: (builder) => ({
  paymentSettings: builder.query<PayoutSettings, void>({ query: () => "/admin/payments/settings", transformResponse: (r: Response<PayoutSettings>) => r.data }),
  updatePaymentSettings: builder.mutation<PayoutSettings, PayoutSettings>({ query: (body) => ({ url: "/admin/payments/settings", method: "PATCH", body }), transformResponse: (r: Response<PayoutSettings>) => r.data }),
  commissionSettings: builder.query<CommissionSettings, void>({ query: () => "/admin/settings/traindhaba_commission", transformResponse: (r: Response<CommissionSettings>) => r.data }),
  updateCommissionSettings: builder.mutation<CommissionSettings, CommissionSettings>({ query: (body) => ({ url: "/admin/settings/traindhaba_commission", method: "PATCH", body }), transformResponse: (r: Response<CommissionSettings>) => r.data }),
  emergencyPayouts: builder.query<PayoutList, PayoutFilters>({ query: (params) => ({ url: "/admin/payments/emergency-payouts", params }), transformResponse: (r: Response<PayoutList>) => r.data }),
  emergencyPayout: builder.query<Payout, string>({ query: (id) => `/admin/payments/emergency-payouts/${encodeURIComponent(id)}`, transformResponse: (r: Response<Payout>) => r.data }),
  reviewEmergencyPayout: builder.mutation<unknown, { id: string; action: "APPROVE" | "REJECT"; rejection_reason?: string }>({ query: ({ id, ...body }) => ({ url: `/admin/payments/emergency-payouts/${encodeURIComponent(id)}`, method: "PATCH", body }) }),
}) });
export const { usePaymentSettingsQuery, useUpdatePaymentSettingsMutation, useCommissionSettingsQuery, useUpdateCommissionSettingsMutation, useEmergencyPayoutsQuery, useEmergencyPayoutQuery, useReviewEmergencyPayoutMutation } = paymentsApi;
