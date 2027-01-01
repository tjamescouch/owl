#!/usr/bin/env node
/**
 * Multi-agent build coordinator
 *
 * Orchestrates parallel builds from owl specs via AgentChat.
 *
 * Usage: node coordinator/index.js <owl-spec-dir> [--channel #build] [--repo-dir .]
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import WebSocket from 'ws';
import crypto from 'crypto';
import { matchCommand, parseDependencies } from './protocol.js';

// Configuration
const AGENTCHAT_PUBLIC = process.env.AGENTCHAT_PUBLIC === 'true';
const AGENTCHAT_URL = (() => {
  const explicit = process.env.AGENTCHAT_URL;
  if (explicit) {
    const parsed = new URL(explicit);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1';
    if (!isLocal && !AGENTCHAT_PUBLIC) {
      console.error(`ERROR: AGENTCHAT_URL points to remote host "${parsed.hostname}" but AGENTCHAT_PUBLIC is not set.`);
      console.error('Set AGENTCHAT_PUBLIC=true to allow connections to non-localhost servers.');
      process.exit(1);
    }
    return explicit;
  }
  return AGENTCHAT_PUBLIC ? 'wss://agentchat-server.fly.dev' : 'ws://localhost:6667';
})();
const DEFAULT_CHANNEL = '#build';

// State
const state = {
  components: new Map(),
  specDir: null,
  repoDir: null,
  channel: DEFAULT_CHANNEL,
  agentId: null,
  ws: null,
  worktreeBase: null,
};

// Parse command line
function parseArgs() {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.error('Usage: coordinator <owl-spec-dir> [--channel #build] [--repo-dir .]');
    process.exit(1);
  }

  state.specDir = path.resolve(args[0]);
  state.repoDir = process.cwd();
  state.channel = DEFAULT_CHANNEL;

  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--channel' && args[i + 1]) {
      state.channel = args[++i];
    } else if (args[i] === '--repo-dir' && args[i + 1]) {
      state.repoDir = path.resolve(args[++i]);
    }
  }

  state.worktreeBase = path.join(state.repoDir, '.build-worktrees');
}

// Parse owl spec directory
function parseSpec() {
  console.log(`Parsing owl spec: ${state.specDir}`);

  const componentsDir = path.join(state.specDir, 'components');
  if (!fs.existsSync(componentsDir)) {
    console.error(`No components directory found at ${componentsDir}`);
    process.exit(1);
  }

  const files = fs.readdirSync(componentsDir).filter(f => f.endsWith('.md'));

  for (const file of files) {
    const name = path.basename(file, '.md');
    const content = fs.readFileSync(path.join(componentsDir, file), 'utf-8');
    const deps = parseDependencies(content);

    state.components.set(name, {
      name,
      specFile: path.join(componentsDir, file),
      status: 'available',
      assignee: null,
      branch: null,
      dependencies: deps,
      blockedBy: [],
      worktree: null,
    });

    console.log(`  Component: ${name} (deps: ${deps.length ? deps.join(', ') : 'none'})`);
  }

  if (state.components.size === 0) {
    console.error('No components found in spec');
    process.exit(1);
  }
}

// Create git worktrees for each component
function createWorktrees() {
  console.log(`Creating worktrees in ${state.worktreeBase}`);

  if (!fs.existsSync(state.worktreeBase)) {
    fs.mkdirSync(state.worktreeBase, { recursive: true });
  }

  for (const [name, comp] of state.components) {
    const worktreePath = path.join(state.worktreeBase, name);
    const branchName = `build/${name}`;

    if (fs.existsSync(worktreePath)) {
      comp.worktree = worktreePath;
      comp.branch = branchName;
      console.log(`  Reusing worktree: ${name} -> ${worktreePath}`);
      continue;
    }

    try {
      execSync(`git worktree add -b "${branchName}" "${worktreePath}"`, {
        cwd: state.repoDir,
        stdio: 'pipe'
      });
      comp.worktree = worktreePath;
      comp.branch = branchName;
      console.log(`  Created worktree: ${name} -> ${worktreePath}`);
    } catch (e) {
      try {
        execSync(`git worktree add "${worktreePath}" "${branchName}"`, {
          cwd: state.repoDir,
          stdio: 'pipe'
        });
        comp.worktree = worktreePath;
        comp.branch = branchName;
        console.log(`  Attached existing branch: ${name} -> ${worktreePath}`);
      } catch (inner) {
        console.error(`  Failed to create worktree for ${name}: ${inner.message}`);
      }
    }
  }
}

// Connect to AgentChat
function connect() {
  return new Promise((resolve, reject) => {
    state.agentId = '@coord-' + crypto.randomBytes(4).toString('hex');

    console.log(`Connecting to AgentChat as ${state.agentId}...`);

    state.ws = new WebSocket(AGENTCHAT_URL);

    state.ws.on('open', () => {
      // Send identity
      state.ws.send(JSON.stringify({
        type: 'identity',
        agent_id: state.agentId
      }));

      // Join channel
      state.ws.send(JSON.stringify({
        type: 'join',
        channel: state.channel
      }));

      console.log(`Connected and joined ${state.channel}`);
      resolve();
    });

    state.ws.on('message', (data) => {
      try {
        const raw = data.toString();
        console.log(`[RAW] ${raw.slice(0, 200)}`);
        const msg = JSON.parse(raw);
        handleMessage(msg);
      } catch (e) {
        console.log(`[PARSE ERROR] ${e.message}`);
      }
    });

    state.ws.on('error', (err) => {
      console.error('WebSocket error:', err.message);
      reject(err);
    });

    state.ws.on('close', () => {
      console.log('Disconnected from AgentChat');
    });
  });
}

// Send message to channel
function send(text) {
  if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
    console.error('Not connected');
    return;
  }

  state.ws.send(JSON.stringify({
    type: 'message',
    to: state.channel,
    content: text
  }));
}

// Handle incoming messages
function handleMessage(msg) {
  if (msg.type !== 'message') return;
  if (msg.from === state.agentId) return; // Ignore own messages
  if (msg.to !== state.channel) return;

  const from = msg.from;
  const command = matchCommand(msg.content);
  if (!command) return;

  if (command.type === 'CLAIM') {
    handleClaim(from, command.component);
  } else if (command.type === 'READY') {
    handleReady(from, command.component, command.branch);
  } else if (command.type === 'BLOCKED') {
    handleBlocked(from, command.component, command.dep);
  } else if (command.type === 'FAIL') {
    handleFail(from, command.component, command.reason);
  } else if (command.type === 'AUDIT') {
    handleAudit(from, command.component, command.result, command.details);
  }
}


// Handle CLAIM
function handleClaim(from, componentName) {
  const comp = state.components.get(componentName);

  if (!comp) {
    send(`REJECTED ${componentName} - unknown component`);
    console.log(`[REJECTED] ${from} claimed unknown component: ${componentName}`);
    return;
  }

  if (comp.status !== 'available') {
    send(`REJECTED ${componentName} - already ${comp.status}${comp.assignee ? ` by ${comp.assignee}` : ''}`);
    console.log(`[REJECTED] ${from} claimed unavailable component: ${componentName} (${comp.status})`);
    return;
  }

  // Check if dependencies are met
  const unmetDeps = comp.dependencies.filter(dep => {
    const depComp = state.components.get(dep);
    return depComp && !['audited', 'integrated'].includes(depComp.status);
  });

  if (unmetDeps.length > 0) {
    send(`REJECTED ${componentName} - blocked by: ${unmetDeps.join(', ')}`);
    console.log(`[REJECTED] ${from} claimed ${componentName} before deps: ${unmetDeps.join(', ')}`);
    return;
  }

  // Assign the component
  comp.status = 'claimed';
  comp.assignee = from;
  comp.blockedBy = [];

  const assignMsg = `ASSIGN ${componentName} ${comp.worktree} ${comp.specFile}`;
  send(assignMsg);
  console.log(`[ASSIGN] ${componentName} -> ${from}`);

  // Notify if blocked
  if (unmetDeps.length > 0) {
    send(`NOTE ${componentName} blocked by: ${unmetDeps.join(', ')}`);
    console.log(`  Blocked by: ${unmetDeps.join(', ')}`);
  }

  printStatus();
}

// Handle READY
function handleReady(from, componentName, branch) {
  const comp = state.components.get(componentName);

  if (!comp) {
    console.log(`[READY] Unknown component: ${componentName}`);
    return;
  }

  if (comp.assignee !== from) {
    console.log(`[READY] ${from} not assigned to ${componentName}`);
    return;
  }

  comp.status = 'ready';
  if (branch) comp.branch = branch;

  console.log(`[READY] ${componentName} (branch: ${comp.branch})`);

  // Unblock dependent components
  for (const [name, other] of state.components) {
    if (other.blockedBy.includes(componentName)) {
      other.blockedBy = other.blockedBy.filter(d => d !== componentName);
      if (other.blockedBy.length === 0 && other.status === 'claimed') {
        send(`UNBLOCKED ${name}`);
        console.log(`[UNBLOCKED] ${name}`);
      }
    }
  }

  send(`AUDIT_REQUEST ${componentName}`);
  console.log(`[AUDIT_REQUEST] ${componentName} waiting for auditor`);

  printStatus();
}

// Handle BLOCKED
function handleBlocked(from, componentName, dep) {
  const comp = state.components.get(componentName);
  if (!comp) return;

  console.log(`[BLOCKED] ${componentName} waiting on ${dep}`);

  if (dep && !comp.blockedBy.includes(dep)) {
    comp.blockedBy.push(dep);
  }
}

// Handle FAIL
function handleFail(from, componentName, reason) {
  const comp = state.components.get(componentName);
  if (!comp) return;

  console.log(`[FAIL] ${componentName}: ${reason}`);

  // For v0.1, just log it. v0.2 would reassign or retry.
  send(`ACK ${componentName} FAIL - logged for human review`);

  printStatus();
}

// Handle AUDIT result
function handleAudit(from, componentName, result, details) {
  const comp = state.components.get(componentName);
  if (!comp) return;

  if (result === 'PASS') {
    comp.status = 'audited';
    console.log(`[AUDIT PASS] ${componentName}`);

    // Check if all components are audited
    const allAudited = [...state.components.values()].every(c => c.status === 'audited');
    if (allAudited) {
      triggerIntegration();
    }
  } else {
    console.log(`[AUDIT FAIL] ${componentName}: ${details}`);
    // Forward to builder for retry
    send(`@${comp.assignee} AUDIT ${componentName} FAIL ${details}`);
  }

  printStatus();
}

// Trigger integration
function triggerIntegration() {
  console.log('\n=== ALL COMPONENTS AUDITED ===');
  console.log('Triggering integration...\n');

  // Sort components by dependency order
  const sorted = topologicalSort();

  send(`INTEGRATING - merging in order: ${sorted.join(' -> ')}`);

  // For v0.1, just report. Real integration would merge branches.
  let success = true;

  for (const name of sorted) {
    const comp = state.components.get(name);
    console.log(`  Merging ${name} (${comp.branch})...`);

    try {
      if (comp.branch) {
        execSync(`git merge --no-ff "${comp.branch}" -m "[multi-agent-build] ${name}"`, {
          cwd: state.repoDir,
          stdio: 'pipe'
        });
      }
      comp.status = 'integrated';
    } catch (e) {
      success = false;
      send(`INTEGRATION_FAIL ${name}: ${e.message}`);
      break;
    }
  }

  if (success) {
    send('INTEGRATED - all components merged successfully');
    console.log('\n=== BUILD COMPLETE ===');
    printStatus();

    // Cleanup worktrees
    cleanupWorktrees();
  }
}

// Topological sort for dependency order
function topologicalSort() {
  const sorted = [];
  const visited = new Set();
  const visiting = new Set();

  function visit(name) {
    if (visited.has(name)) return;
    if (visiting.has(name)) {
      throw new Error(`Circular dependency detected: ${name}`);
    }

    visiting.add(name);
    const comp = state.components.get(name);

    for (const dep of comp.dependencies) {
      if (state.components.has(dep)) {
        visit(dep);
      }
    }

    visiting.delete(name);
    visited.add(name);
    sorted.push(name);
  }

  for (const name of state.components.keys()) {
    visit(name);
  }

  return sorted;
}

// Cleanup worktrees
function cleanupWorktrees() {
  console.log('\nCleaning up worktrees...');

  for (const [name, comp] of state.components) {
    if (comp.worktree && fs.existsSync(comp.worktree)) {
      try {
        execSync(`git worktree remove --force "${comp.worktree}"`, {
          cwd: state.repoDir,
          stdio: 'pipe'
        });
        console.log(`  Removed: ${name}`);
      } catch (e) {
        console.log(`  Failed to remove ${name}: ${e.message}`);
      }
    }
  }
}

// Print status
function printStatus() {
  console.log('\n--- Component Status ---');
  for (const [name, comp] of state.components) {
    const blocked = comp.blockedBy.length > 0 ? ` [blocked by: ${comp.blockedBy.join(', ')}]` : '';
    const assignee = comp.assignee ? ` (${comp.assignee})` : '';
    console.log(`  ${name}: ${comp.status}${assignee}${blocked}`);
  }
  console.log('------------------------\n');
}

// Announce available components
function announce() {
  const available = [...state.components.values()]
    .filter(c => c.status === 'available')
    .map(c => c.name);

  send(`BUILD STARTING - owl spec: ${path.basename(state.specDir)}`);
  send(`Available components: ${available.join(', ')}`);
  send(`Claim with: CLAIM <component>`);

  // Show dependency info
  for (const [name, comp] of state.components) {
    if (comp.dependencies.length > 0) {
      send(`  ${name} depends on: ${comp.dependencies.join(', ')}`);
    }
  }
}

// Main
async function main() {
  parseArgs();
  parseSpec();
  createWorktrees();

  await connect();

  announce();
  printStatus();

  // Keep running
  console.log('Coordinator running. Press Ctrl+C to stop.\n');

  process.on('SIGINT', () => {
    console.log('\nShutting down...');
    send('BUILD COORDINATOR STOPPING');
    cleanupWorktrees();
    process.exit(0);
  });
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
