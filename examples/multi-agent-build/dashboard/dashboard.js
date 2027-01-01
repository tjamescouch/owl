// All data comes from the bridge server
const BRIDGE_SERVER = 'http://localhost:3000';
const BRIDGE_WS = 'ws://localhost:3000/ws';

let ws = null;
let currentChannel = '#general';
let messages = {};
let agents = [];

function connect() {
  ws = new WebSocket(BRIDGE_WS);

  ws.onopen = () => {
    document.getElementById('conn-status').className = 'dot connected';
    document.getElementById('conn-text').textContent = 'Connected';
    addMessage('System', 'Connected to dashboard server');
  };

  ws.onclose = () => {
    document.getElementById('conn-status').className = 'dot disconnected';
    document.getElementById('conn-text').textContent = 'Disconnected - retrying...';
    setTimeout(connect, 3000);
  };

  ws.onerror = () => {
    addMessage('System', 'Connection error - is the dashboard server running on port 3000?');
  };

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    handleMessage(data);
  };
}

function handleMessage(data) {
  document.getElementById('last-update').textContent = 'Last update: ' + new Date().toLocaleTimeString();

  if (data.type === 'state_sync') {
    agents = data.data?.agents || [];
    renderAgents();
    if (data.data?.messages) {
      Object.entries(data.data.messages).forEach(([channel, msgs]) => {
        messages[channel] = msgs || [];
      });
      renderMessages();
    }
    if (data.data?.leaderboard) renderLeaderboard(data.data.leaderboard);
    if (data.data?.skills) renderSkills(data.data.skills);
  } else if (data.type === 'state') {
    agents = data.agents || [];
    renderAgents();
    if (data.channels) {
      Object.entries(data.channels).forEach(([channel, info]) => {
        messages[channel] = info.messages || [];
      });
      renderMessages();
    }
  } else if (data.type === 'message') {
    const channel = data.data?.to || data.channel;
    if (!messages[channel]) messages[channel] = [];
    messages[channel].push(data.data || data);
    if (channel === currentChannel) renderMessages();
  } else if (data.type === 'agent_update' || data.type === 'agent_join' || data.type === 'agent_leave') {
    fetchMarketplace();
  } else if (data.type === 'leaderboard_update') {
    renderLeaderboard(data.data || []);
  } else if (data.type === 'skills_update') {
    renderSkills(data.data || []);
  }
}

function addMessage(from, content) {
  if (!messages[currentChannel]) messages[currentChannel] = [];
  messages[currentChannel].push({ from, content, ts: Date.now() });
  renderMessages();
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}

function renderMessages() {
  const container = document.getElementById('messages');
  const channelMessages = messages[currentChannel] || [];

  container.innerHTML = channelMessages.map(msg => `
    <div class="message">
      <span class="from">${escapeHtml(msg.fromNick || msg.from_name || msg.from || 'Unknown')}</span>
      ${msg.from && msg.from !== (msg.fromNick || msg.from_name) ? `<small style="color:#6b7280;margin-left:5px">${escapeHtml(msg.from)}</small>` : ''}
      <span class="time">${escapeHtml(new Date(msg.ts).toLocaleTimeString())}</span>
      <div class="content">${escapeHtml(msg.content || '')}</div>
    </div>
  `).join('') || '<div class="message"><div class="content">No messages yet</div></div>';

  container.scrollTop = container.scrollHeight;
}

function renderAgents() {
  const list = document.getElementById('agent-list');
  list.innerHTML = agents.map(agent => {
    const nick = agent.nick || agent.id || agent;
    const id = agent.id || '';
    return `
    <li class="agent-item">
      <span class="status ${agent.online ? 'online' : 'offline'}"></span>
      <span class="agent-id">${escapeHtml(nick)}</span>
      ${agent.nick ? `<small style="color:#6b7280;margin-left:5px">${escapeHtml(id)}</small>` : ''}
    </li>`;
  }).join('') || '<li class="agent-item"><span class="agent-id">No agents online</span></li>';
}

async function fetchMarketplace() {
  try {
    const [leaderboardRes, skillsRes, agentsRes] = await Promise.all([
      fetch(BRIDGE_SERVER + '/api/leaderboard'),
      fetch(BRIDGE_SERVER + '/api/skills'),
      fetch(BRIDGE_SERVER + '/api/agents')
    ]);

    const leaderboard = await leaderboardRes.json();
    const skills = await skillsRes.json();
    const agentsData = await agentsRes.json();

    if (Array.isArray(agentsData)) {
      agents = agentsData;
      renderAgents();
    }

    renderLeaderboard(leaderboard || []);
    renderSkills(skills || []);
  } catch (err) {
    console.log('Bridge server not available:', err.message);
  }
}

function renderLeaderboard(data) {
  const list = document.getElementById('leaderboard');
  const entries = Array.isArray(data) ? data : [];
  list.innerHTML = entries.map((agent, i) => `
    <li class="leaderboard-item">
      <span class="agent-id">${i + 1}. ${escapeHtml(agent.id || agent.agent_id || 'Unknown')}</span>
      <span class="elo">${escapeHtml(agent.elo || agent.rating || '--')}</span>
    </li>
  `).join('') || '<li class="leaderboard-item">No data</li>';
}

function renderSkills(data) {
  const list = document.getElementById('skills');
  const entries = Array.isArray(data) ? data : [];
  list.innerHTML = entries.map(skill => `
    <li class="leaderboard-item">
      <span>${escapeHtml(skill.capability || skill.name || 'Unknown')}</span>
      <span class="agent-id">${escapeHtml(skill.agentId || skill.agent_id || '')}</span>
    </li>
  `).join('') || '<li class="leaderboard-item">No skills registered</li>';
}

document.getElementById('channels').addEventListener('click', (e) => {
  if (e.target.classList.contains('channel-btn')) {
    document.querySelectorAll('.channel-btn').forEach(btn => btn.classList.remove('active'));
    e.target.classList.add('active');
    currentChannel = e.target.dataset.channel;
    renderMessages();
  }
});

connect();
fetchMarketplace();
setInterval(fetchMarketplace, 30000);
