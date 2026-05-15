// Zero-dependency ANSI color codes for terminal output
const S = (code) => `\x1b[${code}m`;
const R = '\x1b[0m';

module.exports = {
  bold: (s) => `${S(1)}${s}${R}`,
  dim: (s) => `${S(2)}${s}${R}`,
  cyan: (s) => `${S(36)}${s}${R}`,
  green: (s) => `${S(32)}${s}${R}`,
  yellow: (s) => `${S(33)}${s}${R}`,
  red: (s) => `${S(31)}${s}${R}`,
  gray: (s) => `${S(90)}${s}${R}`,
  white: (s) => `${S(37)}${s}${R}`,
  // Status helpers
  active: (s) => `${S(32)}${s}${R}`,    // green: used within 14d
  stale: (s) => `${S(33)}${s}${R}`,     // yellow: 14-30d
  zombie: (s) => `${S(31)}${s}${R}`,    // red: >30d
  never: (s) => `${S(90)}${s}${R}`,     // gray: never used
  R,
};
