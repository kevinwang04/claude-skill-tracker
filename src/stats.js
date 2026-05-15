const fs = require('fs');
const path = require('path');
const os = require('os');
const T = require('./theme');
const { discover } = require('./skills');

const LOG_FILE = path.join(os.homedir(), '.claude', 'skill-usage.jsonl');

// ── helpers ──────────────────────────────────────────────────────────

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function fmtDate(date) {
  return date instanceof Date ? date.toISOString().slice(0, 10) : date;
}

function daysSince(date) {
  return Math.floor((new Date() - date) / (1000 * 60 * 60 * 24));
}

function sp(n) {
  return ' '.repeat(Math.max(0, n));
}

function clip(s, len) {
  const str = String(s);
  return str.length > len ? str.slice(0, len - 1) + '…' : str.padEnd(len, ' ');
}

// ── data loading ─────────────────────────────────────────────────────

function loadUsage(opts = {}) {
  const cutoff = opts.days ? daysAgo(opts.days) : null;
  const projFilter = opts.project || null;
  const usage = new Map();

  if (fs.existsSync(LOG_FILE)) {
    const raw = fs.readFileSync(LOG_FILE, 'utf8').trim();
    if (raw) {
      for (const line of raw.split('\n')) {
        try {
          const rec = JSON.parse(line);
          const ts = new Date(rec.timestamp);
          if (cutoff && ts < cutoff) continue;
          if (projFilter && !(rec.project || '').includes(projFilter)) continue;

          if (!usage.has(rec.skill)) {
            usage.set(rec.skill, { count: 0, lastUsed: ts, projects: new Set() });
          }
          const u = usage.get(rec.skill);
          u.count++;
          if (ts > u.lastUsed) u.lastUsed = ts;
          if (rec.project) u.projects.add(path.basename(rec.project) || rec.project);
        } catch { /* skip */ }
      }
    }
  }
  return usage;
}

// ── status helpers ───────────────────────────────────────────────────

function statusInfo(u) {
  if (!u) return { label: 'never',  color: T.never, icon: '·' };
  const d = daysSince(u.lastUsed);
  if (d <= 14) return { label: 'active', color: T.active, icon: '●' };
  if (d <= 30) return { label: 'stale',  color: T.stale,  icon: '◐' };
  return          { label: 'zombie', color: T.zombie, icon: '○' };
}

// ── report builder ───────────────────────────────────────────────────

function buildRows(skills, usageMap) {
  const merged = [];
  const seen = new Set();

  for (const s of skills) {
    const u = usageMap.get(s.name);
    merged.push({
      name: s.name,
      count: u ? u.count : 0,
      lastUsed: u ? u.lastUsed : null,
      projects: u ? [...u.projects].join(', ') : '',
      status: statusInfo(u),
    });
    seen.add(s.name);
  }
  // Skills logged but not currently installed
  for (const [name, u] of usageMap) {
    if (!seen.has(name)) {
      merged.push({
        name: name + ' (removed)',
        count: u.count,
        lastUsed: u.lastUsed,
        projects: [...u.projects].join(', '),
        status: statusInfo(u),
      });
    }
  }

  // Sort: used (count desc) first, then unused (alpha)
  const used = merged.filter((s) => s.count > 0).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (a.lastUsed && b.lastUsed) return b.lastUsed - a.lastUsed;
    if (a.lastUsed) return -1;
    if (b.lastUsed) return 1;
    return a.name.localeCompare(b.name);
  });
  const unused = merged.filter((s) => s.count === 0).sort((a, b) => a.name.localeCompare(b.name));

  return { used, unused, all: [...used, ...unused] };
}

function renderTable(rows, startRank, W, colW) {
  const lines = [];

  // Column header
  const hdr = [
    clip('Rank', colW[0]),
    clip('Skill', colW[1]),
    clip('Count', colW[2]),
    clip('Last Used', colW[3]),
    clip('Status', colW[4]),
    clip('Projects', colW[5]),
  ];
  lines.push(
    T.cyan('│') + ' ' +
    hdr.map((h) => T.dim(h)).join('  ') +
    sp(W - hdr.join('  ').length) + T.cyan('│')
  );
  // separator
  const sepParts = colW.map((w) => T.gray('─'.repeat(w)));
  lines.push(
    T.cyan('│') + ' ' +
    sepParts.join('  ') +
    sp(W - sepParts.join('  ').length) + T.cyan('│')
  );

  for (let i = 0; i < rows.length; i++) {
    const s = rows[i];
    const rank = String(startRank + i + 1) + '.';

    const cols = [
      clip(rank, colW[0]),
      clip(s.name, colW[1]),
      clip(String(s.count), colW[2]),
      clip(s.lastUsed ? fmtDate(s.lastUsed) : 'Never', colW[3]),
      clip(s.status.label, colW[4]),
      clip(s.projects.slice(0, 28), colW[5]),
    ];

    const colorFns = [
      T.gray,
      s.status.label === 'never' ? T.never : null,
      null,
      s.status.label === 'never' ? T.never : null,
      s.status.color,
      T.gray,
    ];

    const parts = cols.map((c, j) => (colorFns[j] ? colorFns[j](c) : c));
    lines.push(
      T.cyan('│') + ' ' +
      parts.join('  ') +
      sp(W - cols.join('  ').length) + T.cyan('│')
    );
  }

  return lines;
}

