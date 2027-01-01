function assertReturns(returns) {
  if (!Array.isArray(returns) || returns.length === 0) {
    throw new Error('returns must be a non-empty array of finite numbers');
  }
  if (!returns.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    throw new Error('returns must be a non-empty array of finite numbers');
  }
}

function assertConfidence(confidence) {
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence <= 0 || confidence >= 1) {
    throw new Error('confidence must be a number strictly between 0 and 1');
  }
}

function round4(value) {
  return Math.round(value * 1e4) / 1e4;
}

// Linear-interpolated historical quantile, matching the common "type 7" definition.
function quantile(sorted, p) {
  const n = sorted.length;
  if (n === 1) return sorted[0];
  const idx = p * (n - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

function calculateVaR(returns, confidence = 0.99) {
  assertReturns(returns);
  assertConfidence(confidence);
  const sorted = [...returns].sort((a, b) => a - b);
  return round4(quantile(sorted, 1 - confidence));
}

function mean(returns) {
  assertReturns(returns);
  return round4(returns.reduce((sum, n) => sum + n, 0) / returns.length);
}

function worstCase(returns) {
  assertReturns(returns);
  return Math.min(...returns);
}

function assess(returns, confidence = 0.99) {
  return {
    var: calculateVaR(returns, confidence),
    var95: calculateVaR(returns, 0.95),
    var99: calculateVaR(returns, 0.99),
    worstCase: worstCase(returns),
    avgReturn: mean(returns),
    confidence,
  };
}

module.exports = { calculateVaR, mean, worstCase, assess, quantile };
