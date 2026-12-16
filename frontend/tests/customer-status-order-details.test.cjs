const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function endpointsFor(file, dependency) {
  let endpoints;
  const baseApi = { injectEndpoints({ endpoints: configure }) { endpoints = configure({ query: c => c, infiniteQuery: c => c, mutation: c => c }); return {}; } };
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/features', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText;
  const exports = {};
  new Function('require', 'exports', code)(name => { if (name === dependency) return { baseApi }; throw new Error(name); }, exports);
  return { ...endpoints, exports };
}
const users = endpointsFor('admin/api/usersApi.ts', './baseApi');
const orders = endpointsFor('orders/api/ordersApi.ts', '../../admin/api/baseApi');
test('customer activity requests the public customer ID, filters and page and preserves summary and feed', () => {
  const query = users.getCustomerActivity.query({ customerId: 'CUS-A7K2PQ', period: '1m', type: 'complaint', page: 2 });
  assert.deepEqual(query, { url: '/customer-users/CUS-A7K2PQ/activity', params: { period: '1m', type: 'complaint', page: 2 } });
  assert.equal(users.getCustomerActivity.query({ customerId: 'CUS/A', period: '7d', type: 'all', page: 1 }).url, '/customer-users/CUS%2FA/activity');
  const data = { summary: { order_count: 2, total_spent: null, complaint_count: 1, latest_order_at: null }, activity: [{ type: 'complaint', event: 'COMPLAINT_CREATED', reference: 'CMP-000001' }], pagination: { page: 2, total_pages: 3 } };
  assert.deepEqual(users.getCustomerActivity.transformResponse({ success: true, data }), data);
});
test('customer status uses the public customer ID and includes the block reason', () => {
  assert.deepEqual(users.updateUserStatus.query({ id: 'CUS-A7K2PQ', status: 'inactive', reason: 'Account review' }), { url: '/customer-users/CUS-A7K2PQ/status', method: 'PATCH', body: { status: 'INACTIVE', reason: 'Account review' } });
  assert.deepEqual(users.updateUserStatus.query({ id: 'CUS-A7K2PQ', status: 'active', reason: 'Review completed' }).body, { status: 'ACTIVE', reason: 'Review completed' });
});
test('customer details load the saved status reason', () => {
  const customer = { id: '9b0d2c7a-4e6f-4103-b5c9-d1a2e4f60718', status: 'INACTIVE', reason: 'Account review' };
  assert.equal(users.getUser.query(customer.id), `/customer-users/${customer.id}`);
  assert.equal(users.getUser.transformResponse({ data: customer }).reason, 'Account review');
});
test('order details use the order number when the list omits an internal ID', () => {
  const page = orders.getOrdersPage.transformResponse({ data: { orders: [{ order_number: 'ORD-52QW-973797', status: 'PLACED', rating: null }], pagination: { total: 1, totalPages: 1 } } }, undefined, { limit: 10 });
  const id = orders.exports.orderDetailsId(page.rows[0]);
  assert.equal(id, 'ORD-52QW-973797');
  assert.equal(orders.getOrder.query(id), '/orders/ORD-52QW-973797');
  assert.equal(orders.exports.orderDetailsId({ id: 'order-0', status: 'PLACED' }), '');
});
test('order list preserves rating and order details prefer the order number over the UUID', () => {
  const order = { id: '9b0d2c7a-4e6f-4103-b5c9-d1a2e4f60718', order_number: 'ORD-SPIC-000123', status: 'DELIVERED', rating: 4 };
  const page = orders.getOrdersPage.transformResponse({ data: { orders: [order], pagination: { total: 1, totalPages: 1 } } }, undefined, { limit: 10 });
  assert.equal(page.rows[0].rating, 4);
  assert.equal(orders.exports.orderDetailsId(page.rows[0]), order.order_number);
  assert.equal(orders.getOrder.query(orders.exports.orderDetailsId(page.rows[0])), `/orders/${order.order_number}`);
  assert.deepEqual(orders.getOrder.transformResponse({ data: { ...order, review: 'Good meal' } }), { ...order, review: 'Good meal' });
});
test('rider ID prefixes identify the delivery provider', () => {
  assert.equal(orders.exports.riderType('RID-FC2BC0'), 'Restaurant rider');
  assert.equal(orders.exports.riderType('DP-123'), 'Train Dabba rider');
  assert.equal(orders.exports.riderType('other'), null);
  assert.equal(orders.exports.riderType(null), null);
});
