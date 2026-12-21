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

### 3.36.0 (minor)

Portal themes: six per-person themes plus "Match my device", up from light and dark. Same `cgsi-theme` estate cookie, same pre-paint script, no consumer change needed to keep working. Tests in `src/theme.test.ts` and `src/theme-contrast.test.ts`.

- Theme ids: `dark` (default), `light`, `dim`, `slate`, `hc-dark`, `hc-light`. Each is a token-override block in `brand.css` on `html[data-theme="<id>"]`, overriding existing tokens only. The two new hexes are slate's `--color-bad` `#ff9a92` and `--color-info` `#93b8ff`.
- `light` and `hc-light` are the light family. `isLightTheme()` replaces every `theme === "light"` check; `base.css` gives both `color-scheme: light`. `hc-light` restates every token the light block does, and a test holds it to that.
- `UserMenu` swaps the light/dark item for a Theme radio group (`menuitemradio`, check glyph plus `aria-checked`). "Match my device" deletes the cookie (`clearThemeCookieString`) and stamps the OS preference. The menu stays open on a pick.
- `ThemeToggle` now toggles family: any light-family theme goes to `dark`, any dark-family one to `light`.
- `applyTheme` takes a `ThemeChoice` (`Theme | "system"`). New exports: `THEMES`, `THEME_CHOICES`, `THEME_LABELS`, `isTheme`, `isLightTheme`, `themeChoiceFromCookie`, `readThemeCookie`, `themeCookieString`, `clearThemeCookieString`, `ThemeChoice`.
- `CHROME_INIT_SCRIPT` knows the six ids, and its cookie match is anchored at the value's end, so `cgsi-theme=darkish` (or `cgsi-scale=1.155`) is junk and falls through to the default rather than matching on its prefix.
- Every theme clears 4.5:1 for text, text-2, text-3, accent and the four status hues on surface and surface-2. Series ramps hold ΔE2000 15 across normal and simulated protan, deutan and tritan vision on every ground.
- Known: slate's good `#a8d08d` and bad `#ff9a92` measure ΔE2000 2.0 under simulated deuteranopia, against 10.1 for the dark set's worst pair. Status never relies on colour alone, but see the PR for the measured alternative.

### 3.35.0 (minor)

`Combobox`: a single-pick searchable list, for one value out of a long list in a write form. Asked for by Home's bursary scoring form (country or region, about 100 median-income rows). Not `PickList`, which stays the multi-pick for filter forms. Tests in `src/combobox-logic.test.ts` and `src/v335.test.tsx`. Nothing existing changes.

```tsx
<Combobox id="country" name="country" label="Country or region" required
  options={rows.map((r) => ({ value: r.code, label: r.name, group: r.region, disabled: !r.approved, reason: "Waiting for approval" }))}
  defaultValue={saved?.country} />
```

- Its own field (label, `hint`, `error` behind ✕, the word "required"), through `Field`. `value` / `onChange(value | null)` controlled, or `defaultValue` for a server form.
- Opens on focus, ↓ or typing, and lists every option under its group headings in the given order. Typing narrows with `pickMatches` (any words, any order, case and accents ignored); `pickMatches` now lives in `pick-logic.ts` and `PickList` re-exports it unchanged.
- ↓ / ↑ walk enabled rows only, Home / End jump, Enter picks, a click picks. Escape and blur put the committed label back and change nothing. Empty the box and press Enter to clear.
- Disabled rows show, cannot be picked, and say why (`reason`). The committed row carries ✓; the keyboard row a 3px inside rule as well as the tint.
- ARIA 1.2 combobox: `role=combobox` with `aria-expanded`, `aria-controls`, `aria-activedescendant`; `role=listbox` of `role=option` rows with `aria-selected` and `aria-disabled`; headings label their `role=group`. The list is capped at 280px and scrolls inside itself.
- With no script it is a native `<select>` with `<optgroup>`s and disabled options, same name and id. Script swaps it for the combobox, which posts through a hidden input; the text box has no name.

