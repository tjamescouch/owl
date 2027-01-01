#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const md = require('markdown-it')();

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage', 'build']);
const CODE_EXT = /\.(js|jsx|ts|tsx|mjs|cjs)$/;

function parseSpec(specDir) {
  const productPath = path.join(specDir, 'product.md');
  if (!fs.existsSync(productPath)) throw new Error('product.md not found');

  const files = [productPath];
  const componentsDir = path.join(specDir, 'components');
  if (fs.existsSync(componentsDir)) {
    for (const name of fs.readdirSync(componentsDir)) {
      if (name.endsWith('.md')) files.push(path.join(componentsDir, name));
    }
  }
  const constraintsPath = path.join(specDir, 'constraints.md');
  if (fs.existsSync(constraintsPath)) files.push(constraintsPath);

  const texts = files.map((file) => fs.readFileSync(file, 'utf8'));
  const tokens = texts.flatMap((content) => md.parse(content, {}));
  return {
    files,
    mentionsCompliance: tokens.some((t) => t.type === 'inline' && /compliance|kyc|aml|gdpr|secret|encrypt/i.test(t.content)),
    text: texts.join('\n'),
  };
}

function walkCode(codeDir, acc = []) {
  if (!fs.existsSync(codeDir)) throw new Error(`code dir not found: ${codeDir}`);
  for (const entry of fs.readdirSync(codeDir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(codeDir, entry.name);
    if (entry.isDirectory()) walkCode(full, acc);
    else if (CODE_EXT.test(entry.name)) acc.push(full);
  }
  return acc;
}

function scanCode(codeDir) {
  const findings = [];
  for (const file of walkCode(codeDir)) {
    const text = fs.readFileSync(file, 'utf8');
    const rel = file;
    if (/process\.env\.\w+\s*\|\|\s*['"][^'"]+['"]/.test(text) || /['"]demo-secret['"]/.test(text)) {
      findings.push({ type: 'hardcoded-secret', file: rel, evidence: 'fallback secret or demo-secret literal' });
    }
    if (/(api[_-]?key|password|secret)\s*[:=]\s*['"][^'"]{4,}['"]/i.test(text) && !/JWT_SECRET/.test(text)) {
      findings.push({ type: 'hardcoded-credential', file: rel, evidence: 'credential-like string assignment' });
    }
  }
  return findings;
}

function audit(specDir, codeDir, options = {}) {
  const spec = parseSpec(specDir);
  const findings = scanCode(codeDir || specDir);
  const report = {
    passed: findings.length === 0,
    findings,
    score: Math.max(0, 100 - findings.length * 10),
    specFiles: spec.files.length,
  };
  if (options.log !== false) {
    console.log(JSON.stringify(report, null, 2));
  }
  return report;
}

if (require.main === module) {
  const [, , specDir, codeDir] = process.argv;
  if (!specDir) {
    console.log('Usage: node index.js <spec-dir> [code-dir]');
    process.exit(1);
  }
  try {
    const report = audit(specDir, codeDir);
    process.exit(report.passed ? 0 : 1);
  } catch (err) {
    console.error('Audit failed:', err.message);
    process.exit(1);
  }
}

module.exports = { audit, parseSpec, scanCode };
