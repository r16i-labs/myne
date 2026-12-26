# Myne Design System — "Charcoal Signal"

Data-dense pro, in the ClickHouse family: a neutral charcoal surface where charts
and tables are the hero, hairline rules, sharp corners, monospace data, and a
serif display voice for Myne's own personality. Saturated accents — signature
yellow and magenta — carry signal on an otherwise gray instrument. Industrial,
precise, optimized for scanning.

**Every color, font, and radius decision lives in exactly two places:**

| What | Where |
|---|---|
| Color tokens, radius, base styles | `src/app/globals.css` (`:root` block) |
| Tailwind semantic names → tokens | `tailwind.config.mjs` |
| Fonts | `src/app/layout.tsx` (next/font) |
| Chart palette (Recharts) | `src/lib/theme.ts` |

To change the entire app's look, edit the `:root` block in `globals.css` and
(for charts) `src/lib/theme.ts`. Nothing else.

---

## Tokens

Colors are stored as **RGB channel triplets** (`217 119 87`, not `#d97757`) so
Tailwind opacity modifiers work (`bg-claude/15`). Hex equivalents are commented
in `globals.css`.

### Surfaces (darkest → lightest)

| Token | Tailwind | Use |
|---|---|---|
| `--canvas` | `bg-canvas` | Page background |
| `--raised` | `bg-raised` | Sidebar, table header rows |
| `--card` | `bg-card` | Cards, panels |
| `--overlay` | `bg-overlay` | Hovers, chips, code blocks, tooltips |

### Lines

| Token | Tailwind | Use |
|---|---|---|
| `--line` | `border-line` / `divide-line` | All default borders and dividers |
| `--line-strong` | `border-line-strong` | Emphasis borders, focus rings |

### Ink (text)

| Token | Tailwind | Use |
|---|---|---|
| `--ink` | `text-ink` | Primary text, values |
| `--ink-dim` | `text-ink-dim` | Secondary text, descriptions |
| `--ink-faint` | `text-ink-faint` | Labels, metadata, timestamps |

### Accents

| Token | Tailwind | Use |
|---|---|---|
| `--claude` | `text-claude` `bg-claude/15` etc. | Claude Code (signature yellow) |
| `--codex` | `codex` | Codex (magenta) |
| `--cowork` | `cowork` | Cowork source (lilac) |
| `--ok` | `ok` | Live/active/success (leaf green) |
| `--warn` | `warn` | Warnings (salmon-orange) |
| `--danger` | `danger` | Errors (coral red) |
| `--info` | `info` | Neutral-cool accent (cyan) |

Accent usage rule: an accent appears as **text or a thin bar/dot on a neutral
surface** (`text-claude`, `bg-claude/10 border-claude/30`), never as a large
filled area. The page stays neutral; accents point.

## Typography

| Family | Tailwind | Use |
|---|---|---|
| Instrument Serif | `font-display` | Page titles, hero, big numbers on landing. Always `font-normal`; italic for emphasis words. |
| IBM Plex Sans | `font-sans` (default) | Body, descriptions, buttons |
| IBM Plex Mono | `font-mono` | ALL numbers/metrics, timestamps, paths, commands, micro-labels |

Set sizes:
- Page title: `font-display text-3xl text-ink` + subtitle `text-sm text-ink-dim`
- Micro-label (card labels, table headers, nav sections): use the `.microlabel`
  class — mono, 11px, uppercase, `tracking-[0.14em]`, `text-ink-faint`
- Metric value: `font-mono text-2xl text-ink tabular-nums`
- Table/list body: `text-sm`; metadata `text-xs text-ink-faint font-mono`

## Shape & depth

- Radius: `rounded` (4px) for chips/buttons, `rounded-md` (6px) for cards. Never
  `rounded-xl`/`rounded-2xl`. Pills (`rounded-full`) only for tiny status dots — not badges.
- **No box shadows.** Depth comes from surface steps + hairline borders.
- `.card` class = `bg-card border border-line rounded-md`.
- Card headers: `px-5 py-3.5 border-b border-line` with a `.microlabel` title.

## Motion

- Hovers: `transition-colors duration-150`, surface shifts to `bg-overlay` (rows)
  or `border-line-strong` (cards/links).
- Live indicators: `animate-pulse` dot in `bg-ok`.
- Page-level entrance animations only on the landing page (CSS stagger via
  `animation-delay`), none inside the dashboard.

## Patterns

- **Empty states**: centered, `.microlabel` first line + `text-sm text-ink-dim` hint.
  No illustration, no big icon circle.
- **Tables/lists**: header row `.microlabel` on `bg-raised`, rows divided by
  `divide-line`, row hover `bg-overlay/60`.
- **Badges** (models, entrypoints): `font-mono text-[11px] px-1.5 py-0.5 rounded
  border` using accent at low alpha, e.g. `bg-info/10 text-info border-info/25`.
  Model → accent mapping lives in `modelBadgeClass()` in `src/lib/utils.ts`.
- **Buttons/links**: text links are `text-ink-dim hover:text-ink` or accent-colored
  with `hover:underline underline-offset-4`. Primary action: `border border-line-strong
  bg-overlay hover:border-ink-faint px-3 py-1.5 rounded text-sm`.
- **Icons**: keep existing SVGs but stroke-width 1.5, sized `w-4 h-4`, colored
  `text-ink-faint`. Prefer removing icons where a microlabel suffices.

## Hard rules

1. **No raw palette classes.** Never `slate-*`, `blue-*`, `green-*`, `gray-*`,
   `purple-*`, `violet-*`, `amber-*`, or hex literals in components. Semantic
   tokens only. (Charts import from `src/lib/theme.ts`.)
2. **No interpolated Tailwind classes** — full literal strings only (JIT purging).
3. **No gradients**, no glassmorphism/backdrop-blur, no shadows.
4. Numbers always `font-mono tabular-nums`.
5. Both agents' pages are visually identical except the accent token
   (`claude` vs `codex`) and labels.

### NEVER use generic AI-generated aesthetics:
- Overused font families (Inter, Roboto, Arial, system fonts)
- Cliched color schemes (purple gradients on white or dark backgrounds)
- Predictable layouts and component patterns
- Cookie-cutter design that lacks context-specific character

### DO use:
- Unique fonts chosen for the brand, not defaults
- Cohesive colors and themes grounded in the product's story
- Animations for effects and micro-interactions
- Context-specific character in every component
