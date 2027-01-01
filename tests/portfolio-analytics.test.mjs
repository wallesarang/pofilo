import test from 'node:test';
import assert from 'node:assert/strict';
import { applyVisitFilters, fetchVisitPages, requireAnalyticsResult, istDayKey, istDateRange, countActiveSessions } from '../src/lib/analyticsQueries.js';

// Minimal PostgREST expression evaluator for the static filters used here.
// SQL predicates on NULL produce UNKNOWN; only explicit is.null retains them.
function splitTerms(expression) {
  let depth = 0, start = 0;
  const result = [];
  for (let i = 0; i < expression.length; i++) {
    if (expression[i] === '(') depth++;
    if (expression[i] === ')') depth--;
    if (expression[i] === ',' && depth === 0) { result.push(expression.slice(start, i)); start = i + 1; }
  }
  result.push(expression.slice(start));
  return result;
}
function evaluate(expression, row) {
  if (expression.startsWith('and(')) return splitTerms(expression.slice(4, -1)).every(term => evaluate(term, row));
  const [column, ...rest] = expression.split('.');
  let predicate = rest.join('.');
  if (predicate === 'is.null') return row[column] == null;
  if (row[column] == null) return false;
  const negate = predicate.startsWith('not.');
  if (negate) predicate = predicate.slice(4);
  const dot = predicate.indexOf('.');
  const op = predicate.slice(0, dot), value = predicate.slice(dot + 1);
  let matches;
  if (op === 'ilike') {
    const regex = value.split('%').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*');
    matches = new RegExp(`^${regex}$`, 'i').test(String(row[column]));
  } else if (op === 'neq') matches = row[column] !== value;
  else throw new Error(`Unhandled operator ${op}`);
  return negate ? !matches : matches;
}
function matchesSite(row, site) {
  const groups = [];
  const query = {
    or(filter) { groups.push(filter); return this; },
    not(column, op, value) { groups.push(`${column}.not.${op}.${value}`); return this; },
    gte() { return this; },
  };
  applyVisitFilters(query, site);
  return groups.every(group => splitTerms(group).some(term => evaluate(term, row)));
}

test('portfolio total retains 10k legacy visits with NULL enrichment alongside 107 new visits', () => {
  const rows = [
    ...Array.from({ length: 10_000 }, () => ({ page: '/', city: null, country: null, source: null, referrer: null })),
    ...Array.from({ length: 107 }, () => ({ page: '/projects', city: 'Chennai', country: 'IN', source: 'Direct', referrer: '' })),
  ];
  assert.equal(rows.filter(row => matchesSite(row, 'portfolio')).length, 10_107);
});

test('known development visits stay excluded, unknown metadata does not', () => {
  const visit = { page: '/', city: null, country: null, source: null, referrer: null };
  for (const fields of [{city:'Localhost'}, {country:'Dev'}, {source:'localhost'}, {referrer:'http://localhost:3000/'}, {referrer:'http://127.0.0.1:5173/'}]) {
    assert.equal(matchesSite({...visit, ...fields}, 'portfolio'), false);
  }
  assert.equal(matchesSite(visit, 'portfolio'), true);
});

test('historical QR hostname and absolute URL formats belong to QR, not portfolio', () => {
  for (const page of ['qrwalla.in/', 'www.qrwalla.in/', 'https://qrwalla.in/dashboard', 'https://www.qrwalla.in/', 'http://qrwalla.in/']) {
    assert.equal(matchesSite({page}, 'qrwalla'), true, page);
    assert.equal(matchesSite({page}, 'portfolio'), false, page);
  }
  assert.equal(matchesSite({page:'whape.5araang.in/'}, 'portfolio'), false);
});

test('chart pagination reads more than 10k records', async () => {
  const rows = Array.from({length: 10_107}, (_, id) => ({id}));
  const result = await fetchVisitPages(async (from, to) => ({data: rows.slice(from, to + 1), error: null}));
  assert.equal(result.length, rows.length);
  assert.equal(result.at(-1).id, 10_106);
});

