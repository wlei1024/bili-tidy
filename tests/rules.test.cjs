const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../extension/rules.js');
const api = globalThis.BiliTidy;
test('partial and corrupt settings normalize safely without unknown CSS keys', () => {
  const settings = api.normalize({enabled: 'false', nav: {game: false, malicious: true}, search: null});
  assert.equal(settings.enabled, true);
  assert.equal(settings.nav.game, false);
  assert.equal(settings.nav.shop, true);
  assert.equal(settings.nav.malicious, undefined);
  assert.deepEqual(settings.search, api.defaults.search);
});
test('pause and all-off settings completely remove injected CSS', () => {
  assert.equal(api.buildCSS({...api.defaults, enabled: false}), '');
  const settings = api.normalize();
  for (const group of ['nav', 'search']) for (const key of Object.keys(settings[group])) settings[group][key] = false;
  assert.equal(api.buildCSS(settings), '');
});
test('default preferences preserve personal navigation and search history', () => {
  for (const id of ['home', 'message', 'dynamic', 'favorite', 'history', 'creation', 'upload']) assert.equal(api.defaults.nav[id], false);
  assert.equal(api.defaults.search.history, false);
  assert.equal(api.defaults.page.carousel, true);
  assert.equal(typeof api.carouselSelector, 'string');
  assert.match(api.buildCSS(api.defaults), /:not\(:has\(\.history-item/);
});
test('legacy stored settings inherit page.carousel default and stay isolated', () => {
  const legacy = api.normalize({enabled: true, nav: {game: false}, search: {hot: false}});
  assert.deepEqual(legacy.page, {carousel: true});
  const disabled = api.normalize({page: {carousel: false}});
  assert.equal(disabled.page.carousel, false);
  assert.equal(api.defaults.page.carousel, true);
});
test('normalization returns independent settings objects', () => {
  const settings = api.normalize();
  settings.search.history = true;
  settings.nav.game = false;
  settings.page.carousel = false;
  assert.equal(api.defaults.search.history, false);
  assert.equal(api.defaults.nav.game, true);
  assert.equal(api.defaults.page.carousel, true);
});
test('manifest requests storage only and has no background process', () => {
  const manifest = require('../extension/manifest.json');
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.background, undefined);
  assert.equal(manifest.content_scripts[0].run_at, 'document_start');
  for (const file of [...manifest.content_scripts[0].js, manifest.action.default_popup]) assert.ok(require('node:fs').existsSync(require('node:path').join(__dirname, '../extension', file)));
});
