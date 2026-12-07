# @cgsi/app-shell

Shared CGSI app header + role-aware launcher, **and the design system** every
Brain app renders through. Consumed as a git dependency pinned to a tag,
transpiled from source via Next's `transpilePackages`. Pure presentation: the
consuming app passes the session user (`{ email, apps }`) and `authHostUrl` as
props.

See `docs/superpowers/specs/2026-06-09-cgsi-app-shell-launcher-design.md` in the
CGSI Brain repo for the launcher design.

## Consuming app wiring
1. `package.json`: `"@cgsi/app-shell": "github:jeremychinncgs/app-shell#v1.0.0"`
2. `next.config.mjs`: `transpilePackages: ["@cgsi/app-shell"]`
3. `globals.css`:
   ```css
   @import "tailwindcss";
   @source "../../node_modules/@cgsi/app-shell/src";
   @import "@cgsi/app-shell/styles.css";
   ```
4. `layout.tsx`: `import { display, body } from "@cgsi/app-shell/fonts";` and put
   `` className={`${display.variable} ${body.variable}`} `` on `<html>`
5. `auth.ts`: a `session` callback exposing `session.user.apps = token.apps`
6. layout: `<Header currentApp="…" user={{email, apps}} authHostUrl={…} />`

## Design system

Three CSS layers, loaded in order by `@cgsi/app-shell/styles.css`:

| File | Holds | Edited when |
| --- | --- | --- |
| `src/styles/brand.css` | colour tokens (dark + light), font stacks, `--content-max` | the brand changes |
| `src/styles/base.css` | reset, type scale, form-control chrome | rarely |
| `src/styles/components.css` | `.chip`, `.filter-pill`, `.course-row`, `.subject-row`, `.drawer*`, `.empty-state` | a pattern reaches four apps |

Rules that keep it a system rather than fifteen near-copies:

- **An app never redeclares a design-system token.** If an app needs a colour
  that is not in `brand.css`, it belongs in `brand.css`. An app-local `@theme`
  block is the failure mode this package exists to end.
- **Every colour token in `@theme` needs a light-mode value**, unless it is
  deliberately theme-invariant and says so in a comment. Surfaces, text, accent
  and status all need one. Discipline and event-category hues are identity and
  stay fixed across themes. A token that is dark-only paints a navy panel on a
  white page, which is exactly what `--color-surface-3` did in seven apps
  before 1.27.
- **Discipline colours are not status colours.** `--color-gamedesign` and
  `--color-attention` share a hex; they do not share a meaning. Use the one
  that matches what you are communicating, so a later palette change can move
  them apart.
- **A token an app references must exist here.** Five apps styled their login
  card with `--color-card` / `--color-card-border` / `--color-text-dim`, names
  nothing had ever defined, so the cards rendered with no fill and a
  currentColor border until 1.28.0. Grep the estate for `var(--color-` after
  any rename.
- **App CSS loads after this package**, so an app can still override a shared
  component at equal specificity. Do that as a stopgap, not a habit — a second
  app wanting the same override means the shared rule is wrong.

### Rebranding

Edit `src/styles/brand.css`, swap the TTFs in `src/fonts/` if the typefaces
change, bump the version, tag it, then bump the pin in each consuming app. That
is the whole surface — no app repo holds a brand value of its own.

## Changelog

### 3.17.0 (minor)

**"How it's counted" is a collapsed disclosure in the panel head. The content form is now the default pattern estate-wide; the anchor form is deprecated.**

```tsx
<Panel
  title="Leads"
  id="leads"
  freshness="Updated 11:30 · HubSpot"
  howCounted={{
    content: (
      <>
        <p>A lead is a contact whose first form submission falls in the period.</p>
        <ul>
          <li>Counted once, on the day the form lands.</li>
          <li>Staff and test submissions are excluded.</li>
        </ul>
      </>
    ),
  }}
>
  …
</Panel>
```

