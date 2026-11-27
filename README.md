# SpecToCanvas

English · [简体中文](README.zh-CN.md)

**Turn product requirements into editable Penpot prototypes and update them as business rules change.**

SpecToCanvas is an open-source prototyping workflow for product managers. Use BMAD in Codex to work through roles, permissions, states, and exceptions, then build a clickable prototype in Penpot. Decisions and open questions stay with the project so you can pick up where you left off in a new conversation.

[Quick start](#quick-start) · [Expense approval example](#expense-approval-example) · [MIT license](LICENSE)

## Quick start

**1. Install the project dependencies.** You need Bash, Node.js 22+, and uv. The setup script verifies and installs pinned versions of BMAD and Penpot AI Kit. [Install uv](https://docs.astral.sh/uv/getting-started/installation/)

```bash
git clone https://github.com/asdfgwyd-lab/spec-to-canvas.git
cd spec-to-canvas
bash setup.sh
```

**2. Open the project folder in Codex and try the sample prompt.** Before generating the prototype, set up Penpot MCP in Codex, open a blank Penpot file, and select `File → MCP Server → Connect`. You can start working through the requirements before connecting Penpot. [Penpot MCP setup](https://help.penpot.app/mcp/)

> Walk me through the sample expense approval workflow. Read `examples/expense-approval/intake.md` and ask me about unresolved rules that affect approval outcomes. Once I confirm them, write the requirements and acceptance scenarios, then build an editable prototype in the Penpot file I have open.

**3. Pause and resume.** To pause, ask Codex to save the confirmed decisions and the next step. To resume, open a new conversation in the same project folder and say “Continue the expense approval prototype.”

## Start with what you have

| Starting point | What SpecToCanvas helps you do |
| --- | --- |
| An idea or a rough brief | Clarify who can do what, how states change, and how exceptions are handled. Turn those decisions into requirements and acceptance scenarios. |
| A PRD or interaction spec | Use the existing spec, resolve gaps that affect outcomes, and build editable boards with clickable paths and starting points. |
| An existing prototype and a rule change | Use the recorded requirement IDs to find affected scenarios, inspect the current canvas, and confirm which boards and interactions to update. |

BMAD guides requirements and UX decisions. Penpot AI Kit creates native Penpot boards. SpecToCanvas links requirements to boards, interactions, and acceptance records so you can see what needs to change and what to check again. When someone edits a linked object in Penpot, the next canvas check reports the difference for you to review. [Prototype handoff (Chinese)](prototype/handoff.md)

## Expense approval example

Finance raises the review threshold for new travel claims from **¥3,000 to ¥4,000**, inclusive. Older claims keep the rules in effect when they were first submitted, including after a return and resubmission.

| Claim approved by the manager | Before | After |
| --- | --- | --- |
| New travel claim for ¥3,000 | Finance review | Ready for payment |
| New travel claim for ¥4,000 | Finance review | Finance review |
| Older travel claim for ¥3,000 under a ¥5,000 threshold | Ready for payment | Ready for payment |

In a live Penpot test, a fresh Codex conversation resumed the work, updated requirements R3 and R4, and changed the relevant parts of the same Penpot file. Structural checks passed for 11 paths. A baseline comparison also passed for 11 boards outside the change scope and four existing flow entry points. Manual click-through of the new paths is pending. [Sample requirements (Chinese)](examples/expense-approval/requirements.md) · [Acceptance record (Chinese)](examples/expense-approval/acceptance.md#v2-规则变更验收)

## Run the local checks

Run the tests and inspect which scenarios are linked to R3. These commands use sample data and work without a Penpot connection.

```bash
export PATH="$PWD/.upstream/bin:$PATH"
node --test test/*.test.mjs
node prototype/trace.mjs impact examples/expense-approval/requirements.md examples/expense-approval/trace.json R3
```

If you already have the upstream source archives, place `bmad.tar.gz` and `penpot-ai-kit.tar.gz` in the same directory and run `bash setup.sh /path/to/archives`. Setup verifies the SHA-256 hashes.

## License and acknowledgments

The integration code, documentation, and fictional examples are available under the [MIT license](LICENSE).

- BMAD provides requirements, UX, and project context workflows. This project uses MIT-licensed commit `e435a225`. [BMAD Method](https://github.com/bmad-code-org/BMAD-METHOD) · [Pinned source](https://github.com/bmad-code-org/BMAD-METHOD/tree/e435a22574fe55722841086e5566420178b98df3)
- Penpot AI Kit provides the native canvas workflows. This project uses v0.5.1 at commit `fe4f99e5` under CC BY 4.0. [Pinned source](https://github.com/penpot/penpot-ai-kit/tree/fe4f99e51c7149512d50cd75f0d55204c2458664)

Setup keeps the upstream source and original licenses in `.upstream/`.
