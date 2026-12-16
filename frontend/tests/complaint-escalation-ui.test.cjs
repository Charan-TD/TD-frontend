const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function render(conversation, props = {}) {
  const api = {
    useGetRestaurantComplaintMessagesQuery: () => conversation,
    useEscalateComplaintMutation: () => [() => {}, {}],
    useSendRestaurantComplaintMessageMutation: () => [() => {}, {}],
  };
  const code = ts.transpileModule(fs.readFileSync('src/features/admin/views/RestaurantComplaintConversation.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  new Function('require', 'exports', code)(name => {
    if (name === '../api/complaintsApi') return api;
    if (name === './approvalShared') return { errorMessage: () => 'Request failed', formatDate: value => value };
    return require(name);
  }, exports);
  return renderToStaticMarkup(React.createElement(exports.RestaurantComplaintConversation, { number: 'CMP-000001', status: 'PENDING', canReply: true, ...props }));
}

test('escalation remains available for un-escalated complaints and failed conversation requests', () => {
  for (const error of [{ status: 404 }, { status: 500 }]) {
    assert.match(render({ isError: true, error }), /Escalate to restaurant/);
  }
  assert.match(render({ currentData: { escalated_at: null, escalated_to: null, messages: [] } }), /Escalate to restaurant/);
});

test('escalated, resolved and read-only complaints present the appropriate controls', () => {
  const data = { escalated_at: '2026-12-11', escalated_to: 'REST-1', messages: [] };
  const escalated = render({ currentData: data });
  assert.match(escalated, /Send to restaurant/);
  assert.doesNotMatch(escalated, /Escalate to restaurant/);
  assert.doesNotMatch(render({ isError: true, error: { status: 404 } }, { status: 'RESOLVED' }), /Escalate to restaurant/);
  assert.match(render({ isError: true, error: { status: 404 } }, { canReply: false }), /update permission/);
});
