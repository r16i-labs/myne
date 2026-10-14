# Myne — Product Roadmap

---

## The idea

Myne is a local-first dashboard for developers who use AI coding agents heavily and want to understand their own patterns. The data source is already on your machine. The product just makes it visible.

**The core job**: *"I need to understand what I'm actually getting from my AI coding agent, and catch myself using it badly before my habits calcify."*

**The aha moment** (what makes someone tell their friends): a specific, personal, slightly uncomfortable revelation surfaced in the first 60 seconds — without any configuration.

> *"I've asked Claude to refactor this same function 11 times across 6 sessions."*
> *"90% of my shell commands are file reads. I have 437 of them."*
> *"I spent 4 hours in Claude sessions on Thursday and committed nothing."*

---

## Phase 1 — Free desktop app

**Platform: Electron**

Rationale:
- Full filesystem access to `~/.claude` and `~/.codex` — no permission gymnastics
- Ships as `.dmg` + `.exe` — one installer, no config, works immediately
- Cross-platform from one codebase
- The current Next.js app is already the UI — Electron wraps it with minimal changes

Not Tauri (complex Rust build chain for a solo dev), not PWA (no filesystem access), not VS Code extension (too constrained), not web app (loses the data source entirely).

**Pre-launch checklist:**
- [ ] Apple Developer account ($99/yr) — required for notarization. Unsigned `.dmg` is silently blocked by Gatekeeper.
- [ ] Test Windows path: `%APPDATA%\Claude` is not `~/.claude`. Many dev tools quietly break on Windows.
- [ ] Sign the Windows build too — Windows Defender flags unsigned Electron apps.
- [ ] Empty state UX — new users with < 1 week of Claude history need a "come back in 2 weeks" message, not a blank screen. Consider a demo mode with sample data.

**What ships in v1.0** (no more, no less):
- Auto-detects `~/.claude` and `~/.codex` on first launch
- Dashboard loads in < 3 seconds on 6 months of history
- The aha moment: 2–3 insight cards on the home screen surfacing surprising patterns immediately
- Session browser, token analytics, shell command patterns, tool usage
- Screenshot-worthy home screen — the calendar heatmap + session count is the kind of thing that gets posted to Twitter

**What does NOT ship in v1.0:**
- Search (v1.1)
- Annotations (v1.2)
- Any cloud feature (Phase 3)
- Agents beyond Claude + Codex (v1.1)

**Go-to-market:**
One well-timed HN Show post (Tue–Thu, 9am PT). Lead with the insight, not the product:
> *"Show HN: I built a desktop app that showed me I've asked Claude to fix the same bug 40 times"*

Secondary: Cursor Discord, Claude Discord, r/LocalLLaMA. Target 3–4 high-follower developers who write about AI tooling — they try things and share.

---

## Phase 2 — Local power features

The goal: turn Myne from *interesting* to *essential*. Each feature increases the value of accumulated local history, making the app stickier over time.

### 1. Full-text search — `v1.1` (highest leverage)
Index all session content with SQLite FTS5 (built-in, already in our stack). The use case: *"find that session 3 weeks ago where I was debugging the auth middleware."* Every developer has felt this. Transforms Myne from a stats dashboard into a personal knowledge base.

### 2. Cross-session pattern detection — `v1.2`
Detect when the same or similar problem appears across multiple sessions. Surface: *"You've hit this error pattern 7 times across 4 projects."* Rough TF-IDF similarity is good enough — no local model needed. This is the feature that makes the product feel like it understands your workflow.

### 3. Session bookmarking + tagging — `v1.2`
Star a session, add free-text tags. Enables the personal library use case — saving sessions where you got a particularly good solution. Bookmarks stored in local SQLite = irreplaceable personal history that a competitor can't replicate.

### 4. Daily/weekly digest notification — `v1.3`
Local system notification (Electron): *"This week: 23 sessions, 140K tokens, most active Wednesday. You repeated this problem 3 times."* Habit formation. Makes the app feel alive without any backend.

### 5. Expand to more agents — `v1.1` (strategic priority)
Add Cursor, Windsurf, and any other local agent that writes logs. Become the **universal local agent monitor** before Anthropic or OpenAI ship their own native stats dashboards. A cross-vendor tool cannot be absorbed by any single vendor.

Potential sources to investigate:
- Cursor: `~/.cursor/`
- Windsurf / Codeium: `~/.codeium/`
- Aider: `~/.aider/`
- Continue.dev: `~/.continue/`

