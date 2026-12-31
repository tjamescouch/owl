import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { matchCommand, parseDependencies } from './protocol.js';

describe('coordinator protocol', () => {
  it('parses hyphenated component names', () => {
    assert.deepEqual(matchCommand('CLAIM fraud-detection'), { type: 'CLAIM', component: 'fraud-detection' });
    assert.deepEqual(matchCommand('READY banking-app build/banking-app'), {
      type: 'READY',
      component: 'banking-app',
      branch: 'build/banking-app',
    });
    assert.deepEqual(matchCommand('AUDIT secure-api PASS'), {
      type: 'AUDIT',
      component: 'secure-api',
      result: 'PASS',
      details: '',
    });
  });

  it('ignores commands buried in a sentence', () => {
    assert.equal(matchCommand('Please do not CLAIM api yet'), null);
  });

  it('reads markdown dependency links and hyphenated ids', () => {
    const web = 'depends on:\n- api component for all data operations\n';
    assert.deepEqual(parseDependencies(web), ['api']);
    const banking = 'Depends on:\n- [secure-api](secure-api.md)\n- auth service\n';
    assert.deepEqual(parseDependencies('## interfaces\n\nexposes:\n- x\n\n' + banking), ['secure-api', 'auth']);
  });
});
