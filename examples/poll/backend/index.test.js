import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.POLL_NO_LISTEN = '1';
process.env.POLL_PORT = '0';

const { server } = await import('./index.js');

function listen() {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

describe('poll api', () => {
  let url;

  before(async () => {
    url = await listen();
  });

  after(() => server.close());

  it('rejects empty or non-string options', async () => {
    for (const options of [['', ''], [1, 2], ['only-one']]) {
      const res = await fetch(`${url}/polls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: 'Q?', options }),
      });
      assert.equal(res.status, 400);
    }
  });

  it('creates a poll with a 6-character id and accepts a numeric vote', async () => {
    const created = await fetch(`${url}/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Ship it?', options: ['Yes', 'No'] }),
    });
    assert.equal(created.status, 200);
    const poll = await created.json();
    assert.equal(poll.id.length, 6);
    const vote = await fetch(`${url}/polls/${poll.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ option: 0 }),
    });
    assert.equal(vote.status, 200);
    const updated = await vote.json();
    assert.equal(updated.options[0].votes, 1);
  });
});
