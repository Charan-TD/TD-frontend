const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync('src/features/stations/models/stationRating.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exportsForTest = {};
new Function('exports', code)(exportsForTest);
const { averageStationRating } = exportsForTest;
test('averages only valid ratings from delivered orders', () => {
  assert.equal(averageStationRating([{ status: 'DELIVERED', rating: 4 }, { status: 'delivered', rating: '5' }, { status: 'DELIVERED', rating: null }, { status: 'CANCELLED', rating: 1 }, { status: 'DELIVERED', rating: 0 }, { status: 'DELIVERED', rating: 'bad' }]), 4.5);
  assert.equal(averageStationRating([{ status: 'DELIVERED', rating: null }]), null);
});
