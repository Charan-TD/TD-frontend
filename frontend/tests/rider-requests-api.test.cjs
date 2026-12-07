const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

let endpoints;
const baseApi = { injectEndpoints({ endpoints: configure }) { endpoints = configure({ query: (config) => config, mutation: (config) => config }); return {}; } };
const source = fs.readFileSync(path.join(__dirname, "../src/features/riders/api/riderRequestsApi.ts"), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
new Function("require", "exports", js)((name) => {
  if (name === "../../admin/api/baseApi") return { baseApi };
  throw new Error(name);
}, {});

test("admin rider requests use the dedicated employee endpoints", () => {
  const params = { status: "PENDING", search: "", page: 1, limit: 20 };
  assert.deepEqual(endpoints.getRiderRequests.query(params), { url: "/admin/rider-requests", params });
  assert.equal(endpoints.getRiderRequest.query("request-id"), "/admin/rider-requests/request-id");
  assert.equal(endpoints.getRiderApprovalHistory.query("rider-uuid"), "/admin/riders/rider-uuid/approval-history");
  assert.deepEqual(endpoints.decideRiderRequest.query({ id: "request-id", decision: "accept" }), { url: "/admin/rider-requests/request-id/accept", method: "PATCH" });
  assert.deepEqual(endpoints.decideRiderRequest.query({ id: "request-id", decision: "reject", reason: "Invalid document" }), { url: "/admin/rider-requests/request-id/reject", method: "PATCH", body: { rejection_reason: "Invalid document" } });
});

test("request list retains the server pagination total", () => {
  const result = endpoints.getRiderRequests.transformResponse({ data: { requests: [{ id: "request-id" }], pagination: { total: 41, totalPages: 3 } } });
  assert.deepEqual(result, { requests: [{ id: "request-id" }], totalPages: 3, total: 41 });
});
