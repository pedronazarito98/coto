import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

export const BACKLOG_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['backlog', 'add'],
    summary: 'Queue a small task to run on leftover quota',
    usage: 'orca backlog add --repo <selector> --prompt <text> [--priority <n>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'repo', 'prompt', 'priority'],
    notes: [
      'Each item runs in a fresh worktree and ends in a draft pull request.',
      'Items run only while the backlog is on in Settings › Automations, when the usage window is about to reset with quota left or during the night hours set there.',
      'Higher --priority runs first; items with the same priority run oldest first.'
    ],
    examples: ['orca backlog add --repo name:coto --prompt "Fix the typo in README" --json']
  },
  {
    path: ['backlog', 'list'],
    summary: 'List backlog items and what happened to them',
    usage: 'orca backlog list [--json]',
    allowedFlags: [...GLOBAL_FLAGS]
  },
  {
    path: ['backlog', 'remove'],
    summary: 'Remove a backlog item',
    usage: 'orca backlog remove --id <itemId> [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'id']
  }
]
