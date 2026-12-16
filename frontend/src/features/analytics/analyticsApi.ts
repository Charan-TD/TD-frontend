import { baseApi } from "../admin/api/baseApi";

export type RestaurantPeriod = "7d" | "15d" | "30d" | "quarter" | "half_year" | "1y";
export type StationPeriod = "today" | "yesterday" | "7d" | "15d" | "30d" | "this_month" | "last_month" | "quarter" | "half_year" | "1y";
type Filters = { station_id: string; restaurant_id: string; period: RestaurantPeriod };
type StationFilters = { station_id: string; period: StationPeriod };
type SalesFilters = { station_id: string; start_date: string; end_date: string };
type PageArgs = { page: number; limit: number; sort_by: string; sort_order: "asc" | "desc" };
export type Pagination = { page: number; limit: number; total_records: number; total_pages: number };
type Option = { station_id: string; station_name: string };
type RestaurantOption = { restaurant_id: string; restaurant_name: string };
type Nullable = number | null;
type Breakdown = { amount: Nullable; percentage: Nullable };
type ReportDates = { start_date: string; end_date: string };
export type RestaurantSummary = { orders: number; gross_sales: number; average_sales_per_day: number; restaurants_with_orders: number; total_restaurants: number };
export type RestaurantRow = RestaurantOption & { restaurant_logo: string | null; orders: number; gross_sales: number; cancelled: number; rating: Nullable };
export type SalesSummary = { total_orders: number; gross_sales: number; net_sales: Nullable; commission_earned: Nullable; avg_order_value: number; gross_sales_growth_percentage: Nullable; commission_percentage_of_gross_sales: Nullable; avg_order_value_change: Nullable; comparison_date_range: ReportDates };
export type SalesDay = { date: string; orders: number; gross_sales: number; discounts: Nullable; refunds: Nullable; traindhaba_commission: Nullable; net_sales: Nullable };
export type StationSummary = { total_orders: number; orders_growth_percentage: Nullable; gross_revenue: number; revenue_growth_percentage: Nullable; active_restaurants: number; total_stations: number; avg_delivery_time_minutes: Nullable; date_range: ReportDates; comparison_date_range: ReportDates };
export type StationRow = Option & { station_code: string; orders: number; gross_revenue: number; restaurants: number; avg_delivery_time_minutes: Nullable; cancelled: number };
export type TimeBlock = { start_time: string; end_time: string; label: string; total_orders: number; delivered_orders: number; cancelled_undelivered_orders: number; other_orders: number };
const unwrap = <T>(response: { data: T }) => response.data;

export const analyticsApi = baseApi.injectEndpoints({ endpoints: (builder) => ({
  restaurantSummary: builder.query<RestaurantSummary, Filters>({ query: params => ({ url: "/admin/analytics/restaurant-performance/summary", params }), transformResponse: unwrap<RestaurantSummary> }),
  topRestaurants: builder.query<{ restaurants: (RestaurantOption & { gross_sales: number })[] }, Filters>({ query: params => ({ url: "/admin/analytics/restaurant-performance/top-restaurants", params }), transformResponse: unwrap<{ restaurants: (RestaurantOption & { gross_sales: number })[] }> }),
  restaurantBreakdown: builder.query<{ restaurants: RestaurantRow[]; pagination: Pagination }, Filters & PageArgs>({ query: params => ({ url: "/admin/analytics/restaurant-performance/restaurants", params }), transformResponse: unwrap<{ restaurants: RestaurantRow[]; pagination: Pagination }> }),
  restaurantStations: builder.query<{ stations: Option[] }, void>({ query: () => "/admin/analytics/restaurant-performance/stations", transformResponse: unwrap<{ stations: Option[] }> }),
  restaurantOptions: builder.query<{ restaurants: RestaurantOption[] }, { station_id: string }>({ query: params => ({ url: "/admin/analytics/restaurant-performance/restaurant-options", params }), transformResponse: unwrap<{ restaurants: RestaurantOption[] }> }),
  salesSummary: builder.query<SalesSummary, SalesFilters>({ query: params => ({ url: "/admin/analytics/sales/summary", params }), transformResponse: unwrap<SalesSummary> }),
  salesTrend: builder.query<{ trend: { date: string; gross_sales: number; net_sales: Nullable }[] }, SalesFilters>({ query: params => ({ url: "/admin/analytics/sales/trend", params }), transformResponse: unwrap<{ trend: { date: string; gross_sales: number; net_sales: Nullable }[] }> }),
  salesMoney: builder.query<{ gross_sales: number; restaurant_earnings: Breakdown; traindhaba_commission: Breakdown; discounts: Breakdown; refunds: Breakdown }, SalesFilters>({ query: params => ({ url: "/admin/analytics/sales/money-breakdown", params }), transformResponse: unwrap<{ gross_sales: number; restaurant_earnings: Breakdown; traindhaba_commission: Breakdown; discounts: Breakdown; refunds: Breakdown }> }),
  salesDaily: builder.query<{ days: SalesDay[] }, SalesFilters>({ query: params => ({ url: "/admin/analytics/sales/daily-breakdown", params }), transformResponse: unwrap<{ days: SalesDay[] }> }),
  stationSummary: builder.query<StationSummary, StationFilters>({ query: params => ({ url: "/admin/analytics/station-performance/summary", params }), transformResponse: unwrap<StationSummary> }),
  topStations: builder.query<{ stations: (Option & { station_code: string; orders: number })[] }, StationFilters>({ query: params => ({ url: "/admin/analytics/station-performance/top-stations", params }), transformResponse: unwrap<{ stations: (Option & { station_code: string; orders: number })[] }> }),
  stationBreakdown: builder.query<{ stations: StationRow[]; pagination: Pagination }, StationFilters & PageArgs>({ query: params => ({ url: "/admin/analytics/station-performance/stations", params }), transformResponse: unwrap<{ stations: StationRow[]; pagination: Pagination }> }),
  stationOptions: builder.query<{ stations: Option[] }, void>({ query: () => "/admin/analytics/station-performance/station-options", transformResponse: unwrap<{ stations: Option[] }> }),
  stationTimeDistribution: builder.query<{ timezone: string; interval_hours: number; time_blocks: TimeBlock[] }, StationFilters>({ query: params => ({ url: "/admin/analytics/station-performance/order-time-distribution", params }), transformResponse: unwrap<{ timezone: string; interval_hours: number; time_blocks: TimeBlock[] }> }),
}) });
export const { useRestaurantSummaryQuery, useTopRestaurantsQuery, useRestaurantBreakdownQuery, useRestaurantStationsQuery, useRestaurantOptionsQuery, useSalesSummaryQuery, useSalesTrendQuery, useSalesMoneyQuery, useSalesDailyQuery, useStationSummaryQuery, useTopStationsQuery, useStationBreakdownQuery, useStationOptionsQuery, useStationTimeDistributionQuery } = analyticsApi;
