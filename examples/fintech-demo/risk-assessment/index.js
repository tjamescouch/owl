const express = require('express');
const { calculateVaR, assess } = require('./var');

const PORT = Number(process.env.PORT) || 3002;
const portfolio = [1000, -200, 500, 300, -100]; // Returns

function createApp() {
  const app = express();
  app.use(express.json());

  app.post('/assess', (req, res) => {
    try {
      const returns = req.body && req.body.returns !== undefined ? req.body.returns : portfolio;
      const confidence = req.body && req.body.confidence !== undefined ? req.body.confidence : 0.99;
      res.json(assess(returns, confidence));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/reports/:id', (req, res) => {
    if (req.params.id !== 'latest') {
      return res.status(404).json({ error: 'Report not found' });
    }
    res.json({ id: 'latest', ...assess(portfolio, 0.99) });
  });

  return app;
}

if (require.main === module) {
  if (process.argv[2] === 'assess') {
    const report = assess(portfolio, 0.99);
    console.log(JSON.stringify(report, null, 2));
    process.exit(0);
  }

  createApp().listen(PORT, () => {
    console.log(`Risk Assessment on port ${PORT}`);
  });
}

module.exports = { createApp, calculateVaR, assess, portfolio };
