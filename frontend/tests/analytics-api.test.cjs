const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
let endpoints;
const baseApi = { injectEndpoints({ endpoints: configure }) { endpoints = configure({ query: value => value }); return {}; } };
const code = ts.transpileModule(fs.readFileSync('src/features/analytics/analyticsApi.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
new Function('require', 'exports', code)(name => { if (name === '../admin/api/baseApi') return { baseApi }; throw new Error(name); }, {});

test('all 14 analytics endpoints use the documented paths and filters', () => {
  const restaurant = { station_id: 'station-uuid', restaurant_id: 'REST-123', period: '15d' };
  const station = { station_id: 'station-uuid', period: 'today' };
  const sales = { station_id: 'all', start_date: '2026-12-01', end_date: '2026-12-12' };
  const page = { page: 2, limit: 20, sort_by: 'orders', sort_order: 'asc' };
  const cases = [
    ['restaurantSummary', 'restaurant-performance/summary', restaurant], ['topRestaurants', 'restaurant-performance/top-restaurants', restaurant], ['restaurantBreakdown', 'restaurant-performance/restaurants', { ...restaurant, ...page }], ['restaurantStations', 'restaurant-performance/stations'], ['restaurantOptions', 'restaurant-performance/restaurant-options', { station_id: 'station-uuid' }],
    ['salesSummary', 'sales/summary', sales], ['salesTrend', 'sales/trend', sales], ['salesMoney', 'sales/money-breakdown', sales], ['salesDaily', 'sales/daily-breakdown', sales],
    ['stationSummary', 'station-performance/summary', station], ['topStations', 'station-performance/top-stations', station], ['stationBreakdown', 'station-performance/stations', { ...station, ...page }], ['stationOptions', 'station-performance/station-options'], ['stationTimeDistribution', 'station-performance/order-time-distribution', station],
  ];
  assert.equal(Object.keys(endpoints).length, 14);
  for (const [name, path, params] of cases) {
    const expectedUrl = `/admin/analytics/${path}`;
    assert.deepEqual(endpoints[name].query(params), params ? { url: expectedUrl, params } : expectedUrl, name);
  }
});

test('analytics responses preserve nulls, pagination and zero values', () => {
  const sales = { gross_sales: 0, net_sales: null, commission_earned: null, total_orders: 0 };
  assert.deepEqual(endpoints.salesSummary.transformResponse({ success: true, data: sales }), sales);
  const daily = { days: [{ date: '2026-12-12', gross_sales: 0, net_sales: null, refunds: null }] };
  assert.deepEqual(endpoints.salesDaily.transformResponse({ success: true, data: daily }), daily);
  const stations = { stations: [{ station_id: 'uuid', avg_delivery_time_minutes: null }], pagination: { page: 2, limit: 20, total_records: 21, total_pages: 2 } };
  assert.deepEqual(endpoints.stationBreakdown.transformResponse({ success: true, data: stations }), stations);
});
