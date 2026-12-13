# AGENTS.md — Meanwhile (`gearbox`)

Shared rules for Claude Code, Codex, Antigravity, and other agents.

- **Tier:** `tier2` (personal static GitHub Pages PWA). GitHub auto-merge is enabled — once CI passes on a PR, GitHub can merge and deploy automatically.
- **Public repo:** Keep personal facts out of this repo.
- **Verification:** Run `npm test` (`node --test`) and ensure exit 0 before pushing.
- **Branching:** Work in an isolated git worktree on an agent-prefixed branch (`claude/`, `codex/`, `agy/`) and open a Pull Request.
