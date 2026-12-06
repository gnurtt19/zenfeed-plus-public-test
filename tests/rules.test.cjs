const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '../extension/src/content');
for (const file of ['rules/bundled', 'rule-validator', 'rule-registry', 'rule-diagnostics', 'settings', 'rule-engine']) {
  require(path.join(root, file));
}
const api = globalThis.ZenFeedPlus;
api.PostResolver = { isUnknownStructuralCandidate: () => false };
function evaluate(value, criterion, settings) {
  const label = { value, criterion, source: 'fixture' };
  const module = criterion.endsWith('Module');
  return api.RuleEngine.evaluate({}, settings, {
    headerLabels: module ? [] : [label],
    moduleLabels: module ? [label] : [],
  });
}
for (const [category, criterion, english, vietnamese] of [
  ['sponsored', 'headerLabel', 'Sponsored', 'Được tài trợ'],
  ['groups', 'groupsModule', 'Suggested groups', 'Gợi ý nhóm'],
  ['pages', 'pagesModule', 'Suggested pages', 'Gợi ý trang'],
]) {
  for (const value of [english, vietnamese]) {
    test(category + ' evaluates ' + value + ' independently', () => {
      const settings = { master: true, [category]: true };
      assert.equal(evaluate(value, criterion, settings).hide, true);
      assert.equal(evaluate(value, criterion, { ...api.Settings.DEFAULTS, [category]: false }).hide, false);
      assert.equal(evaluate(value, criterion, { ...api.Settings.DEFAULTS, master: false }).hide, false);
    });
  }
}
test('organic advertising-related sentence is not an exact disclosure', () => {
  assert.equal(evaluate('Our club sponsored a race', 'headerLabel', api.Settings.DEFAULTS).hide, false);
});
test('module heading alone is insufficient in an ordinary post header', () => {
  for (const heading of ['Suggested groups', 'Suggested pages']) {
    assert.equal(evaluate(heading, 'headerLabel', api.Settings.DEFAULTS).hide, false);
  }
});
