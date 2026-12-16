const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
const { configureStore } = require('@reduxjs/toolkit');

function load(file, requireModule) {
  const source = fs.readFileSync(file, 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  new Function('require', 'exports', 'process', code)(requireModule, exports, process);
  return exports;
}

test('recommendation requests upload multipart with mappings and retain server restaurant links', async () => {
  const originalFetch = global.fetch;
  const requests = [];
  global.fetch = async (request) => {
    requests.push(request);
    if (request.method === 'POST') {
      const form = await request.clone().formData();
      assert.match(request.headers.get('content-type'), /^multipart\/form-data; boundary=/);
      assert.deepEqual(JSON.parse(form.get('restaurants')), [{ restaurant_id: 'CHIC-BKBS3Z', restaurant_menu_item_id: 'item-1' }]);
      assert.equal(form.get('name'), 'Paneer Biryani');
      return Response.json({ success: true, data: { id: 'rec-1' } }, { status: 201 });
    }
    return Response.json({ data: { items: [{ id: 'rec-1', name: 'Paneer Biryani', img_path: 'menu-items/image.jpg', restaurants: [{ restaurant_id: 'CHIC-BKBS3Z', restaurant_name: 'City Dhaba', restaurant_menu_item_id: 'item-1', restaurant_menu_item: { name: 'Paneer Biryani' } }] }, { id: 'rec-2', name: 'Rice', img_url: 'https://storage.example/signed.jpg', img_path: 'menu-items/image.jpg' }], pagination: { total_pages: 1 } } });
  };
  try {
    const base = load('src/features/admin/api/baseApi.ts', require);
    const api = load('src/features/restaurants/api/recommendedMenuApi.ts', name => name === '../../admin/api/baseApi' ? base : require(name)).recommendedMenuApi;
    const store = configureStore({ reducer: { [api.reducerPath]: api.reducer }, middleware: getDefault => getDefault().concat(api.middleware) });
    const form = new FormData();
    form.append('name', 'Paneer Biryani');
    form.append('img_id', new Blob(['image'], { type: 'image/jpeg' }), 'dish.jpg');
    form.append('restaurants', JSON.stringify([{ restaurant_id: 'CHIC-BKBS3Z', restaurant_menu_item_id: 'item-1' }]));
    await store.dispatch(api.endpoints.createRecommendedItem.initiate(form)).unwrap();
    const items = await store.dispatch(api.endpoints.getRecommendedMenu.initiate()).unwrap();
    assert.deepEqual(items[0].restaurants, [{ restaurant_id: 'CHIC-BKBS3Z', restaurant_menu_item_id: 'item-1', restaurant_name: 'City Dhaba', item_name: 'Paneer Biryani' }]);
    assert.equal(items[0].imageUrl, undefined);
    assert.equal(items[1].imageUrl, 'https://storage.example/signed.jpg');
    assert.equal(requests.length, 2);
  } finally { global.fetch = originalFetch; }
});