### 3.34.0 (minor)

- `HScroll` (and so `Ledger wide topScrollbar`): the bottom scrollbar now floats. It sticks to the foot of the window while any of the table is on screen and comes to rest under the table at its end, so a long table can be scrolled sideways from wherever the reader is. The table's own bar is hidden while it overflows, so there are two bars, not three; the top mirror is unchanged. Asked for on Academic Ops' onboarding and admissions boards. Tests in `src/v334.test.tsx`.

### 3.32.0 (minor)

- `button` and `code` in `base.css` are now inside `@layer base`. Unlayered, `button { font: inherit }` beat every font utility on a `<button>`, so the package `Button` rendered in the body face at its parent's size instead of mono 11px caps (visible wherever the surrounding text is not about 13px, such as a wide `Drawer`). A link `Button` was unaffected. Expect every `<button>` Button to settle at its designed size; a plain `<button>` with no utilities still inherits. Tests in `src/v332.test.tsx`.

### 3.31.0 (minor)

- `StatusIcon` shapes are now Lucide's (ISC, inlined): 24-unit grid, 2px round strokes. The seven existing names keep their meanings, with new drawings (clipboard-list, calendar-x, user-pen, circle-check, circle-arrow-down, lock, circle-dashed).
- New names: `academic`, `withdrawal`, `past-due`, `absence`, `extension`, `last-opened`, `risk`, `register`, `grade` (student signals and risk), and `u18`, `lss`, `rpl`, `consent`, `returning`, Academic Ops' student flags with its exact paths, so a flag looks the same in every app. Academic Ops can move `FlagBadges` onto these.
- `error` is now a solid square in the tone with the shape knocked out (it was a filled outer shape). Every other tone is the outline. Tests in `src/v331.test.tsx`.

### 3.30.0 (minor)

- `FilterDimension.select`: draw a single-pick row as a select whatever its length, in the bar and the rail. For a short row that still costs too much height, such as a rail above a long list. Ignored on a `multi` row.
- A folding `Panel`'s title now sits beside its − / + button. The head is `justify-between`, so a folded panel with no right-hand items pushed its title to the far right.

### 3.29.2 (patch)

`StatusIcon`: the hover card allows for display scale (`zoom` on `<html>`, scale.ts). At 125% the card drew 1.25× away from its icon, because the icon's rect is in zoomed pixels and the card's position was zoomed again.

### 3.29.1 (patch)

`StatusIcon`: the hover card is portalled to `<body>`. Inside a transformed parent (Home's rail slot) `position: fixed` was relative to that parent, and the card drew at the bottom of the page instead of beside the icon.

### 3.29.0 (minor)

`StatusIcon`: a status as a small icon with a hover card, for a cell or rail too narrow for `Status`. The estate's **one** icon set: an app that needs one of these meanings as an icon uses the name here, never its own SVG. Tests in `src/v329.test.tsx`. Nothing existing changes.

| Name | Shape | Means |
| --- | --- | --- |
| `roll` | clipboard | Attendance (a roll) not filed for a past lesson |
| `availability` | calendar with ! | Availability not filed |
| `profile` | person | Profile incomplete |
| `on-target` | circle with tick | On target |
| `below-target` | circle with down arrow | Below target |
| `closed` | padlock | Closed or finished |
| `no-data` | dashed circle | Nothing recorded yet |

- Status's rule (glyph and word, colour third) is kept by other means: **shape** says what it is, **fill** says how bad (error is drawn filled, every other tone in outline), the **word** is the required `label` (the accessible name and the card's head), and a `count` rides beside the icon in text (9+ above nine).
- Hover or keyboard focus opens the card: `label` as its head, optional `detail` under it. It is `position: fixed` beside the icon (flipping left near the right edge), so a scrolling rail or a Ledger cell cannot clip it. Hairline, no shadow.
- ⛔ Do not reuse a shape for a second meaning or add an app-local icon for one of these. A new meaning gets a new name here.

### 3.25.0 (minor)

