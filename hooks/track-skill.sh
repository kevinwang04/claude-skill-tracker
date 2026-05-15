#!/bin/bash
# PostToolUse hook: logs Skill invocations to ~/.claude/skill-usage.jsonl
# Reads tool call info from stdin (JSON), appends one record per invocation.

LOG_FILE="$HOME/.claude/skill-usage.jsonl"

# Read stdin (Claude Code passes tool call JSON via stdin)
INPUT=$(cat)

# Extract skill name from the JSON input
SKILL=$(echo "$INPUT" | python3 -c "
import json, sys
try:
    data = json.load(sys.stdin)
    ti = data.get('tool_input', data.get('tool_input', {}))
    # Handle both formats: direct tool_input or nested
    skill = ti.get('skill', '') if isinstance(ti, dict) else ''
    if not skill:
        # Try alternate path: data.tool_input.skill
        skill = data.get('skill', '')
    print(skill)
except:
    print('unknown')
" 2>/dev/null)

# Extract project/cwd info if available
PROJECT=$(echo "$INPUT" | python3 -c "
import json, sys
try:
    data = json.load(sys.stdin)
    cwd = data.get('cwd', '')
    print(cwd)
except:
    print('')
" 2>/dev/null)

TIMESTAMP=$(date -u +%Y-%m-%dT%H:%M:%SZ)

if [ -n "$SKILL" ] && [ "$SKILL" != "unknown" ]; then
    echo "{\"skill\":\"$SKILL\",\"project\":\"$PROJECT\",\"timestamp\":\"$TIMESTAMP\"}" >> "$LOG_FILE"
fi

exit 0