### 6. Configurable data directory — `v1.2`
One-line config: let users point Myne at a custom directory (e.g. Dropbox-synced path). Solves the "I use two laptops" problem — split history is immediately noticeable and feels like a product gap.

---

## Phase 3 — Team / org tier

**The flywheel**: More users → more aggregate data → better team insights → teams adopt → more individual users from team installs → more users.

This flywheel only spins in Phase 3. Phases 1–2 are about building the left side of the loop: individual value and local history depth.

### Architecture principle: local aggregation before upload

Each client computes aggregate statistics locally and uploads only the aggregates. Raw content never leaves the machine.

**What gets uploaded:**
- Session count, token count by model, hourly activity buckets
- Tool usage frequency
- Project names (toggleable off)
- Semantic clusters of question *types* — not the actual prompt text

**What never gets uploaded:**
- Prompt text
- Code content
- File paths or shell command arguments
- Anything that could identify a specific user's work

This is the privacy story: *"We never see your code or prompts. We only see that you had 23 sessions this week."* Zero-knowledge aggregation is also a competitive advantage for enterprise sales — IT departments can verify the claim.

### Insights that are genuinely valuable for teams

- **Token spend by project** — maps directly to cost attribution for engineering managers
- **AI adoption distribution** — which team members use agents heavily, which don't (useful for understanding where to invest in enablement, not for surveillance)
- **Repeated problem patterns at team level** — if 8 developers hit the same error this week, that's a signal about the codebase, not individual skill
- **Model usage distribution** — are developers reaching for expensive models for tasks that don't need them?
- **Session duration vs. commit frequency** — do longer Claude sessions produce proportionally more output? if not, why not?

### What to never build

- **Individual developer productivity scores** — will be used by bad managers to surveil developers. One negative tweet kills the product.
- **Developer vs. developer comparisons** — same reason.
- **"Question quality scores"** for individuals — too judgmental, too hard to define fairly.

The team tier is about aggregate signals, not individual surveillance. This line must be explicit in the product and marketing.

### Target customer for Phase 3

Series A–C AI-forward startups with 20–100 engineers where the CTO personally uses Claude Code and can mandate the install. Not enterprises (too slow, too much security review). Not individuals (wrong unit economics).

### Pricing model

| Tier | Price | What's included |
|---|---|---|
| Individual | Free, forever | Full local app, all features |
| Team | $15–25 / seat / month | Up to 50 users, 3 months aggregate history, team dashboard |
| Org | $35–50 / seat / month | Unlimited users, 12 months history, pattern detection, Slack digest, SSO |

Flat per-seat pricing — not usage-based. Developers hate unpredictable costs.

14-day team trial, no credit card required, activated by an admin who invites teammates. This creates a natural internal champion.

---

## Open source decision

Make this decision before the first public launch — reversing it later is painful.

**Recommended: open-source the client, close the backend.**

- **OSS client**: builds trust (developers can audit that nothing is exfiltrated), invites contributions (schema parsers for new agents, chart types, translations), creates community
- **Closed backend**: protects the team analytics moat

This is the standard playbook for developer tools: Sentry, PostHog, Metabase, Grafana. The client being open-source does not undermine the business — teams pay for the managed hosted backend, not the UI.

---

## Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Anthropic ships native `/stats` in Claude Code | High, 12–18mo window | High | Be at 50K installs before it ships. Have search + history depth features live. Expand to multi-agent immediately — they can't absorb a cross-vendor tool. |
| `~/.claude` log format changes without notice | Medium | Medium | Build schema version detection from day one. Fail gracefully ("update coming") not silently with empty data. |
| Electron binary flagged by AV / Gatekeeper | Medium | High | Code sign + notarize before launch. This is not optional. |
| "Creepy" perception — reads all your AI sessions | Low but viral | High | Lead every surface with "your data stays on your machine." Proactive, not defensive. |
| Windows path differences break the app | High if untested | Medium | Test `%APPDATA%\Claude` explicitly before shipping. 30% of addressable market. |

---

## Schema note (build this right in Phase 1)

The local SQLite schema for bookmarks, tags, and future annotations needs to be designed for eventual team aggregation — even if that feature is 18 months away. A schema designed purely for local use will require a rewrite for Phase 3. A schema designed for composable aggregation works for both.

Specifically: session IDs, project identifiers, and timestamp formats should be consistent and portable from the start.
