"""
Antigravity run_workflow adaptation of pstack's Benny automation pack.

Stage 1 (triage): Collects and triages incoming issue reports using
  automations/benny/skills/triage-issue-reports/SKILL.md.
Stage 2 (reproduce-and-fix): Fans out confirmed bugs in parallel across
  isolated `share` workspaces using
  automations/benny/skills/reproduce-and-fix-issues/SKILL.md.

Invoke via Antigravity's `run_workflow` tool with:
  Args={"issues": ["<issue-url-or-summary>", ...], "dry_run": True}
"""

from __future__ import annotations

issues = args.get("issues", [])
dry_run = bool(args.get("dry_run", True))

if not issues:
    result = {
        "status": "idle",
        "message": "No issues passed in args['issues']. Provide issue URLs or summaries.",
    }
else:
    with phase("triage"):
        triage_tasks = [
            agent(
                name=f"triage-{idx + 1}",
                prompt=(
                    "Read `automations/benny/skills/triage-issue-reports/SKILL.md` and "
                    "`antigravity/harness.md` first. Triage the following issue report "
                    "in read-only mode and return a concise JSON verdict with keys "
                    "`reproducible` (bool), `priority`, `summary`, and `repro_hint`.\n\n"
                    f"Issue:\n{issue}"
                ),
                model="flash",
                workspace="inherit",
            )
            for idx, issue in enumerate(issues)
        ]
        triage_results = parallel(triage_tasks)

    if dry_run:
        result = {
            "status": "triaged_dry_run",
            "count": len(triage_results),
            "triage": triage_results,
        }
    else:
        with phase("reproduce-and-fix"):
            fix_tasks = [
                agent(
                    name=f"fix-{idx + 1}",
                    prompt=(
                        "Read `skills/yu-mode/worker.md`, "
                        "`automations/benny/skills/reproduce-and-fix-issues/SKILL.md`, "
                        "and `antigravity/harness.md` first. Reproduce the confirmed bug "
                        "with runtime evidence, implement the smallest verified fix in "
                        "your isolated workspace, and return a diff summary and test output.\n\n"
                        f"Triage report:\n{report}"
                    ),
                    model="inherit",
                    workspace="share",
                )
                for idx, report in enumerate(triage_results)
            ]
            fix_results = parallel(fix_tasks)

        result = {
            "status": "completed",
            "triage": triage_results,
            "fixes": fix_results,
        }
