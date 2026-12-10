# Changelog

## 2026-12-10

- 2026-12-10 #167 feat(validate): add advisory fn-length and param-count to Layer 3 (CV-304) (docs-tests)

## 2026-11-14

- 2026-11-14 #181 test(curriculum-conformance): add isScheduledRow + hasScheduleEvidence guards (CV-606) (docs-tests)
- 2026-11-14 #182 feat(curriculum-conformance): add Source table linking workshops to curriculum files (CV-607) (docs-tests)

## 2026-11-13

- 2026-11-13 #168 feat(validate): add Layer 3 fn-length/param-count advisory scan (CV-304) (backend)
- 2026-11-13 #172 CV-322: pattern-hunt.mjs findReviewsDir() prefers sdlc-reviewer/reviews (backend)
- 2026-11-13 #175 feat(seed-queue): export detectBlockedByCycle(tasks) [OS-curriculum-v2-conformance-99] (backend)
- 2026-11-13 #176 feat(seed-queue): skip tasks in blockedBy cycle with reason blockedBy-cycle (backend)
- 2026-11-13 #177 chore(adapters): delete openai.mjs and azure-openai.mjs (CV-601, drain) (backend)
- 2026-11-13 #178 chore(adapters): delete paperclip.mjs and paperclip-sync.mjs (CV-603) (backend)
- 2026-11-13 #179 chore(gitignore): ignore agents/versions/ snapshots; already-tracked stay [OS-curriculum-v2-conformance-117] (docs-tests)
- 2026-11-13 #180 docs(curriculum-conformance): downgrade 5 overstated rows to Partial (CV-605) (docs-tests)

## 2026-11-11

- 2026-11-11 #158 feat(checklist): add Security Checks and Simulation sections to checklist.md.template; create sdlc-reviewer/checklist.md (backend)
- 2026-11-11 #150 feat(version-snapshot): snapshot() copies memory/*.json; export memoryFilesFor(agent) (CV-247) (backend)
- 2026-11-11 #159 feat(version-snapshot): restore --memory copies memory back; refuse no-memory date (CV-248) (backend)
- 2026-11-11 #160 feat(version-snapshot): snapshot() appends version history entry to changed AGENT.md (CV-251) (backend)
- 2026-11-11 #161 project.json.template: document allowedExtensions (empty array disables) (backend)

## 2026-11-09

- 2026-11-09 #114 feat(queue): add error-source adapters and portfolio errorSources validation (backend)
- 2026-11-09 #117 feat(red-team): add 6 new injection-detection rules (CV-REQ-060) (backend)
- 2026-11-09 #116 feat(pii-scrub): add Presidio-based PII scrubbing with regex fallback (CV-708) (backend)
- 2026-11-09 #118 feat(red-team): export imperativeCount() to flag imperative-density (CV-202) (backend)
- 2026-11-09 #119 feat(red-team): add CLI --screen <text|-> printing verdict JSON and exiting 2 when flagged (CV-203) (backend)
- 2026-11-09 #120 feat(seed-queue): screen external-origin tasks for injection before writing (CV-204) (backend)
- 2026-11-09 #121 feat(seed-openspec): screen every task block for prompt injection (CV-205) (backend)
- 2026-11-09 #122 feat(sdlc-inbox): add prompt-injection screening step with red-team-tester --screen (CV-206) (docs-tests)
- 2026-11-09 #123 feat(seed-queue-from-openspec): export goalSafetyFindings (CV-207 / CV-REQ-062) (backend)
- 2026-11-09 #124 feat(seed-queue-from-openspec): skip unbounded-verb tasks, record no-acceptance as goalSafety (CV-208) (backend)
- 2026-11-09 #125 feat(red-team-tester): export findingsToTasks() and add --tasks CLI mode (CV-210) (backend)
- 2026-11-09 #126 test(planning-templates): CV-221 — verify all spec-referenced template paths exist (docs-tests)
- 2026-11-09 #127 feat(goal-safety): add Goal Safety section to AGENT.md.template and prompt-playbook.md (CV-209) (backend)
- 2026-11-09 #128 feat(requirements-engineer): add Requirements Rubric (5 rows) and gap-question loop (CV-222) (docs-tests)
- 2026-11-09 #129 feat(braindump-template): add Business Goals and Technical Constraints sections (CV-223) (docs-tests)
- 2026-11-09 #130 feat(proposal-template): add User Stories (by persona) section (CV-224) (docs-tests)
- 2026-11-09 #131 feat(requirements-engineer): add persona-coverage checklist line (CV-225) (docs-tests)
- 2026-11-09 #132 feat(templates): add Success Metrics and Who Benefits to proposal Value Analysis (CV-226) (docs-tests)
- 2026-11-09 #134 feat(protocol): add Agent log (CoffeeTalk) section (CV-228) (backend)
- 2026-11-09 #135 feat(frontend-developer): add first-step bullets (CV-229 | OS-curriculum-v2-conformance-47) (docs-tests)
- 2026-11-09 #136 feat(planning-agents): create project-manager.md (CV-230 / CV-REQ-085) (docs-tests)
- 2026-11-09 #137 feat(sdlc-inbox): route `idea:` prefix to openspec/BACKLOG.md as new backlog entry (CV-231) (docs-tests)
- 2026-11-09 #138 feat(code-reviewer): add Reasoning Framework (name-cite-reframe) per CV-232 (docs-tests)
- 2026-11-09 #139 feat(code-reviewer): add Standardization Sweep procedure (CV-234) (docs-tests)
- 2026-11-09 #140 feat(seed-tasks): add standardization-sweep seed task (CV-235) (backend)
- 2026-11-09 #141 docs(claude-quickstart): state /schedule and /loop are interactive-only (CV-236) (docs-tests)
- 2026-11-09 #142 feat(execution-agents): add git-expert.md template (CV-237 / CV-REQ-089) (docs-tests)
- 2026-11-09 #143 feat(framework): add Disagreement Resolution section (CV-238) (docs-tests)
- 2026-11-09 #144 feat(template): add optional character object to core.json.template + character-sheet.md (CV-241) (backend)
- 2026-11-09 #145 feat(memory): add exported renderCharacter(core) + character block in recall (CV-242) (backend)
- 2026-11-09 #146 feat(worker): render character block via renderCharacter in agent prompt (CV-243) (backend)
- 2026-11-09 #147 feat(memory): add optional feeling, impact, whatIDoNow to failure schema (CV-244) (backend)
- 2026-11-09 #148 feat(pattern-hunt): teachAgents fills feeling, impact, whatIDoNow on taught failures (CV-245) (backend)
- 2026-11-09 #149 feat(pattern-hunt): cross-teach learnedFrom entries to agents sharing a domain (CV-246) (backend)
- 2026-11-09 #151 feat(memory-manager): audit every memory save to pm/memory-audit.jsonl (CV-REQ-072) (backend)
- 2026-11-09 #152 feat(template): add Version History and Breaking Changes sections (CV-250) (backend)
- 2026-11-09 #153 feat(template): create agent-proposal.md with five required headings (CV-252) (docs-tests)
- 2026-11-09 #154 feat(agent-lifecycle): link to agent-proposal.md in the 'when to create' section (CV-253) (docs-tests)
- 2026-11-09 #155 feat(protocol): add ambiguous verbs and data safety rule to SHARED_PROTOCOL.md [CV-301] (backend)
- 2026-11-09 #156 feat(protocol): add tests-first micro cycle and "never modify a committed test" rule (CV-302) (backend)

