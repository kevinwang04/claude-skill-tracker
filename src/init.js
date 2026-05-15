const fs = require('fs');
const path = require('path');
const os = require('os');

const LOG_FILE = path.join(os.homedir(), '.claude', 'skill-usage.jsonl');
const SETTINGS_FILE = path.join(os.homedir(), '.claude', 'settings.json');

function getHookScriptPath() {
  return path.join(__dirname, '..', 'hooks', 'track-skill.sh');
}

function createHookEntry() {
  const scriptPath = getHookScriptPath();
  return {
    matcher: 'Skill',
    hooks: [
      {
        type: 'command',
        command: scriptPath,
      },
    ],
  };
}

function init() {
  const hookScript = getHookScriptPath();

  // Ensure hook script is executable
  try {
    fs.chmodSync(hookScript, '755');
  } catch {
    // non-fatal
  }

  // Ensure log file exists
  if (!fs.existsSync(LOG_FILE)) {
    fs.writeFileSync(LOG_FILE, '', 'utf8');
    console.log(`Created ${LOG_FILE}`);
  }

  // Read settings
  let settings = {};
  if (fs.existsSync(SETTINGS_FILE)) {
    try {
      settings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    } catch {
      console.error('Error: failed to parse settings.json');
      process.exit(1);
    }
  }

  // Add hooks section
  if (!settings.hooks) {
    settings.hooks = {};
  }
  if (!settings.hooks.PostToolUse) {
    settings.hooks.PostToolUse = [];
  }

  // Check if Skill hook already exists
  const existing = settings.hooks.PostToolUse.find((h) => h.matcher === 'Skill');
  if (existing) {
    console.log('Skill hook already registered. Updating command path...');
    existing.hooks = [{ type: 'command', command: hookScript }];
  } else {
    settings.hooks.PostToolUse.push(createHookEntry());
    console.log('Registered Skill tracking hook.');
  }

  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2) + '\n', 'utf8');
  console.log(`Hook script: ${hookScript}`);
  console.log(`Log file:    ${LOG_FILE}`);
  console.log('Done. Skill usage will be tracked from now on.');
}

function uninit() {
  if (!fs.existsSync(SETTINGS_FILE)) {
    console.log('No settings.json found. Nothing to do.');
    return;
  }

  let settings;
  try {
    settings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
  } catch {
    console.error('Error: failed to parse settings.json');
    process.exit(1);
  }

  if (!settings.hooks?.PostToolUse) {
    console.log('No PostToolUse hooks found. Nothing to remove.');
    return;
  }

  const before = settings.hooks.PostToolUse.length;
  settings.hooks.PostToolUse = settings.hooks.PostToolUse.filter(
    (h) => h.matcher !== 'Skill'
  );

  if (settings.hooks.PostToolUse.length === 0) {
    delete settings.hooks.PostToolUse;
  }
  if (Object.keys(settings.hooks).length === 0) {
    delete settings.hooks;
  }

  if (before === (settings.hooks?.PostToolUse?.length ?? 0)) {
    console.log('No Skill tracking hook found.');
    return;
  }

  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2) + '\n', 'utf8');
  console.log('Removed Skill tracking hook from settings.json.');
  console.log(`Log file preserved: ${LOG_FILE}`);
}

module.exports = { init, uninit, LOG_FILE, SETTINGS_FILE };
