const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');

const PORT = Number(process.env.PORT) || 3000;
const TOKEN_ALG = 'HS256';
const TOKEN_TTL = process.env.JWT_EXPIRES_IN || '15m';
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 100;

function requireSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  return secret;
}

function isPositiveAmount(amount) {
  return typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
}

function createApp(options = {}) {
  const secret = options.secret || requireSecret();
  const app = express();
  const balances = { user1: 1000, user2: 0 };
  const transactions = [];
  const idempotency = new Map();
  const hits = new Map();

  app.use(helmet());
  app.use(cors());
  app.use(bodyParser.json());

  app.use((req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX) {
      return res.status(429).json({ error: 'Rate limit exceeded' });
    }
    recent.push(now);
    hits.set(ip, recent);
    next();
  });

  const authenticate = (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'No token' });
    try {
      req.user = jwt.verify(token, secret, { algorithms: [TOKEN_ALG] });
      next();
    } catch (err) {
      res.status(401).json({ error: 'Invalid token' });
    }
  };

  app.post('/login', (req, res) => {
    const id = req.body && req.body.id;
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(balances, id)) {
      return res.status(400).json({ error: 'Unknown user' });
    }
    const token = jwt.sign({ id, role: 'user' }, secret, {
      algorithm: TOKEN_ALG,
      expiresIn: TOKEN_TTL,
    });
    res.json({ token, expiresIn: TOKEN_TTL });
  });

  app.post('/payments', authenticate, (req, res) => {
    const { amount, to } = req.body || {};
    const idemKey = req.headers['idempotency-key'];
    if (idemKey && idempotency.has(idemKey)) {
      return res.json(idempotency.get(idemKey));
    }
    if (!isPositiveAmount(amount) || typeof to !== 'string' || !to) {
      return res.status(400).json({ error: 'Invalid amount or to' });
    }
    if (!Object.prototype.hasOwnProperty.call(balances, req.user.id)) {
      return res.status(400).json({ error: 'Unknown payer' });
    }
    if (to === req.user.id) {
      return res.status(400).json({ error: 'Cannot pay yourself' });
    }
    if (balances[req.user.id] < amount) {
      return res.status(400).json({ error: 'Insufficient funds' });
    }

    balances[req.user.id] -= amount;
    balances[to] = (Object.prototype.hasOwnProperty.call(balances, to) ? balances[to] : 0) + amount;
    const tx = {
      id: `${Date.now()}-${transactions.length + 1}`,
      type: 'payment',
      from: req.user.id,
      to,
      amount,
      timestamp: new Date().toISOString(),
    };
    transactions.push(tx);
    const body = { success: true, txId: tx.id };
    if (idemKey) idempotency.set(idemKey, body);
    res.json(body);
  });

  app.post('/refunds', authenticate, (req, res) => {
    const { txId } = req.body || {};
    const tx = transactions.find((t) => t.id === txId && t.type === 'payment');
    if (!tx) return res.status(404).json({ error: 'Payment not found' });
    if (tx.from !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    if (tx.refunded) return res.status(400).json({ error: 'Already refunded' });
    if (!Object.prototype.hasOwnProperty.call(balances, tx.to) || balances[tx.to] < tx.amount) {
      return res.status(400).json({ error: 'Insufficient funds to refund' });
    }
    balances[tx.to] -= tx.amount;
    balances[tx.from] += tx.amount;
    tx.refunded = true;
    const refund = {
      id: `${Date.now()}-${transactions.length + 1}`,
      type: 'refund',
      from: tx.to,
      to: tx.from,
      amount: tx.amount,
      paymentId: tx.id,
      timestamp: new Date().toISOString(),
    };
    transactions.push(refund);
    res.json({ success: true, txId: refund.id });
  });

  app.get('/balance/:userId', authenticate, (req, res) => {
    if (req.user.id !== req.params.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    if (!Object.prototype.hasOwnProperty.call(balances, req.params.userId)) {
      return res.status(404).json({ error: 'Unknown user' });
    }
    res.json({ balance: balances[req.params.userId] });
  });

  app.locals.balances = balances;
  app.locals.transactions = transactions;
  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Secure API running on port ${PORT}`);
    console.log('Endpoints: POST /login, POST /payments, POST /refunds, GET /balance/:userId');
  });
}

module.exports = { createApp, isPositiveAmount, TOKEN_ALG };
