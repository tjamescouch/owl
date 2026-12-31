const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { calculateVaR, assess } = require('./var');

describe('VaR', () => {
  const portfolio = [1000, -200, 500, 300, -100];

  it('interpolates a 99% historical quantile instead of always returning the minimum', () => {
    // sorted: [-200, -100, 300, 500, 1000]
    // p = 0.01, idx = 0.01 * 4 = 0.04 → -200 + 0.04 * 100 = -196
    assert.equal(calculateVaR(portfolio, 0.99), -196);
  });

  it('keeps a legitimate zero VaR', () => {
    assert.equal(calculateVaR([0, 0, 0, 1], 0.5), 0);
  });

  it('rejects empty or non-numeric returns', () => {
    assert.throws(() => calculateVaR([]), /non-empty/);
    assert.throws(() => calculateVaR(['x']), /finite/);
    assert.throws(() => calculateVaR(portfolio, 1.5), /confidence/);
  });

  it('reports to 4 decimal places', () => {
    const report = assess([1.23456, -2.34567, 0], 0.95);
    assert.equal(report.avgReturn, Number(report.avgReturn.toFixed(4)));
    assert.equal(typeof report.var99, 'number');
  });
});
