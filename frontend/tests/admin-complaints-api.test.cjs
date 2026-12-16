const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');

let endpoints;
const baseApi = { injectEndpoints({ endpoints: configure }) { endpoints = configure({ query: (value) => value, mutation: (value) => value }); return {}; } };
const code = ts.transpileModule(fs.readFileSync('src/features/admin/api/complaintsApi.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
new Function('require', 'exports', code)((name) => { if (name === './baseApi') return { baseApi }; throw new Error(name); }, {});

test('complaint list and metrics use the supplied filters and server responses', () => {
  const filters = { search: 'ORD-123', status: 'PENDING', start_date: '2026-12-01', end_date: '2026-12-10' };
  assert.deepEqual(endpoints.getAdminComplaints.query({ ...filters, page: 2 }), { url: '/admin/complaints', params: { ...filters, page: 2 } });
  assert.deepEqual(endpoints.getAdminComplaintMetrics.query(filters), { url: '/admin/complaints/metrics', params: filters });
  const metrics = { total_no_of_complaints: 48, pending: 12, replied: 16, resolved: 20 };
  assert.deepEqual(endpoints.getAdminComplaintMetrics.transformResponse({ data: metrics }), metrics);
});

test('complaint detail and reply use the public complaint number and refresh data', () => {
  assert.equal(endpoints.getAdminComplaint.query('CMP-000001'), '/admin/complaints/CMP-000001');
  assert.deepEqual(endpoints.replyToAdminComplaint.query({ number: 'CMP-000001', message: 'We are investigating.' }), { url: '/admin/complaints/CMP-000001/reply', method: 'POST', body: { message: 'We are investigating.' } });
  assert.deepEqual(endpoints.replyToAdminComplaint.invalidatesTags(undefined, undefined, { number: 'CMP-000001' }), [{ type: 'Complaint', id: 'CMP-000001' }, { type: 'Complaint', id: 'LIST' }]);
});

test('restaurant escalation and conversation use the documented contracts', () => {
  const number = 'CMP-000123';
  assert.equal(endpoints.getRestaurantComplaintMessages.query(number), '/admin/complaints/CMP-000123/restaurant/messages');
  const conversation = { complaint_number: number, messages: [{ sender_type: 'RESTAURANT', message: 'We will investigate.' }] };
  assert.deepEqual(endpoints.getRestaurantComplaintMessages.transformResponse({ success: true, data: conversation }), conversation);
  assert.deepEqual(endpoints.escalateComplaint.query({ number }), { url: '/admin/complaints/CMP-000123/escalate', method: 'POST', body: {} });
  assert.deepEqual(endpoints.escalateComplaint.query({ number, message: 'Please investigate.' }).body, { message: 'Please investigate.' });
  assert.deepEqual(endpoints.sendRestaurantComplaintMessage.query({ number, message: 'Any update?' }), { url: '/admin/complaints/CMP-000123/restaurant/messages', method: 'POST', body: { message: 'Any update?' } });
  assert.deepEqual(endpoints.sendRestaurantComplaintMessage.invalidatesTags(undefined, undefined, { number }), [{ type: 'Complaint', id: 'RESTAURANT-CMP-000123' }]);
  assert.deepEqual(endpoints.escalateComplaint.invalidatesTags(undefined, { status: 409 }, { number }), []);
  assert.match(endpoints.getRestaurantComplaintMessages.query('CMP/123'), /CMP%2F123/);
});
