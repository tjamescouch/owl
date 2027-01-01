import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { randomBytes } from 'crypto';

const app = express();
app.use(cors());
app.use(express.json());

const polls = new Map();
const subscribers = new Map(); // pollId -> Set of WebSocket clients
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

const broadcast = (pollId, poll) => {
  const clients = subscribers.get(pollId);
  if (!clients) return;
  const message = JSON.stringify({ type: 'update', poll });
  clients.forEach(ws => {
    if (ws.readyState === 1) ws.send(message);
  });
};

const genId = () => {
  for (;;) {
    const bytes = randomBytes(6);
    let id = '';
    for (const b of bytes) id += ID_ALPHABET[b % 36];
    if (!polls.has(id)) return id;
  }
};

function validOptions(options) {
  return Array.isArray(options)
    && options.length >= 2
    && options.length <= 6
    && options.every((text) => typeof text === 'string' && text.trim());
}

app.post('/polls', (req, res) => {
  const { question, options } = req.body || {};

  if (typeof question !== 'string' || !question.trim() || !validOptions(options)) {
    return res.status(400).json({ error: 'Need question and 2-6 non-empty options' });
  }

  const id = genId();
  const poll = {
    id,
    question: question.trim(),
    options: options.map(text => ({ text: text.trim(), votes: 0 })),
    createdAt: new Date().toISOString(),
  };

  polls.set(id, poll);
  res.json(poll);
});

app.get('/polls/recent', (req, res) => {
  const recent = [...polls.values()]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10);
  res.json(recent);
});

app.get('/polls/:id', (req, res) => {
  const poll = polls.get(req.params.id);
  if (!poll) return res.status(404).json({ error: 'Not found' });
  res.json(poll);
});

app.post('/polls/:id/vote', (req, res) => {
  const poll = polls.get(req.params.id);
  if (!poll) return res.status(404).json({ error: 'Not found' });

  const { option } = req.body || {};
  if (typeof option !== 'number' || !Number.isInteger(option) || option < 0 || option >= poll.options.length) {
    return res.status(400).json({ error: 'Invalid option' });
  }

  poll.options[option].votes++;
  broadcast(req.params.id, poll);
  res.json(poll);
});

const PORT = Number(process.env.POLL_PORT) || 4010;
const server = createServer(app);
const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
  const match = req.url.match(/^\/polls\/([a-z0-9]+)\/stream$/);
  if (!match) {
    ws.close(1008, 'Invalid path');
    return;
  }

  const pollId = match[1];
  const poll = polls.get(pollId);
  if (!poll) {
    ws.close(1008, 'Poll not found');
    return;
  }

  if (!subscribers.has(pollId)) {
    subscribers.set(pollId, new Set());
  }
  subscribers.get(pollId).add(ws);

  ws.send(JSON.stringify({ type: 'init', poll }));

  ws.on('close', () => {
    const clients = subscribers.get(pollId);
    if (clients) {
      clients.delete(ws);
      if (clients.size === 0) subscribers.delete(pollId);
    }
  });
});

if (process.env.POLL_NO_LISTEN !== '1') {
  server.listen(PORT, () => {
    console.log(`Poll API ready at http://localhost:${PORT}`);
    console.log('WebSocket streams at ws://localhost:4010/polls/:id/stream');
  });
}

export { app, server, genId, validOptions };
