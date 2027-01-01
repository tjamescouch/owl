const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const { createApp, TOKEN_ALG } = require('./index');

const SECRET = 'test-secret-value';

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

async function req(url, { method = 'GET', body, token, headers = {} } = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json };
}

describe('secure-api', () => {
  let server;
  let url;
  let token;

  before(async () => {
    ({ server, url } = await listen(createApp({ secret: SECRET })));
    const login = await req(`${url}/login`, { method: 'POST', body: { id: 'user1' } });
    token = login.body.token;
  });

  after(() => server.close());

  it('rejects a missing JWT_SECRET when started as the main module helper', () => {
    const prev = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    assert.throws(() => createApp(), /JWT_SECRET/);
    if (prev !== undefined) process.env.JWT_SECRET = prev;
  });

  it('issues an expiring HS256 token', () => {
    const decoded = jwt.verify(token, SECRET, { algorithms: [TOKEN_ALG] });
    assert.equal(decoded.id, 'user1');
    assert.ok(decoded.exp > decoded.iat);
  });

  it('rejects tokens signed with another secret or algorithm', async () => {
    const forged = jwt.sign({ id: 'user1', role: 'admin' }, 'demo-secret', { algorithm: 'HS256' });
    const res = await req(`${url}/balance/user1`, { token: forged });
    assert.equal(res.status, 401);
  });

  it('rejects non-numeric, missing, and non-positive amounts', async () => {
    for (const amount of [undefined, '10', true, 0, -5, NaN, Infinity]) {
      const res = await req(`${url}/payments`, { method: 'POST', token, body: { amount, to: 'user2' } });
      assert.equal(res.status, 400, `amount=${String(amount)}`);
    }
    const bal = await req(`${url}/balance/user1`, { token });
    assert.equal(bal.body.balance, 1000);
  });

  it('transfers a numeric amount without string concatenation', async () => {
    const pay = await req(`${url}/payments`, { method: 'POST', token, body: { amount: 25, to: 'user2' } });
    assert.equal(pay.status, 200);
    const from = await req(`${url}/balance/user1`, { token });
    const user2 = jwt.sign({ id: 'user2' }, SECRET, { algorithm: TOKEN_ALG, expiresIn: '15m' });
    const to = await req(`${url}/balance/user2`, { token: user2 });
    assert.equal(from.body.balance, 975);
    assert.equal(to.body.balance, 25);
  });

  it('does not mint funds for an unknown payer', async () => {
    const attacker = jwt.sign({ id: 'attacker' }, SECRET, { algorithm: TOKEN_ALG, expiresIn: '15m' });
    const pay = await req(`${url}/payments`, { method: 'POST', token: attacker, body: { amount: 50, to: 'user1' } });
    assert.equal(pay.status, 400);
    const bal = await req(`${url}/balance/user1`, { token });
    assert.equal(bal.body.balance, 975);
  });

  it('replays an idempotent payment safely', async () => {
    const headers = { 'Idempotency-Key': 'pay-1' };
    const first = await req(`${url}/payments`, { method: 'POST', token, body: { amount: 10, to: 'user2' }, headers });
    const second = await req(`${url}/payments`, { method: 'POST', token, body: { amount: 10, to: 'user2' }, headers });
    assert.equal(first.body.txId, second.body.txId);
    const bal = await req(`${url}/balance/user1`, { token });
    assert.equal(bal.body.balance, 965);
  });
});
