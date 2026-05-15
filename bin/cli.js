#!/usr/bin/env node

const { init, uninit } = require('../src/init');
const { stats, list } = require('../src/stats');

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--days' || argv[i] === '-d') {
      args.days = parseInt(argv[++i], 10);
    } else if (argv[i] === '--project' || argv[i] === '-p') {
      args.project = argv[++i];
    } else if (argv[i] === '--help' || argv[i] === '-h') {
      args.help = true;
    } else {
      args._.push(argv[i]);
    }
  }
  return args;
}

function showHelp() {
  console.log(`
skill-tracker - Track Claude Code skill usage frequency

Usage:
  skill-tracker init              Register hook to start tracking
  skill-tracker uninit            Remove tracking hook
  skill-tracker stats [options]   Show usage report
  skill-tracker list [options]    Alias for stats

Options:
  -d, --days <n>     Filter to last n days (e.g. -d 30)
  -p, --project <s>  Filter by project name substring
  -h, --help         Show this help
`);
}

function main() {
  const args = parseArgs(process.argv);

  if (args.help || args._.length === 0) {
    showHelp();
    process.exit(0);
  }

  const cmd = args._[0];

  switch (cmd) {
    case 'init':
      init();
      break;
    case 'uninit':
      uninit();
      break;
    case 'stats':
    case 'list':
      stats({ days: args.days, project: args.project });
      break;
    default:
      console.error(`Unknown command: ${cmd}`);
      showHelp();
      process.exit(1);
  }
}

main();
