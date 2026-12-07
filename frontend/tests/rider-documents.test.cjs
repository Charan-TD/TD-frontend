const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const source = fs.readFileSync(path.join(__dirname, "../src/features/riders/models/riderDocuments.ts"), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exportsObject = {};
new Function("exports", js)(exportsObject);

test("recognizes signed rider document fields and case variations", () => {
  const docs = exportsObject.riderDocuments({ rider_profile_img: "https://example.test/photo", aadhaar_img: "https://example.test/aadhaar", pan_img: "https://example.test/pan", license_img: "https://example.test/licence", Bike_RC_img: "https://example.test/rc", police_clearance_doc: "https://example.test/police" });
  assert.equal(docs.length, 6);
  assert.ok(docs.every((doc) => doc.available));
});

test("does not treat numbers or absent URLs as proof of a document", () => {
  const docs = exportsObject.riderDocuments({ license_number: "XX123", aadhaar_img: null, pan_img: "" });
  assert.ok(docs.every((doc) => !doc.available));
});

test("reads document fields from flat rider details and nested request details", () => {
  const rider = { rider_name: "Rider", aadhaar_img: "https://example.test/aadhaar", bike_rc_img: "https://example.test/rc" };
  for (const response of [rider, { request: { id: "request-id" }, rider }]) {
    const docs = exportsObject.riderDocuments(exportsObject.riderRecord(response));
    assert.equal(docs.find((doc) => doc.label === "Aadhaar").available, true);
    assert.equal(docs.find((doc) => doc.label === "Vehicle RC").available, true);
  }
  assert.deepEqual(exportsObject.riderRecord({ id: "request-id", approval_status: "PENDING" }), {});
});
