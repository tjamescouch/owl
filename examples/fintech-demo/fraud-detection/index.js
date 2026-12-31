const express = require('express');
const bodyParser = require('body-parser');

const PORT = Number(process.env.PORT) || 3001;
const THRESHOLD = 0.7;

function calculateRisk(tx = {}) {
  let risk = 0;
  const amount = typeof tx.amount === 'number' ? tx.amount : Number(tx.amount);
  if (Number.isFinite(amount) && amount > 1000) risk += 0.4;
  if (typeof tx.location === 'string' && tx.location !== 'US') risk += 0.3;
  if (tx.device === 'new') risk += 0.3;
  return Math.min(1, risk);
}

function createApp() {
  const app = express();
  const alerts = [];
  app.use(bodyParser.json());

  app.post('/transaction', (req, res) => {
    const tx = req.body || {};
    const risk = calculateRisk(tx);
    const alert = risk > THRESHOLD;

    if (alert) {
      alerts.push({ id: alerts.length + 1, tx, risk, status: 'pending' });
    }

    res.json({
      risk,
      alert,
      blocked: alert,
      message: alert ? 'Blocked for review' : 'Approved',
    });
  });

  app.get('/alerts', (req, res) => {
    res.json(alerts);
  });

  app.post('/feedback', (req, res) => {
    const { id, outcome } = req.body || {};
    const alert = alerts.find((item) => item.id === id);
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    alert.status = outcome === 'fraud' ? 'confirmed' : 'cleared';
    res.json(alert);
  });

  return app;
}

if (require.main === module) {
  createApp().listen(PORT, () => {
    console.log(`Fraud Detection running on port ${PORT}`);
  });
}

module.exports = { calculateRisk, createApp };
