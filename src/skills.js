const fs = require('fs');
const path = require('path');
const os = require('os');

const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills');

function discover() {
  if (!fs.existsSync(SKILLS_DIR)) return [];

  const entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true });
  const skills = [];

  for (const entry of entries) {
    // Use statSync (follows symlinks) since some skills are symlinked
    const skillPath = path.join(SKILLS_DIR, entry.name);
    let st;
    try { st = fs.statSync(skillPath); } catch { continue; }
    if (!st.isDirectory()) continue;

    const mdPath = path.join(skillPath, 'SKILL.md');

    let description = '';
    if (fs.existsSync(mdPath)) {
      try {
        const content = fs.readFileSync(mdPath, 'utf8');
        // Extract first non-empty, non-heading line as description
        const lines = content.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed && !trimmed.startsWith('#') && !trimmed.startsWith('---')) {
            description = trimmed.slice(0, 80);
            break;
          }
        }
      } catch {
        // skip
      }
    }

    skills.push({ name: entry.name, description });
  }

  skills.sort((a, b) => a.name.localeCompare(b.name));
  return skills;
}

module.exports = { discover, SKILLS_DIR };
