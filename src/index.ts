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
export {
  THEME_INIT_SCRIPT,
  THEME_COOKIE,
  THEMES,
  THEME_CHOICES,
  THEME_LABELS,
  resolveTheme,
  applyTheme,
  isTheme,
  isLightTheme,
  themeChoiceFromCookie,
  readThemeCookie,
  themeCookieString,
  clearThemeCookieString,
} from "./theme";
export type { Theme, ThemeChoice } from "./theme";
export { LAST_TAB_COOKIE, parseLastTabCookie, resolveLastTab, lastTabCookieString, rememberTab } from "./last-tab";
export { parseNotificationPayload, badgeText, loadEstateCounts, NOTIFY_TTL_MS } from "./notifications";
export type { AppNotifications } from "./notifications";
// ── 2027 app layer: the data parts ──────────────────────────────────────────
// Apps COMPOSE these; apps never restyle them. If one cannot do the job,
// extend it here rather than rebuilding it locally — that is how the estate
// ended up with 22 tables and 14 charts. See src/styles/ADHERENCE.md.
export { Panel, PanelGrid, revealRegionId, renderFreshness } from "./Panel";
export type { PanelProps, PanelReveal } from "./Panel";
export { durationMs, isStale, freshnessText, isFreshnessObject } from "./freshness-logic";
export type { PanelFreshness } from "./freshness-logic";
export { foldCookieName, parseFoldCookie, foldCookieString, initialFoldOpen } from "./fold-logic";
export { Field, Input, Select, Textarea, fieldIds, joinIds } from "./Field";
export type { FieldProps, InputProps, SelectProps, SelectOption, TextareaProps } from "./Field";
export { Checkbox, Radio, CheckboxGroup, RadioGroup, nextChecked } from "./Choice";
export type { ChoiceProps, ChoiceOption, CheckboxGroupProps, RadioGroupProps } from "./Choice";
export { Section } from "./Section";
export type { SectionProps } from "./Section";
export { HOW_COUNTED_LABEL, howCountedRegionId, opensFromHash, resolveHowCounted } from "./how-counted-logic";
export type { HowCounted, HowCountedProp, ResolvedHowCounted } from "./how-counted-logic";
export { Status, Notice, Delta, deltaTone } from "./Status";
export { StatusIcon, STATUS_ICON_MEANING } from "./StatusIcon";
export type { StatusIconName, StatusIconProps } from "./StatusIcon";
export type { DeltaGoodWhen } from "./Status";
export { Callout } from "./Callout";
export type { CalloutProps } from "./Callout";
export { Button } from "./Button";
export type { ButtonProps } from "./Button";
export type { ButtonConfirm } from "./ConfirmButton";
export { confirmStep } from "./confirm-logic";
export type { ConfirmState, ConfirmEvent } from "./confirm-logic";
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
  LedgerDrawer,
  SortDirection,
} from "./Ledger";
export { HScroll } from "./HScroll";
export { OWN_CLICK_SELECTOR, isOwnClickTarget, rowHasEditableCell, rowClickOpens } from "./ledger-open-logic";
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
export { Calendar, CalendarMonth, KindLine } from "./Calendar";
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
  kindLine,
  calendarLineClass,
} from "./calendar-logic";
export type { CalendarEvent, CalendarLine, LaneAssignment } from "./calendar-logic";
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

export { buildUrl, carryParams, CARRIED_PARAMS } from "./url-state";
export { useUrlState } from "./useUrlState";
export type { UrlStateCodec, UrlState } from "./useUrlState";

// ── 3.20 layout parts ───────────────────────────────────────────────────────
export { PageHead, titleWithStop, NOTCH_CLIP } from "./PageHead";
export type { PageHeadProps } from "./PageHead";
export { PageWithRail } from "./PageWithRail";
export type { PageWithRailProps } from "./PageWithRail";
export { useChromeOffset } from "./useChromeOffset";
export {
  RAIL_WIDTH,
  RAIL_BREAKPOINT,
  RAIL_GAP,
  RAIL_MIN_HEIGHT,
  RAIL_MORE_AFTER,
  RAIL_MORE_SHOW,
  CHROME_VAR,
  NONE,
  chromeOffset,
  railMaxHeight,
  railOptionOn,
  railAllOn,
  nextRailSelection,
  railMoreSplit,
  EXTERNAL_MARKS,
  externalKind,
} from "./rail-logic";
export type { ChromeBox, RailFit } from "./rail-logic";
export { Drawer, DrawerBlock, DrawerFigures, DrawerFields, useDrawer, openerSelector, rowSelector } from "./Drawer";
export type { DrawerProps, DrawerState, DrawerBlockProps, UseDrawerOptions } from "./Drawer";
export {
  OPEN_PARAM,
  DRAWER_WIDTH,
  TYPING_SELECTOR,
  drawerPosition,
  positionLabel,
  stepKey,
  isTypingTarget,
  drawerKeyAction,
  readOpenParam,
  settleOpenKey,
  OPEN_PENDING_MS,
  withOpenParam,
} from "./drawer-logic";
export type { DrawerSize, DrawerPosition, DrawerKeyEvent } from "./drawer-logic";
export { ExternalLink, markLetters } from "./ExternalLink";
export type { ExternalLinkProps } from "./ExternalLink";
export { SensitiveTag, KeyTag } from "./Tag";
export type { SensitiveTagProps, KeyTagProps } from "./Tag";
export { NameList, splitNames } from "./NameList";
export type { NameListProps, NameListSplit } from "./NameList";
export { capLabel } from "./cap-label";
export type { CapLabel, CapLabelInput } from "./cap-label";
export { FilterForm, formRowActive, resetAddress } from "./FilterForm";
export type {
  FilterFormProps,
  FilterFormRow,
  FormOptionsRow,
  FormSearchRow,
  FormToggleRow,
  FormDatesRow,
} from "./FilterForm";
export { paramList, paramText, paramOn, paramDates, dateParamNames } from "./filter-params";
export type { FilterParamSource } from "./filter-params";
export { PickList, pickSummary, pickMatches } from "./PickList";
export type { PickListProps } from "./PickList";
export { Combobox } from "./Combobox";
export type { ComboboxProps } from "./Combobox";
export {
  comboboxLabel,
  comboboxFilter,
  comboboxGroups,
  comboboxVisible,
  comboboxInit,
  comboboxStep,
  comboboxHandlesKey,
  comboboxMove,
} from "./combobox-logic";
export type { ComboboxOption, ComboboxGroup, ComboboxState, ComboboxEvent, ComboboxKey } from "./combobox-logic";