- **`howCounted` takes `{ content, label?, defaultOpen? }`** on `Panel` (both heads), `ChartPanel` and `Section`. The head shows a "How it's counted" button in the link's register (body face, 13px, `--color-text-2`, underlined, accent on hover; never the filled accent, which is the panel's one green). It opens the method in a region directly under the head, above the body: body face, 13px, `--color-text-2`, 72ch, paragraphs and lists. On a collapsible `Panel` the toggle sits at the top of the body with the actions, as the link did, because a summary must not hold controls. On `Section` it sits on the right of the head and the region opens under the lede, above the panels.
- **Collapsed by default.** `aria-expanded` and `aria-controls` on a real `<button>`, the region `role="region"` labelled by it. A `+` / `−` glyph changes shape with the state, so it reads without colour.
- **Deep links.** With an `id` on the panel the region is `<id>-how`, and a URL hash of `#<id>-how` (on load or on `hashchange`) opens it and scrolls its panel into view. `defaultOpen: true` starts it open. `ChartPanel` gains `id` for this. Exported helpers: `howCountedRegionId`, `opensFromHash`, `resolveHowCounted`, `HOW_COUNTED_LABEL`; types `HowCounted`, `HowCountedProp`.
- **Prints expanded.** The closed state is hidden by `.how-counted-region[data-state="closed"]` on screen only; `@media print` shows it and drops the glyph.
- **Server-renderable.** The panels stay server components; only the toggle, the region and the state they share are a small client island (`src/HowCounted.tsx`). Not native `<details>`: its summary would have to wrap the whole head to sit in it, hiding the title and actions when closed or putting controls in a summary.
- ⚠️ **Deprecated: the string form** (`howCounted="#how-counted"`, an href to a method panel at the foot of the page). It still renders exactly as before, asserted by `src/backcompat.test.tsx` with no snapshot updated. Move each panel's method into its own `howCounted={{ content }}` and delete the foot panel.
- **Adherence: `method-at-page-foot`** (advisory, never an error) reports a `Panel` or `Section` titled "How it's counted", the foot-of-page pattern. Fourteen in marketing on 7 Dec 2026. A page that is genuinely about method takes the pragma.
- Tests in `src/v317.test.tsx` and `src/adherence.test.ts`.

### 3.16.0 (minor)

The parts the Marketing app's 2027 pass 3 had to defer. Every addition is
opt-in: an existing call renders the markup it did in 3.15.0, asserted by
`src/backcompat.test.tsx` with no snapshot updated. Tests in `src/v316.test.tsx`.

**Charts**

- **Gaps.** `Point.value` is `number | null`. A line breaks at null (the pen lifts; it never dives to zero or bridges the gap) and a point with a gap on both sides takes a small square. Bars, grouped bars and stack segments skip a null; hbar and interval rows say "No data"; `ChartTable` says "No data". Gaps never enter the domain. Works with markers and in `ChartMultiples`. New helpers: `hasValue`, `seriesValues`, `valueRuns`.
- ⚠️ Type change: code that reads `point.value` from a `Point` as a `number` now sees `number | null` and must handle the gap.
- **"Other" fold.** `fold={{ keep: 2, label?: "Other" }}` on `Chart`, `ChartPanel` and `ChartMultiples` keeps the `keep` largest grey series (by total, largest first so it takes series-1) and sums the rest into one grey "Other (n)" series on the weakest step. Chromatic and previous-period series are never folded. Folds only when it removes at least two series. `ChartMultiples` ranks on the totals across all panels so every panel keeps the same series. `ChartPanel`'s table shows the folded set. Exported as `foldSeries`, `foldRank`, `OTHER_KEY`, `ChartFold`.
- **`kind: "interval"`.** One row per point: the estimate as a square on a `low` to `high` rule (`Point.low`, `Point.high`), the formatted estimate in the right gutter. Several series are several groups (one A/B test each) under a heading row. The leader is `Point.accent`, and is never colour alone: larger square, heavier rule, label in full ink. `target` (single value) draws the labelled reference line, default label "Reference". The axis is not zero-based (`intervalDomain`). The table lists Row, Group, Estimate and Range ("4.1 to 5.2"). Series accent, comparator, tone, previous, markers and target curves are refused with a reason.
- **`kind: "grouped"`.** Several series side by side per category, square bars, 1px between bars and a wider gap between groups, legend under the chart. A previous-period series is refused (a dashed bar would read as partial).
- **Annotation lines.** `ChartMarker.note`: the note draws under the marker label, truncated to the room beside the line, and is listed in full under the chart (`ChartNotes`). A marker without a note renders as before.
- **`ChartPanel table`.** `table?: ReactNode` replaces the generated table in the table view. It is still the chart's table: same numbers, same order, more columns allowed.

**Cards, ledger, panels**

