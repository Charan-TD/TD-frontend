const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');

let endpoints;
const baseApi = { injectEndpoints({ endpoints: configure }) { endpoints = configure({ query: value => value }); return {}; } };
const source = fs.readFileSync('src/features/employees/api/employeeEventLogsApi.ts', 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
new Function('require', 'exports', code)(name => { if (name === '../../admin/api/baseApi') return { baseApi }; throw new Error(name); }, {});

test('employee log request uses the exact business ID and pagination', () => {
  assert.deepEqual(endpoints.getEmployeeEventLogs.query({ empId: 'EMP-1011', page: 2, limit: 20 }), { url: '/employees/EMP-1011/event-logs', params: { page: 2, limit: 20 } });
  assert.equal(endpoints.getEmployeeEventLogs.query({ empId: 'EMP/A', page: 1, limit: 20 }).url, '/employees/EMP%2FA/event-logs');
});

test('employee log response preserves unknown messages, empty lists and pagination', () => {
  const data = { emp_id: 'EMP-1011', logs: [{ id: 'log-1', event_log: { event: 'UNKNOWN_EVENT' }, message: null, created_at: '2026-12-11T07:00:00Z' }], pagination: { page: 2, limit: 20, total: 21, total_pages: 2 } };
  assert.deepEqual(endpoints.getEmployeeEventLogs.transformResponse({ success: true, data }), data);
  const empty = { ...data, logs: [], pagination: { page: 1, limit: 20, total: 0, total_pages: 0 } };
  assert.deepEqual(endpoints.getEmployeeEventLogs.transformResponse({ success: true, data: empty }), empty);
});
