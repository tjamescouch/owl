const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { audit } = require('./index');

describe('compliance auditor', () => {
  let root;

  before(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'owl-audit-'));
    fs.mkdirSync(path.join(root, 'spec'));
    fs.mkdirSync(path.join(root, 'clean'));
    fs.mkdirSync(path.join(root, 'dirty'));
    fs.mkdirSync(path.join(root, 'dirty', 'node_modules'));
    fs.writeFileSync(path.join(root, 'spec', 'product.md'), '# demo\n\nchecks compliance.\n');
    fs.writeFileSync(path.join(root, 'clean', 'index.js'), 'const secret = process.env.JWT_SECRET;\n');
    fs.writeFileSync(path.join(root, 'dirty', 'index.js'), "const SECRET = process.env.JWT_SECRET || 'demo-secret';\n");
    fs.writeFileSync(path.join(root, 'dirty', 'node_modules', 'dep.js'), "const SECRET = 'demo-secret';\n");
  });

  after(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('passes a clean tree and ignores node_modules', () => {
    const result = audit(path.join(root, 'spec'), path.join(root, 'clean'), { log: false });
    assert.equal(result.passed, true);
    assert.equal(result.findings.length, 0);
  });

  it('flags a hardcoded fallback secret and still ignores node_modules', () => {
    const result = audit(path.join(root, 'spec'), path.join(root, 'dirty'), { log: false });
    assert.equal(result.passed, false);
    assert.equal(result.findings.length, 1);
    assert.equal(result.findings[0].type, 'hardcoded-secret');
    assert.match(result.findings[0].file, /dirty\/index\.js$/);
  });
});
