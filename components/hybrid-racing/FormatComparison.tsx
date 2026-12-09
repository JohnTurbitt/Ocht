import { getRaceFormatOption } from "@/lib/raceFormats";
import { getTotalRunDistance } from "@/lib/units";

const FORMATS = ["hyrox", "tryka800", "tryka500"] as const;

type FormatComparisonProps = {
  /** The column for the page being read, highlighted so it anchors the table. */
  highlight: (typeof FORMATS)[number] | "tryka";
};

// Facts the format data doesn't carry, kept beside the table they feed.
const RACES_IN: Record<(typeof FORMATS)[number], string> = {
  hyrox: "Worldwide",
  tryka800: "Ireland, UK, Portugal",
  tryka500: "Ireland, UK, Portugal",
};
const WEIGHTED_TO: Record<(typeof FORMATS)[number], string> = {
  hyrox: "Sustained running",
  tryka800: "Runs and stations evenly",
  tryka500: "Stations and transitions",
};

/** HYROX and both TRYKA distances side by side, from the same data the app uses. */
export function FormatComparison({ highlight }: FormatComparisonProps) {
  const formats = FORMATS.map((id) => ({ id, option: getRaceFormatOption(id) }));
  const isHighlighted = (id: string) => id === highlight || (highlight === "tryka" && id !== "hyrox");
  const rows: Array<{ label: string; values: string[] }> = [
    { label: "Run legs", values: formats.map(({ option }) => `8 × ${option.runLabel.replace(" run", "")}`) },
    {
      label: "Total running",
      values: formats.map(({ id }) => `${getTotalRunDistance(8, id, "km")}km`),
    },
    { label: "First station", values: formats.map(({ option }) => option.stations[0].label) },
    {
      label: "Last station",
      values: formats.map(({ option }) => option.stations[option.stations.length - 1].label),
    },
    { label: "Station order", values: formats.map(() => "Fixed") },
    { label: "Weighted towards", values: formats.map(({ id }) => WEIGHTED_TO[id]) },
    { label: "Races in", values: formats.map(({ id }) => RACES_IN[id]) },
  ];

  return (
    <div className="format-compare">
      <table>
        <caption className="sr-only">HYROX, TRYKA 800 and TRYKA 500 compared</caption>
        <thead>
          <tr>
            <td />
            {formats.map(({ id, option }) => (
              <th key={id} scope="col" className={isHighlighted(id) ? "is-highlight" : undefined}>
                {option.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {row.values.map((value, index) => (
                <td key={FORMATS[index]} className={isHighlighted(FORMATS[index]) ? "is-highlight" : undefined}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