- **`RecordGrid columns`** takes `6` (2, 3, 4, then 6 at `xl`) and `"auto"` (`repeat(auto-fill, minmax(220px, 1fr))`). Default still 4.
- **`RecordCard imageKind="person"`.** A student or other non-mentor photo: square crop, cover, no mono grade (MP.07), no credit. `imageAlt` is required; without it the card shows the "Alt text missing" warning status under the photo.
- **`LedgerBar accent`.** Fills the inline bar in `--color-accent-mark`. ⛔ One accented bar per panel, on the row the panel's written rule singles out; it spends the panel's one accent. Pair it with `marked` on the row so the bar is never the only signal.
- **Ledger cell note.** `LedgerColumn.note?: (row) => ReactNode` sets a short second line under the value: body face, 12px, `--color-text-3`, one line, truncated. A row with a note grows past the density rung.
- **Controlled collapsible `Panel`.** `open` and `onOpenChange`: setting `open` makes the panel collapsible, and a click or Enter on the head calls `onOpenChange(next)` instead of toggling, so the app can remember the state. Uncontrolled `collapsible` is unchanged.
- **`Section`.** Groups panels under a heading with an optional lede, plus freshness, one "How it's counted" link and actions for the whole group. `heading="label"` (default, the standard's Label: mono 500 10 caps, text-3) or `"title"` (the Panel head, Notch 22). No fill, rule or number: not a section opener (X.01). 24px above a following section, 12px under the head and the lede.

### 3.15.0 (minor)

- **Chart labels stay at a fixed pixel size; the plot stretches.** Every chart drew into a fixed 640-wide `viewBox` scaled to its container, so a 10px label rendered at about 28px in an 1,800px panel and the end-of-line labels ran off the right edge ("Event re"). `ChartCanvas` (a small client component inside `Chart`) now measures the container with a `ResizeObserver` and lays the chart out at that width, so one SVG unit is one CSS pixel: axis, tick, series, marker, target and bar-end labels render at 10px (mono, the standard's axis size) at every width. The height is fixed in px from the server render, so the correction after hydration never moves anything below the chart. Gutters are sized to their labels, so long series names fit (and truncate with an ellipsis only when the gutter would take more than a third of the width); x labels thin to first and last when they would not fit side by side; a marker or target label near the right edge sits to the left of its line.
- **`Chart` stays server-renderable.** It formats every string where it runs (server or client) and hands `ChartCanvas` plain data, so a server component can still pass `format`. No API change: every prop and export is as it was.
- **Page width cap 1680px.** `--content-max` drops from 1920px to 1680px, the approved 2027 app mockups' `.page` width. Every app that wraps `main` in `max-w-[var(--content-max)]` picks it up on bump; the header and the tab bar do not read the token and stay full width.
- ⚠️ Every app will see a layout change on bump: page content caps at 1680px and centres on wider screens, and chart labels change size (larger in narrow panels, much smaller in wide ones, where charts also get shorter because the height no longer scales with the width). Check each app's chart panels and widest pages when bumping the pin.
- `backcompat.test.tsx`: the four rendered-chart snapshots (line, both bar cases, ChartPanel) are updated for the new wrapper and `svg` attributes; the two line snapshots also move their plot 8px left of the right edge so "This year" fits in the gutter (it was clipped at 640). Bar geometry is unchanged.

### 3.14.1 (patch)

- **Type scale moved into `@layer base`.** The `h1`–`h4` rules in `base.css` were unlayered, and unlayered CSS beats a layered Tailwind utility whatever the specificity. So `PageTitle` (`text-[40px]`) rendered at 22px / 700 and every `Panel` title (`text-[22px]`) rendered as a 13px uppercase eyebrow, in every app. Elements with no utility look exactly as before; elements with a size, weight or case utility now get it. `base-layering.test.ts` fails on any unlayered heading or link rule.
- **Panel titles** carry `font-normal normal-case`, matching the standard (Notch 400, 22/1).
- ⚠️ Visible in every app that bumps: any heading that set its own size or weight through a utility will now show it. Check each app's pages when bumping the pin.

### 3.14.0 (minor)

The parts the 2027 app-layer standard v0.2 requires that the package did not
yet ship. Every addition is opt-in: an existing call renders the same markup
it did in 3.13.2, asserted by `src/backcompat.test.tsx` (snapshots recorded
before any of these changes).

**Chart**

- Full v0.2 series budget: three greys (`--color-series-1..3`), the accent,
  and at most one further hue. `Series.comparator` draws in `--color-info` and
  is refused without an accent series (info is what the accent is compared
  against). `Series.tone: "good"` draws in sage for a goodness measure. Two
  chromatic series at most, five series in all; over budget the chart renders
  the reason, never a generated colour.
- New kinds: `hbar` (categories down the side, figure at the bar end),
  `stacked` and `stack100` (part of a whole, axis in percent), each with a
  legend when there is more than one series.
- `Point.accent` accents one mark inside a grey series (the worst drop-off);
  it spends the panel's one accent.
- `Point.partial` draws a hollow dashed mark for a period still in progress;
  `Point.projected` draws a dashed tail. `ChartTable` names both in a word.
- `markers`: vertical reference lines (`{ at: "Mar" | 2.5, label: "Today",
  dashed? }`), thin `--color-text-3` rules, labelled.
- `target` takes a curve, `{ values: (number | null)[], label? }`, as well as
  a single value. Always a dashed paper line.
- `ceiling` sets the top of the value axis; `ChartMultiples` uses it to draw
  small multiples on one shared ceiling (`view="table"` gives the tables).
- New logic exports: `CHART_SERIES_CEILING`, `chartConfigError`,
  `chromaticSeriesCount`, `accentPointCount`, `pointColour`, `stackTotals`,
  `stackSegments`, `targetValues`, `markerIndex`, `sharedCeiling`,
  `xValueScale`.

**Filters**

- `kind: "range"` row: a range picker with the presets inside it (rule 6,
  never chips). The trigger always shows the resolved dates, "Last 90 days ·
  9 Sep to 7 Dec 2026". Custom from/to with Apply; `clearable` (All dates),
  `min`, `max`. Its own `onChange(range | null)`. Also exported standalone as
  `RangePicker`.
- `kind: "search"` row: a labelled search input in the same box as the chips.
  Its own `onChange(value)`; the caller debounces and matches.
- Both count in the summary line (`2 active · "open day", Last 7 days ·
  ...`). Option rows need no `kind` and keep the existing `onChange`.
- Logic: `standardRangePresets(todayIso)`, `formatRange`, `formatDay`,
  `matchPreset`, `isValidRange`, `isIsoDate`; types `DateRange`,
  `RangePreset`. Dates are ISO strings, never `Date`, so a range cannot shift
  a day across time zones.

**RecordCard**

- `imageKind`: `"portrait"` (default; the mentor mono grade, cover, 4:5,
  unchanged), `"work"` (student work or a creative: full colour, contain,
  16:9 well, no grade, crop or overlay, with `credit` rendered `Art · Name`;
  a missing credit is flagged on the card), `"document"` (A4 aspect, contain,
  no grade). `imageAlt` overrides the default alt.
- `children`: a body after the fixed slots (a short `dl`, a quote preview, a
  Details disclosure). `actions`: a foot pinned to the bottom of the card.
- `closed`: the whole card at opacity .55, never strike-through.

**Callout** (new part)

- `<Callout figure="41%" caption="of leads came from organic search" />`
  renders a `<figure>` on the shipped `.callout` class: hero figure, caption
  in `--color-text-3` on a 48ch measure. `<Callout>statement</Callout>`
  renders a pulled statement. No tone prop: a callout takes no hue and is not
  a notice. One per screenful, never two in a row.

**Status, Notice, Delta**

- `Status uncertain`: a trailing `?` after the word ("Below target?") for a
  reading whose interval crosses a band edge, with "(uncertain)" for screen
  readers. Same glyph, word and hue as the settled state: no new hue, no new
  word.
- `Notice items` + `max` (default 2): one notice holding a list of flags; the
  first `max` run inline after the body, the rest sit behind a native
  "+ n more" disclosure (no client state). `children` is now optional.
- `Delta goodWhen`: `"up"` (default, unchanged), `"down"` (a rise is bad:
  cost per lead, negative sentiment), `"neutral"` (sign kept, hue dropped).
  `deltaTone(value, goodWhen)` exported.

**Ledger, Panel**

- `LedgerRow.child`: a child row sharing the parent's columns; the first cell
  indents one step (40px in all) and every figure stays in its column. The
  caller orders rows and keeps children with their parent through a sort.
- `LedgerThumb`: a thumbnail cell sized to the row rung, contained and
  ungraded, with optional `credit` rendered `Art · Name`.
- `Panel collapsible` (`true` or `{ defaultOpen, count }`): the head becomes a
  native Show / Hide disclosure with the count after the title. Actions and
  "How it's counted" move to the top of the body, since a disclosure summary
  must not hold other controls.

**Calendar**

- `CalendarEvent.status` (`{ tone, label }`): glyph and word in the week
  block.
- `CalendarMonth` (new part): a month grid (`month: "2026-12"`, Monday-first
  by default) with dated events, all-day `context` lines, `today` marked on
  its number, a status slot per block, and `+ n more` past `maxPerDay` (3).
  Same block device as the week view: neutral rule, accent only when
  selected, type named in text. Logic: `monthGrid`, `weekdayLabels`,
  `addIsoDays`, `isoWeekday`, `MONTH_CELL_MAX`.
