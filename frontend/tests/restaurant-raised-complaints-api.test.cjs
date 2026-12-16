const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');

let endpoints;
const baseApi = { injectEndpoints({ endpoints: configure }) { endpoints = configure({ query: value => value, mutation: value => value }); return {}; } };
const code = ts.transpileModule(fs.readFileSync('src/features/admin/api/restaurantRaisedComplaintsApi.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
new Function('require', 'exports', code)(name => { if (name === './baseApi') return { baseApi }; throw new Error(name); }, {});

test('restaurant complaint endpoints use the documented paths and payloads', () => {
  const filters = { page: 2, status: 'PENDING', from_date: '2026-12-01', restaurant_id: 'r1' };
  assert.deepEqual(endpoints.getRestaurantRaisedComplaints.query(filters), { url: '/admin/restaurant-complaints', params: filters });
  assert.equal(endpoints.getRestaurantRaisedComplaint.query('RCMP/1'), '/admin/restaurant-complaints/RCMP%2F1');
  assert.deepEqual(endpoints.getRestaurantRaisedMessages.query({ number: 'RCMP/1', page: 2 }), { url: '/admin/restaurant-complaints/RCMP%2F1/messages', params: { page: 2, limit: 10 } });
  assert.deepEqual(endpoints.replyToRestaurantRaisedComplaint.query({ number: 'RCMP/1', message: 'Hello' }), { url: '/admin/restaurant-complaints/RCMP%2F1/messages', method: 'POST', body: { message: 'Hello' } });
  assert.deepEqual(endpoints.assignRestaurantRaisedComplaint.query({ number: 'RCMP/1', employee_id: 'e1' }), { url: '/admin/restaurant-complaints/RCMP%2F1/assign', method: 'PATCH', body: { employee_id: 'e1' } });
  assert.deepEqual(endpoints.resolveRestaurantRaisedComplaint.query('RCMP/1'), { url: '/admin/restaurant-complaints/RCMP%2F1/status', method: 'PATCH', body: { status: 'RESOLVED' } });
  assert.deepEqual(endpoints.resolveRestaurantRaisedComplaint.invalidatesTags(undefined, { status: 409 }, 'RCMP/1'), []);
});
