import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function load(file, dependencies, env = {}) {
  const context = { exports: {}, process: { env }, Response, URL,
    require(id) {
      if (id === 'server-only') return {};
      if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`);
      return dependencies[id];
    } };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, context);
  return context.exports;
}
function access({ userId = 'u1', email = 'kimirene@bu.edu', verified = true, env = {}, returnedId = userId } = {}) {
  let lookups = 0;
  const { feedbackAccess } = load('lib/admin/feedback-access.ts', {
    '@clerk/nextjs/server': {
      auth: async () => ({ userId }),
      currentUser: async () => {
        lookups++;
        return { id: returnedId, primaryEmailAddress: { emailAddress: email, verification: { status: verified ? 'verified' : 'unverified' } } };
      },
    },
  }, env);
  return { check: feedbackAccess, lookups: () => lookups };
}
test('initial three administrators require verified primary emails', async () => {
  for (const email of ['az01056071249@gmail.com', 'bostonuniv@likelion.org', 'kimirene@bu.edu', ' KIMIRENE@BU.EDU ']) {
    assert.equal(await access({ email }).check(), 'admin');
    assert.equal(await access({ email, verified: false }).check(), 'member');
  }
  for (const email of ['student@bu.edu', 'kimirene@bu.edu.attacker.test', 'other@gmail.com']) {
    assert.equal(await access({ email }).check(), 'member');
  }
  assert.equal(await access({ returnedId: 'another-user' }).check(), 'member');
  const guest = access({ userId: null });
  assert.equal(await guest.check(), 'guest');assert.equal(guest.lookups(), 0);
});
test('server configuration replaces defaults, supports multiple admins and explicit disable', async () => {
  const env = { FEEDBACK_ADMIN_EMAILS: ' EXTRA@BU.EDU , second@bu.edu ' };
  assert.equal(await access({ email: 'extra@bu.edu', env }).check(), 'admin');
  assert.equal(await access({ email: 'second@bu.edu', env }).check(), 'admin');
  assert.equal(await access({ env }).check(), 'member');
  assert.equal(await access({ env: { FEEDBACK_ADMIN_EMAILS: '' } }).check(), 'member');
});
function endpoint(role, { env = {}, error = null, throwAuth = false } = {}) {
  let reads = 0;
  const chain = {};
  for (const name of ['select', 'order']) chain[name] = () => chain;
  chain.range = async (start, end) => {
    reads++;assert.equal(end - start, 49);
    return { data: [{ id: 1, message: 'private feedback' }], count: 51, error };
  };
  return { ...load('app/api/admin/feedback/route.ts', {
    '@/lib/admin/feedback-access': { feedbackAccess: async () => { if (throwAuth) throw Error('Clerk unavailable'); return role; } },
    '@supabase/supabase-js': { createClient: () => ({ from: () => chain }) },
  }, env), reads: () => reads };
}
const request = (query = '') => new Request(`https://community.test/api/admin/feedback${query}`);
test('guests, nonadmins and forged email query cannot trigger a database read', async () => {
  for (const [role, status] of [['guest', 401], ['member', 403]]) {
    const route = endpoint(role);
    const response = await route.GET(request('?email=kimirene@bu.edu'));
    assert.equal(response.status, status);assert.equal(route.reads(), 0);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
    assert.doesNotMatch(await response.text(), /private feedback/);
  }
});
test('authorized inbox paginates and disables response caching', async () => {
  const env = { NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SECRET_KEY: 'test-placeholder' };
  const route = endpoint('admin', { env });
  const response = await route.GET(request('?page=1'));
  assert.equal(response.status, 200);assert.equal(route.reads(), 1);
  assert.equal((await response.json()).total, 51);
  assert.match(response.headers.get('Cache-Control'), /private, no-store/);
  assert.equal((await route.GET(request('?page=-1'))).status, 400);
});
test('missing secrets, database errors and auth outages fail closed', async () => {
  for (const options of [{}, { throwAuth: true }, { env: { NEXT_PUBLIC_SUPABASE_URL: 'x', SUPABASE_SECRET_KEY: 'placeholder' }, error: { message: 'sensitive backend error' } }]) {
    const response = await endpoint('admin', options).GET(request());
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /private feedback|sensitive backend error/);
  }
});
