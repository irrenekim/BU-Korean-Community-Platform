// Run with: node --test tests/housing-files.test.mjs (TypeScript is an existing dev dependency).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function load(relative) {
  const context = { exports: {}, require: () => ({}) };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, relative), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, context);
  return context.exports;
}
const housing = load('lib/housing.ts');
const files = load('lib/post-files.ts');
const { ALL_NEIGHBORHOODS } = load('lib/tagOptions.ts');

test('every neighborhood people can pick has a distance from campus', () => {
  assert.deepEqual([...ALL_NEIGHBORHOODS].filter((name) => housing.neighborhoodMiles(name) === null), []);
  assert.equal(housing.neighborhoodMiles('Other'), null);
  assert.equal(housing.neighborhoodMiles(null), null);
});

test('campus is zero miles away and far places are far', () => {
  for (const name of ['BU Central Campus', 'BU East Campus', 'BU West Campus', 'Kenmore']) {
    assert.equal(housing.neighborhoodMiles(name), 0, name);
  }
  assert.ok(housing.neighborhoodMiles('Allston') <= 1);
  assert.ok(housing.neighborhoodMiles('Quincy') > 5);
  // Coolidge Corner is a short walk south of campus.
  assert.equal(housing.milesFromCampus(42.342, -71.1214), 0.7);
});

test('the migration backfills the same distances as the website', () => {
  const sql = fs.readFileSync(path.join(root, 'supabase/migrations/20261207000000_housing_rent_distance.sql'), 'utf8');
  for (const name of ALL_NEIGHBORHOODS) {
    const match = sql.match(new RegExp(`\\('${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "''")}', ([0-9.]+)\\)`));
    assert.ok(match, `missing ${name}`);
    assert.equal(Number(match[1]), housing.neighborhoodMiles(name), name);
  }
});

test('rent is typed loosely but saved as whole dollars', () => {
  assert.equal(housing.parseRent(''), null);
  assert.equal(housing.parseRent(' $1,250 '), 1250);
  assert.equal(housing.parseRent('999.6'), 1000);
  assert.throws(() => housing.parseRent('cheap'));
  assert.throws(() => housing.parseRent('25000'));
  assert.equal(housing.isRentFiltered([housing.RENT_MIN, housing.RENT_MAX]), false);
  assert.equal(housing.isRentFiltered([800, housing.RENT_MAX]), true);
});

test('attachment names stay readable and end in .pdf', () => {
  assert.equal(files.cleanFileName('Lecture 3 (final).PDF'), 'Lecture 3 (final).pdf');
  assert.equal(files.cleanFileName('경제학 노트.pdf'), '경제학 노트.pdf');
  assert.equal(files.cleanFileName('../../etc/passwd'), '.. .. etc passwd.pdf');
  assert.equal(files.cleanFileName('.pdf'), 'Attachment.pdf');
  assert.ok(files.cleanFileName('x'.repeat(300)).length <= 104);
  assert.equal(files.fileSize(2048), '2 KB');
  assert.equal(files.fileSize(5.5 * 1024 * 1024), '5.5 MB');
});
