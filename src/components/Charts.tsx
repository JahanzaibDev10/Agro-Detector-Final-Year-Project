import { db } from "../services/data";
import { MOCK_MODE } from "../services/api";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from "recharts";
import { useTranslation } from "react-i18next";
import type { Model } from "../types";
export function ModelChart({ models }: { models?: Model[] }) {
  const { t } = useTranslation();
  const data = Array.from({ length: 10 }, (_, i) => ({
    epoch: (i + 1) * 3,
    training: Number((1.4 * Math.exp(-i * 0.28) + 0.12).toFixed(2)),
    validation: Number((1.5 * Math.exp(-i * 0.23) + 0.12).toFixed(2)),
  }));
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        {models ? (
          <BarChart
            data={models}
            margin={{ top: 15, right: 15, left: -20, bottom: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="version" tick={{ fontSize: 9 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
            <Tooltip />
            <Bar
              name={t("Accuracy")}
              dataKey="accuracy"
              fill="#527f55"
              radius={[5, 5, 0, 0]}
            />
            <Bar
              name={t("Precision")}
              dataKey="precision"
              fill="#b4c994"
              radius={[5, 5, 0, 0]}
            />
            <Legend wrapperStyle={{ fontSize: 10 }} />
          </BarChart>
        ) : (
          <LineChart
            data={data}
            margin={{ top: 15, right: 15, left: -20, bottom: 0 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="epoch"
              tick={{ fontSize: 10 }}
              label={{
                value: t("Epoch"),
                position: "insideBottomRight",
                fontSize: 9,
                offset: 0,
              }}
            />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip />
            <Line
              name={t("Training loss")}
              dataKey="training"
              stroke="#527f55"
              dot={false}
              strokeWidth={2}
            />
            <Line
              name={t("Validation loss")}
              dataKey="validation"
              stroke="#b4c994"
              dot={false}
              strokeWidth={2}
            />
            <Legend wrapperStyle={{ fontSize: 10 }} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
import { trend } from "../data/seed";
export function TrendChart({
  weather = false,
  bar = false,
}: {
  weather?: boolean;
  bar?: boolean;
}) {
  const { t } = useTranslation();
  const activity = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - 6 + i);
    const same = (date: string) =>
      new Date(date).toDateString() === day.toDateString();
    const records = db.history().filter((row) => same(row.date));
    return {
      day: day.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      soil: bar
        ? db.users().filter((u) => same(u.created)).length
        : records.filter((row) => row.type === "soil").length,
      leaf: records.filter((row) => row.type === "leaf").length,
    };
  });
  const Chart = bar ? BarChart : AreaChart;
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        <Chart
          data={
            MOCK_MODE
              ? trend.map((row) => ({ ...row, day: t(row.day) }))
              : activity
          }
          margin={{ top: 10, right: 12, left: -26, bottom: 0 }}
        >
          <defs>
            <linearGradient id="greenFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#75b98b" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#75b98b" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="var(--border)"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
          />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              color: "var(--text)",
            }}
          />
          {bar ? (
            <Bar
              dataKey={weather ? "rain" : "soil"}
              name={t(weather ? "Rain probability (%)" : "Registrations")}
              fill="#a9ca8b"
              radius={[5, 5, 0, 0]}
            />
          ) : (
            <Area
              type="monotone"
              dataKey={weather ? "temp" : "soil"}
              name={t(weather ? "Temperature (°C)" : "Soil analyses")}
              stroke="#44775a"
              strokeWidth={2.5}
              fill="url(#greenFill)"
            />
          )}
          {!weather && !bar && (
            <Area
              type="monotone"
              dataKey="leaf"
              name={t("Leaf scans")}
              stroke="#b2bc8a"
              strokeWidth={2}
              fill="transparent"
              strokeDasharray="5 4"
            />
          )}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}
export function Distribution({
  kind = "soil",
  data = MOCK_MODE
    ? [
        { name: "Loamy", value: 48 },
        { name: "Sandy", value: 32 },
        { name: "Clay", value: 20 },
      ]
    : undefined,
}: {
  kind?: "soil" | "leaf";
  data?: { name: string; value: number }[];
}) {
  const { t } = useTranslation();
  if (!data) {
    const counts = new Map<string, number>();
    for (const r of db.history())
      if (r.type === kind && r.prediction)
        counts.set(r.prediction, (counts.get(r.prediction) || 0) + 1);
    data = Array.from(counts, ([name, value]) => ({ name, value }));
    if (!data.length) return <p>No classified records yet.</p>;
  }
  return (
    <div className="chart small">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data.map((item) => ({ ...item, name: t(item.name) }))}
            innerRadius={55}
            outerRadius={78}
            paddingAngle={4}
            dataKey="value"
            stroke="none"
          >
            {data.map((d, i) => (
              <Cell
                key={d.name}
                fill={["#285b3c", "#a9ca8b", "#e6cc92", "#8aa793"][i % 4]}
              />
            ))}
          </Pie>
          <Tooltip />
          <Legend
            iconType="circle"
            iconSize={7}
            wrapperStyle={{ fontSize: 11 }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
