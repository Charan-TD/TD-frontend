const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/features/admin/views/profileEditChanges.ts'), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText;
const exportsOfModule = {};
new Function('exports', code)(exportsOfModule);
const { displayProfileChanges } = exportsOfModule;

test('location parts form one change with complete current and requested addresses', () => {
  const restaurant = { house_no: 'old', landmark: 'station', city: 'Vijayawada', state: 'Andhra Pradesh', pincode: '520001', latitude: 16.5, longitude: 80.6 };
  const changes = displayProfileChanges({ lat: 16.6, lon: 80.7, house_no: 'new', city: 'Vijayawada', owner_name: 'New owner' }, { lat: 16.5, lon: 80.6, house_no: 'old', city: 'Vijayawada', owner_name: 'Old owner' }, restaurant);
  assert.equal(changes.length, 2);
  assert.equal(changes[0].field, 'location');
  assert.equal(changes[0].current, 'old, station, Vijayawada, Andhra Pradesh, 520001');
  assert.equal(changes[0].requested, 'new, station, Vijayawada, Andhra Pradesh, 520001');
  assert.match(changes[0].currentMap, /16\.5,80\.6/);
  assert.match(changes[0].requestedMap, /16\.6,80\.7/);
  assert.equal(changes[1].field, 'owner_name');
});

test('partial changes preserve previous address and respect cleared fields', () => {
  const [location] = displayProfileChanges({ landmark: null, latitude: 17 }, { house_no: 'original', latitude: 16 }, { house_no: 'live', landmark: 'old', city: 'City', longitude: 80 });
  assert.equal(location.current, 'original, old, City');
  assert.equal(location.requested, 'original, City');
  assert.match(location.currentMap, /16,80/);
  assert.match(location.requestedMap, /17,80/);
});

test('groups bank details and each type of business document within one request', () => {
  const changes = displayProfileChanges({ bank_name: 'New bank', account_number: '1234', ifsc: 'NEW', pan_number: 'PAN1', pan_card: 'file', fssai_number: '111', fssai: 'file2' }, { bank_name: 'Old bank' });
  assert.deepEqual(changes.map((item) => item.field), ['bank_details', 'pan_document', 'fssai_document']);
  assert.equal(changes[0].current, 'Old bank');
  assert.equal(changes[0].requested, 'New bank');
  assert.deepEqual(changes[0].fields, ['bank_name', 'account_number', 'ifsc']);
  assert.deepEqual(changes[1].fields, ['pan_number', 'pan_card']);
});
