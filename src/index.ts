export { Header } from "./Header";
export { AppLauncher } from "./AppLauncher";
export { UserMenu } from "./UserMenu";
export type { ProfileLink } from "./usermenu-logic";
export { SubNav, isActiveTab, startsNewGroup, inlineTabClassName } from "./SubNav";
export type { SubNavTab } from "./SubNav";
export { Breadcrumb } from "./Breadcrumb";
export { segmentKind, segmentCase, isCurrentPage } from "./breadcrumb-logic";
export type { BreadcrumbItem, SegmentKind } from "./breadcrumb-logic";
export { APPS, FLOOR_APPS, visibleApps } from "./apps";
export type { AppEntry, ShellUser } from "./apps";
export { SearchBar } from "./SearchBar";
export { visibleResults, groupByApp } from "./searchbar-logic";
export type { SearchResult, SearchResultApp } from "./searchbar-logic";
export { ThemeToggle } from "./ThemeToggle";
export { THEME_INIT_SCRIPT, THEME_COOKIE, resolveTheme, applyTheme } from "./theme";
export type { Theme } from "./theme";
export { LAST_TAB_COOKIE, parseLastTabCookie, resolveLastTab, lastTabCookieString, rememberTab } from "./last-tab";
export { parseNotificationPayload, badgeText, loadEstateCounts, NOTIFY_TTL_MS } from "./notifications";
export type { AppNotifications } from "./notifications";
// ── 2027 app layer: the data parts ──────────────────────────────────────────
// Apps COMPOSE these; apps never restyle them. If one cannot do the job,
// extend it here rather than rebuilding it locally — that is how the estate
// ended up with 22 tables and 14 charts. See src/styles/ADHERENCE.md.
export { Panel, PanelGrid, revealRegionId } from "./Panel";
export type { PanelProps, PanelReveal } from "./Panel";
export { Field, Input, Select, Textarea, fieldIds, joinIds } from "./Field";
export type { FieldProps, InputProps, SelectProps, SelectOption, TextareaProps } from "./Field";
export { Section } from "./Section";
export type { SectionProps } from "./Section";
export { HOW_COUNTED_LABEL, howCountedRegionId, opensFromHash, resolveHowCounted } from "./how-counted-logic";
export type { HowCounted, HowCountedProp, ResolvedHowCounted } from "./how-counted-logic";
export { Status, Notice, Delta, deltaTone } from "./Status";
export type { DeltaGoodWhen } from "./Status";
export { Callout } from "./Callout";
export type { CalloutProps } from "./Callout";
export { Button } from "./Button";
export type { ButtonProps } from "./Button";
export { buttonClassName, pressedClassName } from "./button-logic";
export type { ButtonVariant, ButtonSize } from "./button-logic";
export type { StatusProps, NoticeProps, StatusTone } from "./Status";
export { Kpi, KpiRow } from "./Kpi";
export type { KpiProps, KpiState } from "./Kpi";
export {
  Ledger,
  LedgerBar,
  LedgerThumb,
  EXPAND_COLUMN_WIDTH,
  barPercent,
  detailPanelId,
  expandLabel,
  headerGroups,
  heatStep,
  isMonoColumn,
  isRowHeader,
  isWrapColumn,
} from "./Ledger";
export type {
  LedgerProps,
  LedgerColumn,
  LedgerRow,
  LedgerExpand,
  LedgerDetail,
  LedgerGroupHeading,
  LedgerBarProps,
  SortDirection,
} from "./Ledger";
export { Filters, Segmented, RangePicker } from "./Filters";
export type {
  FiltersProps,
  FilterDimension,
  FilterRangeDimension,
  FilterSearchDimension,
  AnyFilterDimension,
  RangePickerProps,
  SegmentedProps,
} from "./Filters";
export {
  ALL,
  FILTER_LABEL_WIDTH,
  FILTER_COLLAPSE_AFTER,
  filterSummary,
  hasActiveFilters,
  isAllSelected,
  nextSelection,
  shouldCollapse,
  standardRangePresets,
  formatRange,
  formatDay,
  matchPreset,
  isValidRange,
  isIsoDate,
} from "./filters-logic";
export type { FilterOption, ActiveDimension, DateRange, RangePreset } from "./filters-logic";
export { Chart, ChartTable, ChartLegend, ChartLineLegend, ChartMultiples, ChartNotes, chartHatchId } from "./Chart";
export type { ChartProps, ChartView, ChartMultiplesProps } from "./Chart";
export { ChartPanel } from "./ChartPanel";
export type { ChartPanelProps } from "./ChartPanel";
export {
  CHART_SERIES_BUDGET,
  CHART_SERIES_CEILING,
  SERIES_GREY,
  seriesBudgetError,
  chartConfigError,
  seriesColour,
  pointColour,
  greySeriesCount,
  accentSeriesCount,
  chromaticSeriesCount,
  accentPointCount,
  stackTotals,
  stackSegments,
  targetValues,
  markerIndex,
  sharedCeiling,
  xValueScale,
  yDomain,
  yTicks,
  yScale,
  xScale,
  band,
  niceCeiling,
  niceStep,
  hasValue,
  seriesValues,
  valueRuns,
  foldSeries,
  foldRank,
  OTHER_KEY,
  intervalDomain,
  TAIL_LABEL,
  inTail,
  bandList,
  bandRuns,
  bandValues,
} from "./chart-logic";
export type { Series, Point, ChartKind, ChartTarget, ChartMarker, StackSegment, ChartFold, ChartBand } from "./chart-logic";
export { Calendar, CalendarMonth } from "./Calendar";
export type { CalendarProps, CalendarMonthProps, CalendarMonthEvent } from "./Calendar";
export {
  DAY_START_MIN,
  DAY_END_MIN,
  LANE_GUTTER,
  OWNER_COLLAPSE_AFTER,
  overlaps,
  clusterEvents,
  assignLanes,
  layoutEvents,
  laneGeometry,
  isOutOfHours,
  busiestDay,
  shouldCollapseOwners,
  monthGrid,
  weekdayLabels,
  addIsoDays,
  isoWeekday,
  MONTH_CELL_MAX,
} from "./calendar-logic";
export type { CalendarEvent, LaneAssignment } from "./calendar-logic";
export { RecordCard, RecordGrid } from "./RecordCard";
export type { RecordCardProps, RecordImageKind } from "./RecordCard";
export {
  DEFAULT_K,
  SKIN_TARGET,
  SKIN_P99_MAX,
  SKIN_MAX,
  exposureFor,
  isSuspectK,
  gradeFilter,
  skinWithinCeilings,
} from "./portrait-grade";

export {
  DENSITY_COOKIE,
  DENSITY_INIT_SCRIPT,
  DENSITY_METRICS,
  applyDensity,
  densityCookieString,
  densityMetrics,
  resolveDensity,
} from "./density";
export type { Density } from "./density";
export {
  CHROME_INIT_SCRIPT,
  SCALE_COOKIE,
  SCALE_CHOICES,
  SCALE_STEPS,
  scaleForWidth,
  scaleValue,
  resolveScale,
  scaleCookieString,
  applyScale,
  SCALE_RUNGS,
  stepScale,
  scaleStepDisabled,
  scaleLabel,
} from "./scale";
export type { Scale } from "./scale";

export { buildUrl } from "./url-state";
export { useUrlState } from "./useUrlState";
export type { UrlStateCodec, UrlState } from "./useUrlState";
