const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { calculateRisk } = require('./index');

describe('fraud risk', () => {
  it('does not treat a missing location as foreign', () => {
    assert.equal(calculateRisk({}), 0);
    assert.equal(calculateRisk({ amount: 5000, location: 'RU', device: 'new' }), 1);
  });
});