`PickList`: a searchable multi-pick for long filter rows. `FilterForm` now draws a multi row with more than six options with it, in place of the 3.23 chips with "+ n more" (a 68-role list in the People rail was about 3,000px tall and pushed Apply off the page). Tests in `src/v325.test.tsx`; one 3.23 test updated.

- Closed, it is one box with the summary: "Any role", "Mentor", "2 picked · Mentor, Pay data approver" (`FormOptionsRow.none` sets the empty wording).
- Open, the options sit in a box capped at 280px that scrolls, as the app's square checkboxes (Choice) with counts.
- With script, a find box at the top narrows the list (any words, any order, case and accents ignored) and the summary follows the ticks live. The find box has no name, so it never lands in the address, and Enter in it does not submit. Hidden options still post.
- With no script it is a plain details of checkboxes and works the same, minus the find box.
- Single rows and multi rows of six or fewer are unchanged.

### 3.24.0 (minor)

`RecordCard imageKind="video"`: a video still, for a grid of videos (the marketing app's Video library). Tests in `src/v324.test.tsx`. Every existing render is unchanged (backcompat snapshots untouched).

- 16:9, cropped to fill (YouTube's `hqdefault` is 4:3 with the frame letterboxed, so cover removes the bars), full colour: no grade, no scrim, no play overlay. Lazy-loaded. Alt defaults to "", because the title beside it names the video.
- `imageHref` links the still to the video, out of the tab order and hidden from assistive tech, so the title stays the record's one link.
- On a video card the name wraps when it is an `ExternalLink` (nowrap for inline use, which ran long titles off the card). Other cards are unchanged; an `ExternalLink` name on them still does not wrap.

### 3.23.0 (minor)

`FilterForm`: the filter bar as a plain GET form, for a server page whose filters should be the address (the Console's People, Logins, Sign-in log and View log). New part; `Filters` is unchanged. Tests in `src/v323.test.tsx`.

- Server-safe, no script: posts with GET to `action` (default this page), so a filtered view can be bookmarked and shared. One primary Apply button; Enter in the search box submits.
- Rows: options (single: radio chips with All, or a native select past six; multi: checkbox chips, the rest behind a native "+ n more" disclosure that opens when one of them is picked), `search`, `toggle` (one yes/no chip posting `key=1`) and `dates` (two native date inputs posting `key_from` and `key_to`).
- Same label column, chip box, summary line and rail layout as `Filters`; the selected state is drawn from `:checked`, so it shows before Apply. Reset goes to the action with only `keep` (hidden values such as the kind tab).
- Read it back with `paramList`, `paramText`, `paramOn` and `paramDates` (Next's `searchParams` record or a URLSearchParams). Empty values read as absent; a reversed date span is swapped; `paramList(sp, key, allowed)` drops values not offered.
- 🔴 Option values land in the address and the logs: keys and ids, never names or emails.

### 3.22.0 (minor)

Three parts the Console drew page-local on its access tabs (gap list in the Console 2027 mockups). All new, nothing existing changes. Tests in `src/v322.test.tsx`.

- `SensitiveTag`: a dashed-outline word ("Sensitive") for a key-only permission. A mark, not a status: no tone, glyph or hue, so it never reads as alarm. Says why to assistive tech and on hover.
- `KeyTag`: a solid hairline `<code>` chip for a literal key (`pay_data.read`), mono at the data size, never uppercased. Solid for a key, dashed for sensitive, so the two differ by shape when they sit side by side.
- `NameList` and `splitNames`: a one-line list of names for a ledger cell, "Mentor, Pay data approver + 2 more". Never "+ 1 more" when the name is at hand. Every name rides in `title` and an sr-only line; pass `total` when the server sent only the first few.
- `capLabel({ shown, cap, more | total })`: the capped state for a panel head. `count` for the title ("100+", "1,284") and `note` for the freshness ("First 100 shown"), so the cap is stated above the list instead of under row 100. Fetch cap + 1 rows and pass `more: rows.length > cap`.

### 3.21.0 (minor)

- `SubNav onNavigate`: pass the router's push (`onNavigate={router.push}`, from the app's own client component) and a tab click switches pages inside the app instead of loading a whole new page. Cmd/ctrl/shift/alt and middle clicks still open a new tab, the last-tab cookie is still written, and the markup is unchanged. Omitted, every tab is a plain page load, as before. ⚠️ With it on, the tab row stays mounted, so anything fetched once on mount (notification badges) must refetch when the path changes. Same click contract as `Breadcrumb onNavigate`; the shared check is `isModifiedClick` in `src/modified-click.ts`. Tests in `src/v321.test.tsx`.

### 3.20.1 (patch)

- Crowded chart x labels thin to every k-th label, counted back from the last (the latest period always shows), at most 8 and never more than fit. They used to drop to first and last only, so a 13-month chart named two months. When fewer than three fit, first and last only, as before. One snapshot updated in `src/backcompat.test.tsx` (12 weekly bars: W2, W4 … W12 instead of W1, W12). Test in `src/chart-pixel-text.test.tsx`.

### 3.20.0 (minor)

The layout parts the 2027 app rebuilds need: the filter rail, the record drawer, the ledger opener and the page head, plus the 3.19 leftovers and the 3.20 parts. Every new prop defaults off, and every existing call builds unchanged. Two existing behaviors change on purpose (both owner rulings, 8 Dec 2026): a `Ledger detail` row with no editable cell now also expands from a click anywhere on the row, and one-line ledger cells cap at `--ledger-cell-max` so the ellipsis fires (the one snapshot updated in `src/backcompat.test.tsx`). Tests in `src/v320.test.tsx` and `src/adherence.test.ts`.

**Fixes from the first app builds** (tests in `src/v320-fixes.test.tsx`)

- A `wide` Ledger with an opener column holds that column at an exact 32px, so the pinned name cell no longer slides over the next column.
- `FilterDimension.all: false` drops "All" from a required single choice (chips and select, bar and rail). Default unchanged; ignored on multi rows.
- Adherence: a Ledger inside a `Drawer` body or a `DrawerBlock` counts as on a surface (no pragma).
- `Panel foldOpen` / `onFoldChange` open or fold a `fold` panel from code, over the saved cookie.
- `RecordCard selected` (inset accent frame plus `aria-current`); `SubNav inline` tab `count` / `countLabel` (mono number, read out to screen readers).
- `useDrawer` holds a `?open=` key the list has not loaded yet and opens it when `keys` include it (`pendingMs`, default 10s).
- `useUrlState` writes keep the drawer's `open` param (codec `carry`, default `["open"]`), or every param outside the codec's `owns` list.

**Filter rail** (`PageWithRail`, `Filters layout="rail"`)

- `<PageWithRail rail={<Filters layout="rail" ... />} count="184 students" railExtra={...}>{main}</PageWithRail>`: a 272px sticky left rail beside the main column. Sticky under the Header plus the tab bar, measured (`useChromeOffset` reads every `[data-shell-chrome]` element, which `Header` and the sticky `SubNav` now carry, and writes `--shell-chrome-h`). Near the end of the page the rail shrinks and scrolls inside itself so its head never slides under the header (`railMaxHeight`). Below 1100px it returns to the top. `railExtra` takes extra sections under the filters (a master list that drives the page), each on its own rule.
- `Filters layout="rail"`: label above, one option per line with the count right-aligned, the summary and Reset at the foot. A `multi` row keeps its chips (never a select): All lights only while every option is on and toggles them all (`NONE` is the all-off selection, read by the usual `includes` filter as "match nothing"); a row over eight options shows six and puts the rest behind "+ n more", expanded at once if a hidden option is selected. `RangePicker` takes `block`.
- `ExternalLink`: the destination's mark before the label (a two-letter mono badge worked out from the host, or `mark={{ src }}`), ↗ kept after it, new tab with `noopener`.

**Drawer** (`useDrawer`, `Drawer`, `DrawerBlock`, `DrawerFigures`, `DrawerFields`)

- `const drawer = useDrawer({ keys })` and `<Drawer state={drawer} eyebrow title size band summary foot>`: one per page, from the right, under the chrome, non-modal, the list never reflows. The open key lives in `?open=<key>` (History API, no server re-render) so a record is linkable and loads open; `defaultOpen` renders it open on the server. Esc closes (the Close button says Esc); ↑ / ↓ step through `keys` with "n of N" and ↑ ↓ buttons, ignored while typing and with a modifier; stepping scrolls the opened row into view. Focus moves to Close on open and back to the row's opener on close.
- `size="wide"` (to 1180px): the body at the ground (`--color-bg`) in 15px type, `band` across the top on `--color-surface-2`, `summary` left and the work right, stacking below 1100px, `foot` actions across the foot. `DrawerBlock restricted="People team"` prints "Restricted · People team" and an inset edge rule.

**Ledger**

- `drawer={{ label, onOpen, openKey?, canOpen? }}`: a › opener column with `aria-expanded`, replacing `expand` / `detail` on that table. The open row takes the tint and a 2px inside rule (`LedgerRow.open`, or set from `openKey`). A row with no editable cell opens from anywhere on the row; links and controls keep their own click; a text selection is not a click. `LedgerColumn.editable` marks an editable cell, and such a row opens only from ›. The same rule now holds for `detail` rows.
- `?open=<key>` on a page with no drawer opens that row's `detail` and scrolls to it.
- `LedgerRow.subtotal`: full ink, medium weight, a strong rule above, no opener; several per table. `total` stays the one grand total.
- `wrap`: prose cells wrap, mono and numeric cells stay on one line, for narrow panels.
- Truncate fix: one-line cells take `max-width: var(--ledger-cell-max)` (320px) unless the column has a `width`, so the ellipsis fires in auto-layout tables. Apps can drop local `max-w-[56ch]` workarounds.
- `wide topScrollbar`: a mirrored scrollbar above a wide table and a floating one at the foot of the window (`HScroll`), shown only while it overflows.

**PageHead**: crumb (Breadcrumb items or a node), the title in the display face at 40 with its full stop added to plain text (`titleWithStop`), the notched bar, the lede, and an `aside` slot for route tabs.

**Panel**: `freshness={{ at, staleAfter: "26h", source }}` writes "Updated 7 Dec 11:30 · Source" and adds an "Overdue" status word past the limit (also on `Section` and `ChartPanel`). `fold` / `fold="closed"` folds the panel to its head with a − / + button and a head click, remembered per page in a cookie unless `foldNoStore`.

**Forms**: `Checkbox`, `Radio`, `CheckboxGroup`, `RadioGroup`: square native inputs, checked shown by a glyph as well as the fill, groups as a fieldset with the Field look. `Button confirm={{ title, body, verb }}`: two clicks, the verb on the button, no browser dialog; Cancel takes focus, Esc and a click elsewhere back out.

**Calendar**: `line` on week and month events, and `KindLine` for kind cells: Yours solid, School / CGSI event / Term date double, Marking due dashed, Marker dotted, Community hairline (`kindLine`). Neutral ink, no new hues.

**Adherence** (all advisory, so no app fails CI mid-migration): `filters-off-rail` (a `Filters` with no rail and not in a panel head), `rebuilt-drawer` (the `.drawer*` classes in a className), `browser-confirm` (`window.confirm`); `rebuilt-part` also names `Drawer`, `PageHead`, `PageWithRail` and `FilterRail`.

### 3.19.0 (minor)

First slice of the 3.19 scope: status chips, one panel-head order, ledger group headings that read as sections, dark-theme separation, and two bar fixes. Light theme renders as before except where noted (the status chips and the bar track). No consumer code changes are needed: every new prop defaults so current calls render the new layout. FilterRail, Drawer, the Ledger opener, PageHead, calendar line styles, `Ledger wrap` and the truncate fix remain for later 3.19.x / 3.20. Tests in `src/v319.test.tsx`.

- **Status chips.** `Status` error, warning and info sit in a light tint of their own tone (`--color-bad-chip`, `--color-warn-chip`, `--color-info-chip`: 8% of the tone through `color-mix`), square, 2px × 6px padding, glyph kept inside with the word. Success and neutral are unchanged. 8% is the most that keeps every tone at 4.5:1 as 11px text on both surfaces in both themes.
- **Panel head order** (owner ruling 8 Dec 2026). `Panel`, `ChartPanel` and `Section`: the title sits alone on the left; on the right, in order, the status, the freshness, the "+ How it's counted" toggle, then the actions and the reveal toggle. New optional `status?: ReactNode` prop on all three. The toggle is a quiet text button with the +/− glyph before the words (no underline); the method still opens directly under the head. The deprecated href form of `howCounted` keeps its look and moves to the right with it. The right group right-aligns when it wraps.
- **Ledger group headings read as sections** (owner ask 8 Dec 2026). The heading is the display face at 16px semibold in full ink (the count stays mono caps 10px), on a 2px rule; every heading but the first takes 40px of air above it, and the row above it (or its open detail row) drops its hairline. `LedgerDetailRow` takes an optional `beforeGroup`.
- **Dark-theme separation, by token** (owner ask 8 Dec 2026). `--color-text-3` lifts to `#a19f98` in dark (light keeps `#5b6160`). Panels and KPI tiles carry a 1px `--color-edge` (`#263030`), drawn as an inset outline so nothing changes size. KPI tiles sit on `--color-tile` and Ledger header rows on `--color-ledger-head` (`--color-ledger-head-pinned` under a `wide` ledger's pinned cell), all `--color-surface-2` in dark. Light sets the edge and header band transparent and the tile to the panel white. Panel heads already carried a rule under them, so that part needed no change. No new hues.
- **Kpi target bar is grey in every state.** Below target no longer turns the fill red, so hue is not the only channel: the bar shows the distance to the target tick, and the signed "−n to target" line says it is below.
- **Bar track reads on any ground.** `LedgerBar` and the Kpi target bar use a new `--color-track` (the text ink at 12% through `color-mix`) in place of `--color-surface-3`, which is the `Callout`'s own ground, so a bar inside a Callout lost its track and the target tick floated. The track now steps off whatever it sits on: lighter in dark, darker in light.
- Apps that worked around the last two locally can drop those overrides once they take 3.19.0.
- Snapshots in `src/backcompat.test.tsx` updated for the markup that changed on purpose: the chip classes on three tones, the panel edge, the head's new structure (`data-panel-head`, `data-panel-head-right`, the href link moving right), and the ledger header band.

### 3.18.1 (patch)

- **Page width cap back to 1920px.** `--content-max` returns from 1680px (3.15.0) to 1920px, the value every app on 3.13 or older still uses, so the apps that bumped (marketing, leadership) stop reading narrower than the rest of the estate. Owner direction, 7 Dec 2026. Header and tab bar unchanged (full width). Pinned in `src/brand-tokens.test.ts`.

### 3.18.0 (minor)

The parts the Leadership app's approved 2027 mockup (Board and Targets) needs. Every addition is opt-in: an existing call renders the markup it did in 3.17.0, asserted by `src/backcompat.test.tsx` with no snapshot updated. Tests in `src/v318.test.tsx` and `src/adherence.test.ts`.

**Form fields** (new, `src/Field.tsx`, server-safe: no hooks, no context)

```tsx
<Field id="f-metric" label="Metric" hint="Sets the unit for the value." required>
  <Select mono options={metrics.map((m) => ({ value: m }))} />
</Field>
<Field id="f-value" label="Target value" error={errors.value} required>
  <Input mono inputMode="decimal" unit="% of leads" />
</Field>
<Field id="f-eff" label="Effective from" required>
  <Input mono type="date" />
</Field>
<Field id="f-note" label="Note">
  <Textarea placeholder="Why this number, and when it should be reviewed." />
</Field>
```

- **`Field`** `{ id: string; label: ReactNode; hint?: ReactNode; error?: ReactNode; required?: boolean; children: ReactElement; className? }`. Clones its one control with `id`, `required`, `aria-invalid` (on an error) and `aria-describedby` (error, then hint, then anything the control already had). Label: mono caps 10px text-3, `<label for>`. Required is the word "required" after the label, never an asterisk. The error prints under the control behind the error glyph (✕) in `--color-bad`, and the control's border turns `--color-bad`: never hue alone. The caller gives the `id` (`useId` is not available in a server component).
- **`Input`** (all `<input>` props) plus `unit?: ReactNode` (a joined box after the value, mono 11 text-3, its id `<id>-unit` added to `aria-describedby`) and `mono?: boolean` (Plex Mono for keys, codes, numbers, dates).
- **`Select`** (all `<select>` props) plus `options?: { value; label?; disabled? }[]` or `<option>` children, and `mono`. Native, so the keyboard and the platform picker work with no script; the platform arrow is replaced by a `▾` text glyph.
- **`Textarea`** (all `<textarea>` props, 3 rows by default) plus `mono`. Wraps, 72px minimum, resizes vertically.
- The control box is the button box (30px, 26 compact), 1px `--color-border`, no fill, square; hover `--color-border-strong`; focus a 2px `--color-accent-mark` outline at 3px offset, no glow. In `components.css` as `.field-control.field-control`: the doubled class beats base.css's unlayered `main input[type="text"]` without touching the focus ring other apps still use.
- Helpers `fieldIds(id)`, `joinIds(...ids)`.
- **Adherence: `rebuilt-form-control`** (advisory) reports a raw `<input>`, `<select>` or `<textarea>` in an app. Checkbox, radio, file, range, colour, hidden and button inputs have no part yet and are not reported.

**`LedgerBar`: target tick and dashed comparator**

```tsx
<LedgerBar value={3.1} max={6} target={4} comparator={3.9} label="3.1% against a 4.0% target; 3.9% including Drawing Foundations" />
<LedgerBar size="hero" value={3.6} max={6.6} target={4.5} comparator={4.4} label="…" />
```

- `target?: number`: a 2px paper tick at the target, 4px proud of the track. `comparator?: number`: a dashed `--color-series-2` outline from zero to the value (a line style, not a second fill). Both on the bar's own `max` scale.
- `label?: string`: the bar becomes `role="img"` with that name. Without it the bar stays aria-hidden, as before, and the row's cells must carry the figures. Give one whenever the bar shows a target or comparator the cells do not.
- `size?: "row" | "hero"`: hero is an 8px block, for the hero figure on a callout. Exported `barPercent(value, max)`, type `LedgerBarProps`.

**`Ledger`: group heading rows and uncontrolled detail rows**

```tsx
<Ledger
  columns={columns}
  rows={[{ key: "t1", heading: { title: "enrolment", meta: "students · 4 rows" }, … }, …]}
  detail={{ render: (r) => r.note ?? null, label: () => "Show the full note" }}
/>
```

- **`LedgerRow.heading?: { title: ReactNode; meta?: ReactNode }`** draws a full-width `<th scope="rowgroup">` row above that row: the key in mono at the data size in full ink, the unit and count in mono caps text-3, on a strong hairline. Put the unit there when groups differ in unit. A heading, not a record: no cells, toggle, hover or sort. The caller orders rows, as for `child`.
- **`detail?: { render: (row) => ReactNode; label?: (row) => string; defaultOpen?: ReadonlySet<string> }`**: a `+` / `−` toggle in the toggle column opens a full-width detail row in place. Uncontrolled and server-renderable: each row that opens is its own `<tbody>` holding its state in a small client island (`src/Disclosure.tsx`), so a server page can use it, which `expand` (controlled, needs an `onToggle` function) cannot. `aria-expanded` / `aria-controls` on a real button, sr-only label "Show details for <row name>" by default, `render` returning null draws no toggle. Closed detail rows are hidden by CSS on screen and print expanded. `expand` wins when both are set. `Ledger.tsx` itself still has no hook, context or `"use client"` (asserted by `ledger.test.ts`).

**`Chart`: hatched band, single-point interval bar, dashed tail, line legend**

```tsx
<Chart
  kind="line"
  title="Lead to enrolment conversion"
  series={[
    { key: "h", label: "Headline", accent: true, tailFrom: 4, tailLabel: "still maturing", points },
    { key: "df", label: "Incl. DF", previous: true, points: withDf },
  ]}
  band={[
    { label: "Projected range", low: [null, null, null, null, 3.6, 3.4, 3.1, 2.8, null], high: [/* … */] },
    { label: "2.6 to 4.8%", low: [/* null… */ 2.6], high: [/* null… */ 4.8] },
  ]}
  target={{ value: 4.5, label: "Target 4.5%" }}
  legend="lines"
/>
```

- **`band?: ChartBand | ChartBand[]`**, `ChartBand = { label: string; low: (number | null)[]; high: (number | null)[] }`, line kind only. Consecutive categories with both ends draw one area filled with a 45° hatch pattern in `--color-series-3`, its edges dashed in text-3; a category on its own draws as a **single-point interval bar** (12px, hatched, dashed outline), unjoined. Each band is labelled beside its last run. Hatched, never tinted: the standard allows no wash outside a selected row, and texture reads without colour. Two ranges that must not join are two bands. Band values enter the domain. Refused with a reason on other kinds and when a low is above its high.
- **`Series.tailFrom?: number`** and **`tailLabel?: string`** (default "provisional"), line kind only: segments into points from that index are dashed (`3 2`), those points take hollow square markers and the points before take filled ones. The table writes the tail's word beside each tailed period. Refused with a reason on other kinds.
- **`legend?: "lines"`**: a legend whose swatches draw the mark: a solid line per series, a dashed one for a previous period, a second dashed entry "<label>, <tailLabel>" for a tail, the hatch for each band, the dashed paper target. Direct labels still draw. Also exported as `ChartLineLegend`.
- `ChartTable` takes `bands?: ChartBand[]` (one column each, "low to high"), and `ChartPanel` passes its `band` through, so the table view carries the range. New exports: `ChartLineLegend`, `chartHatchId`, `bandList`, `bandRuns`, `bandValues`, `inTail`, `TAIL_LABEL`, type `ChartBand`. The hatch pattern's id derives from the chart's `title`.

**`Panel reveal`: a body behind a pressed head toggle**

```tsx
<Panel title="Archived targets" id="archived" freshness="14 rows · superseded" reveal={{ label: "Show archived", openLabel: "Hide archived" }} flush>
  <Ledger … />
</Panel>
```

- `reveal?: { label: string; openLabel?: string; defaultOpen?: boolean }`. A secondary `Button`-register toggle at the right of the head (after freshness and actions); open, it takes the pressed register and the open word, so the state is in the word as well as the look. Collapsed by default, `aria-expanded` and `aria-controls` (`<id>-body` with a panel id; generated otherwise). Prints expanded and drops the toggle. Same client-island pattern as "How it's counted"; the panel stays a server component and works beside `howCounted`. Ignored on a `collapsible` panel (that folds the whole panel behind its head). Exported `revealRegionId`, type `PanelReveal`.

**`Kpi bare`: a figure inside a panel**

- `Kpi bare?: boolean` drops the tile padding, so figures sit on the panel's own padding (the mockups' `.fig`) with no card in a card. Kpi never had a surface; inside a Panel the doubled padding was the problem. `KpiRow bare?: boolean`: no tile surfaces, a 16px auto-fit grid (160px minimum), every child cloned `bare`; combines with `as="dl"`.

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
  `"video"` (v3.24: a video still, 16:9, cover, full colour, no grade; pass
  `imageHref` to link it to the video).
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
