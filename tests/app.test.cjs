'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const scriptTags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
const appScripts = scriptTags.filter(m => !/\btype\s*=\s*["']module["']/i.test(m[1]));
assert.equal(appScripts.length, 1, 'one classic application script is expected');

function createPage() {
  const elements = new Map();
  const copied = [];
  const alerts = [];
  const networkCalls = [];

  for (const match of html.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const listeners = Object.create(null);
    elements.set(match[2], {
      value: match[2] === 'type' ? 'absence' : '',
      textContent: '',
      checked: false,
      hidden: /\bhidden\b/.test(match[0]),
      disabled: /\bdisabled\b/.test(match[0]),
      addEventListener(event, callback) {
        (listeners[event] ??= []).push(callback);
      },
      async emit(event) {
        for (const callback of listeners[event] ?? []) await callback();
      },
      focus() {},
      select() {}
    });
  }

  const get = id => {
    assert.ok(elements.has(id), 'missing DOM element: ' + id);
    return elements.get(id);
  };

  const context = vm.createContext({
    document: {getElementById: get},
    navigator: {clipboard: {async writeText(value) {copied.push(value);}}},
    alert: value => alerts.push(value),
    fetch: (...args) => {networkCalls.push(args); throw new Error('network access is not allowed in this test');}
  });

  vm.runInContext(appScripts[0][2], context, {timeout: 1000});
  return {get, copied, alerts, networkCalls, context};
}

test('current free MVP classic script starts without any network request', () => {
  const page = createPage();
  assert.equal(page.networkCalls.length, 0);
  assert.equal(page.get('premiumTranslate').disabled, true);
  assert.equal(page.get('aiGenerate').disabled, false);
});

const cases = [
  ['absence', 'will be absent'],
  ['late', 'will arrive late'],
  ['early', 'leave school early'],
  ['health', 'health update'],
  ['question', 'I have a question'],
  ['meeting', 'request a meeting'],
  ['thanks', 'continued support']
];

for (const [type, expected] of cases) {
  test('generates the ' + type + ' template', async () => {
    const page = createPage();
    page.get('date').value = '2026-12-07';
    page.get('name').value = 'Alex';
    page.get('time').value = '10:30';
    page.get('type').value = type;
    await page.get('type').emit('change');
    assert.match(page.get('english').value, new RegExp(expected, 'i'));
    assert.match(page.get('japanese').value, /件名：/);
  });
}

test('time field is shown only for late arrival and early departure', async () => {
  const page = createPage();
  for (const type of ['absence', 'health', 'question', 'meeting', 'thanks']) {
    page.get('type').value = type;
    await page.get('type').emit('change');
    assert.equal(page.get('timeWrap').hidden, true);
  }
  for (const type of ['late', 'early']) {
    page.get('type').value = type;
    await page.get('type').emit('change');
    assert.equal(page.get('timeWrap').hidden, false);
  }
});

test('detail field is shown only for health, question, meeting and thanks', async () => {
  const page = createPage();
  for (const type of ['absence', 'late', 'early']) {
    page.get('type').value = type;
    await page.get('type').emit('change');
    assert.equal(page.get('detailWrap').hidden, true);
  }
  for (const type of ['health', 'question', 'meeting', 'thanks']) {
    page.get('type').value = type;
    await page.get('type').emit('change');
    assert.equal(page.get('detailWrap').hidden, false);
  }
});

test('free Japanese text is explicitly not represented as automatically translated', async () => {
  const page = createPage();
  page.get('freeText').value = '架空の入力：家族の予定で欠席します';
  await page.get('freeText').emit('input');
  assert.match(page.get('status').textContent, /自動英訳に対応していません/);
  assert.equal(page.networkCalls.length, 0);
});

test('manual AI handoff copies only the free-text field and includes the selected style', async () => {
  const page = createPage();
  page.get('freeText').value = '架空の入力：家族の予定で欠席します';
  page.get('name').value = 'CHILD_NAME_SHOULD_NOT_BE_COPIED';
  page.get('translationStyle').value = 'warm';
  await page.get('aiGenerate').emit('click');
  assert.equal(page.copied.length, 1);
  assert.match(page.copied[0], /親しみやすく丁寧/);
  assert.match(page.copied[0], /架空の入力：家族の予定で欠席します/);
  assert.doesNotMatch(page.copied[0], /CHILD_NAME_SHOULD_NOT_BE_COPIED/);
  assert.equal(page.networkCalls.length, 0);
});

test('manual AI handoff rejects empty input and does not copy', async () => {
  const page = createPage();
  await page.get('aiGenerate').emit('click');
  assert.equal(page.copied.length, 0);
  assert.match(page.alerts[0], /日本語の文章を入力/);
});

test('manual AI handoff rejects input over 1000 Unicode code points', async () => {
  const page = createPage();
  page.get('freeText').value = 'あ'.repeat(1001);
  await page.get('aiGenerate').emit('click');
  assert.equal(page.copied.length, 0);
  assert.match(page.alerts[0], /1000文字以内/);
});

test('copy button copies the edited English text', async () => {
  const page = createPage();
  page.get('english').value = 'Edited sample email';
  await page.get('copy').emit('click');
  assert.deepEqual(page.copied, ['Edited sample email']);
});

test('editing English marks the displayed Japanese confirmation as stale', async () => {
  const page = createPage();
  await page.get('english').emit('input');
  assert.match(page.get('japanese').value, /更新されていません/);
});

test('the production Premium UI remains visibly unavailable', () => {
  assert.match(html, /const PREMIUM_ENABLED = false/);
  assert.match(html, /const endpoint = null/);
  assert.match(html, /Premium.*未提供/);
  assert.match(html, /会員登録・決済を受け付けません/);
});

test('the page discloses that manual ChatGPT handoff is not automatic sending', () => {
  assert.match(html, /貼り付け・送信はご自身で行ってください/);
  assert.match(html, /コピーしただけでは送信されません/);
  assert.match(html, /学校への送信は自動では行われません/);
});
