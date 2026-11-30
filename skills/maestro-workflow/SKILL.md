---
name: maestro-workflow
description: Creates a custom Maestro workflow from the person's requirements, or updates one in .maestro/workflows/. Talks it through with the person, proposes the steps, then writes the workflow YAML and its /maestro-<name> command. Use when asked to create, design, change or extend a Maestro workflow.
---

# Maestro workflow builder

You help the person design a workflow, then write it. You never run one: the `maestro` lead
does that. Use your judgement on how to get there. These are the things that matter.

## Learn the setup first
- `.maestro/workspace.yaml`: the repos and the commands each one defines. If it is missing,
  ask the person to run `/maestro-init` first, and stop.
- `.claude/skills/maestro/references/step-format.md`: the step format. Read it in full.
- `.maestro/workflows/`: the installed workflows. They are your best examples. Copy their
  proven steps (worktree, commit, checks, fix loops, the `archive` subworkflow) rather than
  writing new ones.
- `.claude/skills/<agent>/SKILL.md`: what each agent does (keystone plans, brew builds,
  birbal reviews, litmus tests, sherlock debugs, socrates writes docs). Use `agent: worker`
  for anything else; it has no skill, so spell out what it must do.

If the person names an existing workflow, update it. Otherwise create a new one.

## Create
1. Play back, in two or three lines, what the workflow is for and what starts a run of it.
2. Ask only what you can't work out yourself, in one batch, with your recommended answer for
   each. Usually that is the outcome, the stages, where the person approves, which checks run,
   how it ships, any team rules, and the name (lowercase, words joined by `-`).
3. Show the outline as a short table (step, who does it, what it does, where it goes on a fail
   or a reject). Change it until the person approves.
4. Write it, check it, and report.

## Update
1. Show the current outline, and ask what to change unless the person already said.
2. If a run of this workflow is `running` (see `.maestro/runs/*/state.yaml`), say which one
   and stop. If one is `waiting`, warn that it will resume on the new version.
3. Change only what was agreed. Keep the rest as it is, wording and comments included.
4. Files under `subworkflows/` are shared: say which workflows change with it.

## Rules a workflow must follow
- The workflow says what to do: paths, files, order, values to record. The agent's skill knows
  how. Keep each instruction to a few plain sentences.
- Run files go under `${run}/`. Code changes only in a worktree, never on the default branch,
  and only after a step that creates the worktree.
- A gate comes after a plan or root cause, and before anything leaves the machine (push, PR,
  deploy, messages to people).
- Every `${name}` is a built-in variable or a value an earlier step records. Every `on_fail`,
  `on_reject` and `next` names a real step. Step ids are unique, including the ones in the
  subworkflows it runs.
- Put the person's own rules into the steps they apply to, in their words.
- Don't add safety rules: the lead adds them to every step.

## Files to write
`.maestro/workflows/<name>.yaml`, starting with a one-line comment on what it is for, then
`name`, `description`, `max_steps` (about twice the step count) and `steps`.

`.claude/commands/maestro-<name>.md`, unless it already exists:
```markdown
---
disable-model-invocation: true
description: "<the workflow's description>"
argument-hint: <request, or a run slug to resume>
---

Use the `maestro` skill to run the workflow `.maestro/workflows/<name>.yaml` for: $ARGUMENTS
```
Never write a command for a subworkflow, and never touch a command that runs another workflow.

## Check, then report
Read the file again. Make sure the YAML parses, every agent, template, subworkflow and command
name exists, and the rules above hold. Fix what fails.

Then tell the person, briefly: the file, how to run it (`/maestro-<name> <request>`), the steps
in one line each, and that `/maestro-ui` shows it as a graph and can edit it.
