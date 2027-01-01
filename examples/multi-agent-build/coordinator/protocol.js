const COMPONENT = '([a-z0-9]+(?:-[a-z0-9]+)*)';

export function stripMarkdown(content) {
  return String(content || '').replace(/\*\*/g, '').replace(/\*/g, '').trim();
}

export function matchCommand(content) {
  const text = stripMarkdown(content);
  const claim = text.match(new RegExp(`^CLAIM\\s+${COMPONENT}$`, 'i'));
  if (claim) return { type: 'CLAIM', component: claim[1] };
  const ready = text.match(new RegExp(`^READY\\s+${COMPONENT}(?:\\s+(\\S+))?$`, 'i'));
  if (ready) return { type: 'READY', component: ready[1], branch: ready[2] || null };
  const blocked = text.match(new RegExp(`^BLOCKED\\s+${COMPONENT}(?:\\s+${COMPONENT})?$`, 'i'));
  if (blocked) return { type: 'BLOCKED', component: blocked[1], dep: blocked[2] || null };
  const fail = text.match(new RegExp(`^FAIL\\s+${COMPONENT}(?:\\s+(.+))?$`, 'i'));
  if (fail) return { type: 'FAIL', component: fail[1], reason: fail[2] || 'unknown' };
  const audit = text.match(new RegExp(`^AUDIT\\s+${COMPONENT}\\s+(PASS|FAIL)(?:\\s+(.+))?$`, 'i'));
  if (audit) return { type: 'AUDIT', component: audit[1], result: audit[2].toUpperCase(), details: audit[3] || '' };
  return null;
}

export function parseDependencies(content) {
  const deps = [];
  const add = (name) => {
    if (name && !deps.includes(name)) deps.push(name);
  };

  const dependsMatch = content.match(/depends\s+on[:\s]*\n([\s\S]*?)(?=\n\n|\n##|\n#|$)/i);
  const blocks = [];
  if (dependsMatch) blocks.push(dependsMatch[1]);
  const interfacesMatch = content.match(/##\s*interfaces[\s\S]*?depends\s+on[:\s]*([\s\S]*?)(?=\n\n|\n##|$)/i);
  if (interfacesMatch) blocks.push(interfacesMatch[1]);

  for (const block of blocks) {
    for (const line of block.split('\n')) {
      const lineLink = /\[[^\]]+\]\((?:\.\/)?(?:components\/)?([a-z0-9-]+)\.md\)/gi;
      let match;
      while ((match = lineLink.exec(line))) add(match[1]);
      const bare = line.match(/^\s*-\s*`?([a-z0-9]+(?:-[a-z0-9]+)*)`?(?:\s|$)/i);
      if (bare) add(bare[1].toLowerCase());
    }
  }
  return deps;
}