function buildReport({ allSkills, usageMap }, opts = {}) {
  const now = new Date();
  const { used, unused, all } = buildRows(allSkills, usageMap);

  // Column widths (minimal, then expand to fit data)
  const colW = [6, 20, 6, 10, 8, 20];
  for (const s of all) {
    colW[0] = Math.max(colW[0], String(all.length).length + 2); // " 12."
    colW[1] = Math.max(colW[1], s.name.length);
    colW[2] = Math.max(colW[2], String(s.count).length);
    colW[3] = Math.max(colW[3], s.lastUsed ? 10 : 5);
    colW[4] = Math.max(colW[4], s.status.label.length);
    colW[5] = Math.max(colW[5], Math.min(s.projects.length, 28));
  }
  const W = colW.reduce((a, b) => a + b, 0) + (colW.length - 1) * 2; // gaps between cols

  const lines = [];
  const outerW = W + 2; // left/right padding inside border

  // ── Top border & title ──
  lines.push(T.cyan('┌' + '─'.repeat(outerW) + '┐'));

  const filterParts = [];
  if (opts.days) filterParts.push(`last ${opts.days}d`);
  if (opts.project) filterParts.push(`project "${opts.project}"`);
  filterParts.push(`${all.length} skills`);
  const titleLine = `Skill Usage Report — ${fmtDate(now)} · ${filterParts.join(' · ')}`;
  const clippedTitle = titleLine.slice(0, outerW - 2);
  lines.push(T.cyan('│') + ' ' + T.bold(clippedTitle) + sp(outerW - clippedTitle.length - 1) + T.cyan('│'));

  // ── Summary strip ──
  const summaryIcons = [];
  if (used.filter((s) => s.status.label === 'active').length)
    summaryIcons.push(T.active('● active'));
  if (used.filter((s) => s.status.label === 'stale').length)
    summaryIcons.push(T.stale('◐ stale'));
  if (used.filter((s) => s.status.label === 'zombie').length)
    summaryIcons.push(T.zombie('○ zombie'));
  if (unused.length)
    summaryIcons.push(T.never('· unused'));
  const totalCalls = all.reduce((s, m) => s + m.count, 0);
  const summaryLine = `${totalCalls} total calls  ` + summaryIcons.join('  ');
  lines.push(T.cyan('│') + '  ' + summaryLine + sp(outerW - summaryLine.length - 2) + T.cyan('│'));
  lines.push(T.cyan('├' + '─'.repeat(outerW) + '┤'));

  // ── Used skills section ──
  if (used.length > 0) {
    lines.push(T.cyan('│') + sp(outerW) + T.cyan('│'));
    lines.push(T.cyan('│') + '  ' + T.bold('🔥  Used Skills') + sp(outerW - 15) + T.cyan('│'));
    lines.push(T.cyan('│') + sp(outerW) + T.cyan('│'));
    lines.push(...renderTable(used, 0, W, colW));
    lines.push(T.cyan('│') + sp(outerW) + T.cyan('│'));

    // If many used skills, show a compact summary of top 3
    if (used.length >= 8) {
      const top3 = used.slice(0, 3).map((s) => s.name).join(', ');
      const rest = used.length - 3;
      const note = `Top: ${top3} + ${rest} more`;
      lines.push(T.cyan('│') + '  ' + T.gray(note) + sp(outerW - note.length - 2) + T.cyan('│'));
      lines.push(T.cyan('│') + sp(outerW) + T.cyan('│'));
    }
  }

  // ── Unused skills section ──
  if (unused.length > 0) {
    lines.push(T.cyan('│') + sp(outerW) + T.cyan('│'));
    const unusedTitle = `💤  Never Used (${unused.length} skills)`;
    lines.push(T.cyan('│') + '  ' + T.bold(unusedTitle) + sp(outerW - unusedTitle.length - 2) + T.cyan('│'));
    lines.push(T.cyan('│') + sp(outerW) + T.cyan('│'));

    // For unused skills, show compact 2-column grid to save space
    const cols = 2;
    const rows = Math.ceil(unused.length / cols);
    const maxNameW = Math.max(...unused.map((s) => s.name.length));
    const cellW = maxNameW + 4;

    for (let r = 0; r < rows; r++) {
      let line = '';
      for (let c = 0; c < cols; c++) {
        const idx = r + c * rows; // fill down then across
        if (idx < unused.length) {
          line += T.never('· ' + unused[idx].name.padEnd(maxNameW, ' '));
          line += '  ';
        }
      }
      lines.push(T.cyan('│') + '  ' + line + sp(outerW - line.length - 2) + T.cyan('│'));
    }
    lines.push(T.cyan('│') + sp(outerW) + T.cyan('│'));
  }

  // ── Footer ──
  const footerLine = `${totalCalls} total calls · ${all.length} skills · ${used.length} used · ${unused.length} never touched`;
  lines.push(T.cyan('│') + '  ' + T.gray(footerLine) + sp(outerW - footerLine.length - 2) + T.cyan('│'));
  lines.push(T.cyan('└' + '─'.repeat(outerW) + '┘'));

  return lines.join('\n');
}

// ── entry ────────────────────────────────────────────────────────────

function stats(opts = {}) {
  const allSkills = discover();
  const usageMap = loadUsage(opts);

  if (allSkills.length === 0 && usageMap.size === 0) {
    console.log(T.gray('No skills installed and no usage data yet.'));
    console.log('Run ' + T.bold('skill-tracker init') + ' first, then use some skills.');
    return;
  }

  const report = buildReport({ allSkills, usageMap }, opts);
  console.log(report);
}

function list(opts) {
  stats(opts);
}

module.exports = { stats, list, LOG_FILE };
