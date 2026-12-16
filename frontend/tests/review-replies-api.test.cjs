const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
let endpoints;
const baseApi = { injectEndpoints({ endpoints: configure }) { endpoints = configure({ query: value => value, mutation: value => value }); return {}; } };
const code = ts.transpileModule(fs.readFileSync('src/features/feedback/api/reviewRepliesApi.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
new Function('require', 'exports', code)(name => { if (name === '../../admin/api/baseApi') return { baseApi }; throw new Error(name); }, {});

test('review queue maps customer review and vendor reply while preserving status', () => {
  const result = endpoints.getReviewReplies.transformResponse({ data: [{ id: 'reply-1', customer_name: 'Sam', restaurant_name: 'Vendor', review: 'Good food', reply_text: 'Thank you', rating: '4', status: 'APPROVED' }], pagination: { total_records: 1, total_pages: 1 } });
  assert.equal(result.rows[0].review, 'Good food');
  assert.equal(result.rows[0].replyText, 'Thank you');
  assert.equal(result.rows[0].status, 'APPROVED');
  assert.equal(result.rows[0].rating, 4);
  assert.equal(endpoints.getReviewReplies.transformResponse({ data: [{ status: 'unexpected' }] }).rows[0].status, 'UNKNOWN');
});

test('moderation calls the appropriate endpoints with the rejection reason', () => {
  assert.deepEqual(endpoints.approveReviewReply.query('reply-1'), { url: '/admin/review-replies/reply-1/approve', method: 'PATCH' });
  assert.deepEqual(endpoints.rejectReviewReply.query({ id: 'reply-1', rejection_reason: 'Please revise' }), { url: '/admin/review-replies/reply-1/reject', method: 'PATCH', body: { rejection_reason: 'Please revise' } });
});
