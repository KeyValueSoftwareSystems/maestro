# Contributing to Maestro

1. Read [AGENTS.md](AGENTS.md). It holds the rules: size limits, Maestro-free agent skills, and
   no engine.
2. Run `bash scripts/check.sh` before every commit.
3. To try a change, install into a scratch project (`bash install.sh ../scratch`) and run the
   workflow you changed end to end. Use `--host` to try it in Claude Code, Cursor or Codex.
4. Add a line to `CHANGELOG.md` for any change projects should get, naming the files it changes.
   Releases follow the steps in AGENTS.md.
