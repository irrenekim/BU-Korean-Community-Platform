// Run with: node --test tests/i18n.test.mjs (TypeScript is an existing dev dependency).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function load(relative, dependencies = {}) {
  const context = { exports: {}, require: (id) => dependencies[id] };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, relative), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, context);
  return context.exports;
}
const { ko } = load('lib/i18n/ko.ts');
const { translate } = load('lib/i18n.ts', { './i18n/ko': { ko } });
const { timeAgo, shortWhen } = load('lib/format.ts');
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const item = path.join(dir, entry.name);
    return entry.isDirectory() ? files(item) : [item];
  });
}
test('English default wording, Korean translation, explicit fallback', () => {
  assert.equal(translate('en', 'Save'), 'Save');
  assert.equal(translate('ko', 'Save'), '저장');
  assert.equal(translate('ko', 'My settings'), '내 설정');
  assert.equal(translate('ko', 'Missing dictionary entry'), 'Missing dictionary entry');
});
test('interpolation preserves original text, names and emoji', () => {
  assert.equal(translate('ko', 'Posts in {0}', { 0: 'Save Home 🦁' }), 'Save Home 🦁 관련 게시물');
  assert.equal(translate('en', 'Request sent to @{0}.', { 0: 'irene' }), 'Request sent to @irene.');
});
test('all explicit UI dictionary keys are covered', () => {
  const missing = [];
  for (const file of [...files(path.join(root, 'app')), ...files(path.join(root, 'components'))].filter((f) => f.endsWith('.tsx'))) {
    const source = fs.readFileSync(file, 'utf8');
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node) {
      if (ts.isCallExpression(node) && ['ui', 't'].includes(node.expression.getText(tree))
          && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
        const key = node.arguments[0].text;
        if (/[A-Za-z가-힣]/.test(key) && !Object.hasOwn(ko, key)) missing.push(`${path.relative(root, file)}: ${key}`);
      }
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
  assert.deepEqual(missing, []);
});
test('localized option labels never become stored form values', () => {
  for (const file of [...files(path.join(root, 'app')), ...files(path.join(root, 'components'))].filter((f) => f.endsWith('.tsx'))) {
    const source = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /(?:value|defaultValue)=\{ui\(/, file);
    assert.doesNotMatch(source, /ui\((?:post|comment|event|item)\.(?:title|body|author_name|description|location|message)\)/, file);
  }
});
test('dates and relative times follow the selected interface language', () => {
  const recent = new Date(Date.now() - 5 * 60_000).toISOString();
  assert.equal(timeAgo(recent, 'ko'), '5분 전');
  assert.equal(timeAgo(recent, 'en'), '5m ago');
  assert.match(shortWhen('2026-12-01T15:00:00Z', 'ko'), /12월/);
});

test('preset categories, theme names, sports, neighborhoods and majors have Korean labels', () => {
  const { categories } = load('lib/categories.ts');
  const { ALL_SPORTS, ALL_NEIGHBORHOODS } = load('lib/tagOptions.ts');
  const { COLLEGES } = load('lib/academics.ts');
  const { THEMES } = load('lib/theme.ts');
  const labels = [
    ...categories.flatMap((item) => [item.label, item.description, item.description.split(' — ')[0]]),
    ...ALL_SPORTS, ...ALL_NEIGHBORHOODS,
    ...COLLEGES.flatMap((college) => [college.name, ...college.majors]),
    ...THEMES.map((theme) => theme.name),
  ];
  assert.deepEqual(labels.filter((label) => !Object.hasOwn(ko, label)), []);
});
