import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";
import { inr } from "../../utils/formatters";

const tooltipStyle = {
  backgroundColor: "#FFFFFF",
  border: "1px solid #E2E8F0",
  borderRadius: "10px",
  boxShadow: "0 10px 25px rgba(0, 41, 112, 0.08)",
  fontSize: "12px",
  color: "#172B4D",
};

const formatCompactInr = (value) => {
  if (value >= 1000) {
    return `₹${Math.round(value / 1000)}k`;
  }

  return `₹${value}`;
};

export function Trend({ data }) {
  const hasData = Boolean(data?.length);

  return (
    <section className="panel chart">
      <div className="panel__header">
        <div>
          <h3>Monthly net earnings</h3>
          <p className="panel__subtitle">
            Net payout progression across active months
          </p>
        </div>
      </div>

      {hasData ? (
        <div className="chart__canvas">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart
              data={data}
              margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="pramaanCyanFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00BAF2" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#00BAF2" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E8EEF5"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748B", fontSize: 12 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748B", fontSize: 12 }}
                tickFormatter={formatCompactInr}
                width={52}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value) => [inr(value), "Net payout"]}
              />
              <Area
                type="monotone"
                dataKey="net"
                stroke="#00BAF2"
                strokeWidth={2.5}
                fill="url(#pramaanCyanFill)"
                activeDot={{ r: 5, fill: "#002970", stroke: "#FFFFFF", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="empty">No earnings records yet.</p>
      )}
    </section>
  );
}

export function Platforms({ data }) {
  const hasData = Boolean(data?.length);

  return (
    <section className="panel chart">
      <div className="panel__header">
        <div>
          <h3>Platform breakdown</h3>
          <p className="panel__subtitle">
            Earnings distribution across connected gig platforms
          </p>
        </div>
      </div>

      {hasData ? (
        <div className="chart__canvas">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={data}
              margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E8EEF5"
                vertical={false}
              />
              <XAxis
                dataKey="platform"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748B", fontSize: 12 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748B", fontSize: 12 }}
                tickFormatter={formatCompactInr}
                width={52}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value) => [inr(value), "Earnings"]}
              />
              <Bar
                dataKey="amount"
                fill="#002970"
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="empty">Upload statements to see a breakdown.</p>
      )}
    </section>
  );
}
