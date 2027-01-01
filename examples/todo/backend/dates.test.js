import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isOverdue, parseLocalDate } from './dates.js';

describe('date-only due dates', () => {
  it('parses YYYY-MM-DD as a local calendar date', () => {
    const due = parseLocalDate('2026-12-31');
    assert.equal(due.getFullYear(), 2026);
    assert.equal(due.getMonth(), 11);
    assert.equal(due.getDate(), 31);
  });

  it('does not treat today as overdue', () => {
    const now = new Date(2026, 11, 31, 15, 0, 0);
    assert.equal(isOverdue('2026-12-31', now), false);
    assert.equal(isOverdue('2026-12-30', now), true);
  });
});