test('database failure never becomes zero or a partial chart', async () => {
  assert.throws(() => requireAnalyticsResult({count:null, error:{code:'42501'}}, 'total', {count:true}));
  assert.throws(() => requireAnalyticsResult({count:null, error:null}, 'total', {count:true}));
  assert.doesNotThrow(() => requireAnalyticsResult({count:0,error:null}, 'total', {count:true}));
  await assert.rejects(fetchVisitPages(async from => from === 0
    ? {data:[{id:1}],error:null}
    : {data:null,error:{code:'42703'}}, 1));
});

test('today and year/month boundaries consistently use India time', () => {
  assert.equal(istDayKey('2027-01-01T19:00:00Z'), '2027-01-02');
  assert.equal(istDayKey('2027-01-01T18:29:59Z'), '2027-01-01');
  assert.deepEqual(istDateRange('2027', '1'), {start:'2026-12-31T18:30:00.000Z',end:'2027-01-31T18:30:00.000Z'});
  assert.deepEqual(istDateRange('2026', '12'), {start:'2026-11-30T18:30:00.000Z',end:'2026-12-31T18:30:00.000Z'});
  assert.throws(() => istDateRange('2027','13'));
});

test('active users counts recent heartbeat sessions rather than page views', () => {
  const now = 1_000_000;
  const sessions = {a:{page:'/',lastSeen:now},b:{page:'/projects',lastSeen:now-239_000},old:{page:'/',lastSeen:now-241_000},qr:{page:'qrwalla.in/',lastSeen:now},future:{page:'/',lastSeen:now+1}};
  assert.equal(countActiveSessions(sessions,'portfolio',now), 2);
  assert.equal(countActiveSessions(sessions,'all',now), 3);
});

test('Supabase request preserves every NULL-safe filter and the exact count', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const rows = [
    ...Array.from({length:10_107}, () => ({page:'/',city:null,country:null,source:null,referrer:null})),
    {page:'/',city:'Localhost'}, {page:'https://qrwalla.in/'}
  ];
  const client = createClient('https://analytics-test.invalid', 'test-key', {
    auth: {persistSession:false, autoRefreshToken:false},
    global: {fetch: async input => {
      const url = new URL(input);
      const groups = url.searchParams.getAll('or');
      assert.equal(groups.length, 5, 'all exclusion predicates must reach PostgREST');
      const count = rows.filter(row => groups.every(group => splitTerms(group.slice(1,-1)).some(term => evaluate(term,row)))).length;
      return new Response(null, {status:200, headers:{'content-range':`0-0/${count}`}});
    }}
  });
  const result = await applyVisitFilters(client.from('visits').select('*',{count:'exact',head:true}),'portfolio');
  assert.equal(result.error, null);
  assert.equal(result.count,10_107);
});

test('admin authentication fails closed when JWT_SECRET is absent', async t => {
  const { signAdminToken, verifyAdminToken } = await import('../src/lib/auth.js');
  const saved = process.env.JWT_SECRET;
  t.after(() => { if (saved === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = saved; });
  delete process.env.JWT_SECRET;
  await assert.rejects(signAdminToken(), /not configured/);
  assert.equal(await verifyAdminToken('not-a-token'), false);
});

test('configured admin tokens verify; non-admin tokens are rejected', async t => {
  const { signAdminToken, verifyAdminToken } = await import('../src/lib/auth.js');
  const { SignJWT } = await import('jose');
  const saved = process.env.JWT_SECRET;
  t.after(() => { if (saved === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = saved; });
  process.env.JWT_SECRET = 'test-only-admin-secret-for-analytics-regression';
  assert.equal(await verifyAdminToken(await signAdminToken()), true);
  const nonAdmin = await new SignJWT({admin:false}).setProtectedHeader({alg:'HS256'})
    .setExpirationTime('1h').sign(new TextEncoder().encode(process.env.JWT_SECRET));
  assert.equal(await verifyAdminToken(nonAdmin), false);
});