## 2026-11-08

- 2026-11-08 #103 feat(weekly-review): add capacityForecast and Capacity forecast dashboard section (CV-122) (backend)
- 2026-11-08 #104 feat: add groomingReport() and Grooming section to weekly review (CV-123) (backend)
- 2026-11-08 #105 feat(weekly-review): add computePrRejectRate and prRejectTarget (CV-124) (backend)
- 2026-11-08 #106 feat(weekly-review): add architectureCheck(metrics) pure function and print section (CV-125) (backend)
- 2026-11-08 #107 feat(weekly-review): add agentMdChangedSinceSnapshot pure function and auto-snapshot (CV-126) (backend)
- 2026-11-08 #108 feat(test): append drift check to npm test script (CV-107) (infra)
- 2026-11-08 #109 feat(skill): create sdlc-review-flagged skill for Claude review lane (CV-507) (docs-tests)
- 2026-11-08 #110 test(skill): add sdlc-review-flagged-skill.test.mjs (CV-508) (docs-tests)
- 2026-11-08 #111 docs(runbook): add Flagged PRs (Claude review lane) section to RUNBOOK.md (docs-tests)
- 2026-11-08 #112 docs(protocol): route escalation through reportsTo chain before the board (backend)
- 2026-11-08 #113 feat(queue): add report-error subcommand to seed-queue.mjs (CV-703) (backend)

## 2026-11-04

- 2026-11-04 #97 feat(monthly-review): re-record behavior baseline after drift passes (CV-109) (backend)
- 2026-11-04 #98 feat(monthly-review): add maturity-assess.mjs --report step to buildMonthlySteps (CV-113) (backend)
- 2026-11-04 #99 feat(schemas): add claude-review-queue.schema.json (CV-501) (backend)
- 2026-11-04 #100 feat(agent-registry): add reportsTo/delegatesTo front matter and org subcommand (CV-701) (backend)
- 2026-11-04 #101 feat(daily-review): add runUserTests with dashboard section (CV-117) (backend)
- 2026-11-04 #102 feat(daily-review): upsert OpenSpec status and Bug metrics sections (CV-121) (backend)

## 2026-11-03

- 2026-11-03 #83 docs(runbook): two-wave timer model, heartbeat, guard denials; hardGate headless git identity (T-703, merged after Claude review)
- 2026-11-03 #85 CV-116: Add hasPlaywrightConfig(dir) to browser-user-test.mjs (backend)
- 2026-11-03 #84 feat(health-check): add exported pure evaluateCycleCadence (CV-REQ-012) (backend)
- 2026-11-03 #86 feat(health-check): surface overdue cycles as process erosion (CV-111) (backend)
- 2026-11-03 #87 feat(CV-112): maturity-assess --report writes a dated maturity report (backend)
- 2026-11-03 #89 feat(cycles): export runStep from monthly-review.mjs for weekly cycle reuse (CV-101) (backend)
- 2026-11-03 #90 feat(cycles): openspecStatusTable in daily-review.mjs (CV-119) (backend)
- 2026-11-03 #91 feat(cycles): add bugMetrics to daily-review.mjs (CV-120) (backend)
- 2026-11-03 #92 feat(cycles): add exported buildWeeklySteps({dryRun}) to weekly-review.mjs (CV-102) (backend)
- 2026-11-03 #93 feat(cycles): add runWeeklySteps export + call from main() (CV-103) (backend)
- 2026-11-03 #94 fix(cycles): read weekly-review reviews from the sdlc-reviewer agent dir (CV-104) (backend)
- 2026-11-03 #95 CV-105: move BASELINES_PATH to agents/behavior-baselines.json (tracked) (backend)
- 2026-11-03 #96 refactor(monthly-review): extract buildMonthlySteps({dryRun}) from main() (backend)
