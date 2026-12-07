/** @jsxRuntime automatic */
/**
 * Backward compatibility, asserted as rendered markup.
 *
 * 🔴 FIFTEEN APPS UPGRADE BY TAG. A minor release that adds props must render
 * every EXISTING call exactly as the previous release did, or the bump is a
 * silent visual change across the estate. These snapshots were recorded
 * against v3.13.2 BEFORE the v0.2 parts were added, so any diff here is a
 * change to an existing caller's screen. ⛔ Do not update them with `-u` to
 * make a red run go green: find out which existing render moved first.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Chart, ChartTable } from "./Chart";
import { ChartPanel } from "./ChartPanel";
import { Filters, Segmented } from "./Filters";
import { Status, Notice, Delta } from "./Status";
import { RecordCard, RecordGrid } from "./RecordCard";
import { Panel, PanelGrid } from "./Panel";
import { Ledger } from "./Ledger";
import { Calendar } from "./Calendar";
import type { Series } from "./chart-logic";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

const months = ["Jan", "Feb", "Mar", "Apr", "May"];
const pts = (vals: number[]) => vals.map((value, i) => ({ label: months[i], value }));
const lineSeries: Series[] = [
  { key: "a", label: "This year", points: pts([10, 20, 35, 30, 42]), accent: true },
  { key: "b", label: "Region", points: pts([8, 12, 18, 22, 25]) },
  { key: "c", label: "Last year", points: pts([5, 9, 14, 19, 21]), previous: true },
];

describe("Chart renders existing calls unchanged", () => {
  it("line with accent, grey, previous and target", () => {
    expect(
      html(<Chart kind="line" title="Leads" series={lineSeries} target={{ value: 50, label: "Goal" }} unit="Leads" />),
    ).toMatchSnapshot();
  });
  it("bar, single grey series, custom format and height", () => {
    expect(
      html(
        <Chart
          kind="bar"
          title="Spend"
          height={120}
          series={[{ key: "s", label: "Spend", points: pts([3, 4, 5, 2, 1]) }]}
          format={(v) => `$${v}`}
        />,
      ),
    ).toMatchSnapshot();
  });
  it("bar with many points (crowded labels) and a default target label", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ label: `W${i + 1}`, value: i * 3 }));
    expect(
      html(<Chart kind="bar" title="Weekly" series={[{ key: "w", label: "W", points: many, accent: true }]} target={{ value: 20 }} />),
    ).toMatchSnapshot();
  });
  it("over budget renders the notice", () => {
    const four = ["a", "b", "c", "d"].map((k) => ({ key: k, label: k, points: pts([1, 2]) }));
    expect(html(<Chart kind="line" title="Over" series={four} />)).toMatchSnapshot();
  });
  it("empty renders the empty line", () => {
    expect(html(<Chart kind="line" title="Empty" series={[]} />)).toMatchSnapshot();
  });
  it("ChartTable", () => {
    expect(html(<ChartTable series={lineSeries} title="Leads" />)).toMatchSnapshot();
  });
  it("ChartPanel", () => {
    expect(
      html(<ChartPanel kind="line" title="Leads" heading="Leads by month" freshness="Updated 11:30 · HubSpot" howCounted="#m" series={lineSeries} />),
    ).toMatchSnapshot();
  });
});

describe("Filters renders existing calls unchanged", () => {
  it("chips, a collapsed select, multi, counts, zero-count, summary and reset", () => {
    expect(
      html(
        <Filters
          onChange={() => {}}
          onReset={() => {}}
          dimensions={[
            {
              key: "region",
              label: "Region",
              options: [
                { value: "au", label: "Australia", count: 4 },
                { value: "nz", label: "New Zealand", count: 0 },
              ],
              selected: ["au"],
            },
            {
              key: "course",
              label: "Course",
              multi: true,
              options: Array.from({ length: 8 }, (_, i) => ({ value: `c${i}`, label: `Course ${i}`, count: i })),
              selected: ["c2", "c3"],
            },
            { key: "type", label: "Type", options: [{ value: "x", label: "X" }], selected: [] },
          ]}
        />,
      ),
    ).toMatchSnapshot();
  });
  it("Segmented", () => {
    expect(
      html(
        <Segmented label="View" value="a" onChange={() => {}} options={[{ value: "a", label: "Chart" }, { value: "b", label: "Table" }]} />,
      ),
    ).toMatchSnapshot();
  });
});

describe("Status, Notice and Delta render existing calls unchanged", () => {
  it("every status tone", () => {
    expect(
      html(
        <div>
          {(["success", "warning", "error", "info", "neutral"] as const).map((t) => (
            <Status key={t} tone={t}>
              Live
            </Status>
          ))}
        </div>,
      ),
    ).toMatchSnapshot();
  });
  it("notice with and without label and tone", () => {
    expect(
      html(
        <div>
          <Notice>Default</Notice>
          <Notice tone="warning" label="Unvalidated">
            Body
          </Notice>
        </div>,
      ),
    ).toMatchSnapshot();
  });
  it("delta signs, zero, null and suffix", () => {
    expect(
      html(
        <div>
          <Delta value={4} suffix="pp" />
          <Delta value={-2.5} />
          <Delta value={0} />
          <Delta value={null} />
          <Delta value={undefined} className="x" />
        </div>,
      ),
    ).toMatchSnapshot();
  });
});

describe("RecordCard renders existing calls unchanged", () => {
  it("portrait unmeasured, with every slot", () => {
    expect(
      html(
        <RecordCard
          image="/a.jpg"
          name="Ada"
          role="Animator · ILM"
          meta="Melbourne"
          status={{ tone: "success", label: "Live" }}
          notice="Contract ends soon"
        />,
      ),
    ).toMatchSnapshot();
  });
  it("portrait measured, suspect, objectPosition", () => {
    expect(html(<RecordCard image="/b.jpg" ev={1.6} objectPosition="50% 20%" name="Bo" />)).toMatchSnapshot();
  });
  it("measured normal k, and no image", () => {
    expect(
      html(
        <RecordGrid columns={3}>
          <RecordCard image="/c.jpg" ev={1.05} name="Cy" />
          <RecordCard name="No image" className="extra" />
        </RecordGrid>,
      ),
    ).toMatchSnapshot();
  });
});

describe("Panel, Ledger and Calendar render existing calls unchanged", () => {
  it("Panel with every head field, and flush", () => {
    expect(
      html(
        <PanelGrid columns={2}>
          <Panel title="Leads" freshness="Updated 11:30 · HubSpot" howCounted="#m" actions={<span>A</span>} id="p">
            Body
          </Panel>
          <Panel flush>Flush</Panel>
        </PanelGrid>,
      ),
    ).toMatchSnapshot();
  });
  it("Ledger basic", () => {
    type R = { key: string; name: string; n: number; closed?: boolean; selected?: boolean };
    expect(
      html(
        <Ledger<R>
          caption="People"
          columns={[
            { key: "name", header: "Name", cell: (r) => r.name },
            { key: "n", header: "Count", align: "right", cell: (r) => r.n },
          ]}
          rows={[
            { key: "1", name: "One", n: 1, selected: true },
            { key: "2", name: "Two", n: 2, closed: true },
          ]}
          total={{ cells: { n: 3 } }}
        />,
      ),
    ).toMatchSnapshot();
  });
  it("Calendar week", () => {
    expect(
      html(
        <Calendar
          days={["Mon", "Tue"]}
          events={[
            { key: "a", day: 0, start: 540, end: 600, title: "Standup", type: "Internal" },
            { key: "b", day: 0, start: 570, end: 630, title: "Clash", cancelled: true },
            { key: "c", day: 1, start: 600, end: 660, title: "Sel", selected: true },
          ]}
        />,
      ),
    ).toMatchSnapshot();
  });
});
