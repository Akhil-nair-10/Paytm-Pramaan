import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  CalendarCheck2,
  Info,
  Receipt,
  Sparkles,
} from "lucide-react";
import api from "../services/api";
import Shell from "../components/layout/Shell";
import { Trend, Platforms } from "../components/dashboard/Charts";
import Stat from "../components/common/Stat";

export default function FinancialInsightsPage() {
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    api.get("/financial/overview").then((response) => {
      setOverview(response.data.data.overview);
    });
  }, []);

  return (
    <Shell
      title="Financial Insights"
      subtitle="Income consistency, active earning history and platform concentration"
    >
      {!overview ? (
        <div className="panel loading-panel">
          <p className="muted-text">Loading insights…</p>
        </div>
      ) : !overview.recordCount ? (
        <section className="empty-state">
          <div className="empty-state__icon">
            <Activity size={24} />
          </div>
          <h2>Not enough financial data</h2>
          <p>
            Upload financial statements to calculate trends, variability and
            platform breakdowns.
          </p>
          <Link className="primary" to="/documents">
            Upload statements
          </Link>
        </section>
      ) : (
        <>
          <section className="stats stats--three" aria-label="Insight metrics">
            <Stat
              label="Income variability"
              value={overview.variability ?? "Not enough data"}
              plain={overview.variability === null}
              icon={Activity}
              accent="brand"
            />
            <Stat
              label="Active earning months"
              value={overview.activeMonths}
              plain
              icon={CalendarCheck2}
              accent="navy"
            />
            <Stat
              label="Recorded expenses"
              value={overview.recordedExpenses}
              icon={Receipt}
            />
          </section>

          <section className="two">
            <Trend data={overview.monthly} />
            <Platforms data={overview.platforms} />
          </section>

          <section className="insight" aria-label="Coverage note">
            <span className="insight__icon" aria-hidden="true">
              {overview.variability === null ? (
                <Info size={18} />
              ) : (
                <Sparkles size={18} />
              )}
            </span>
            <div>
              <strong>Evidence &amp; stability context</strong>
              <p>
                Your earnings vary across the available months. Uploading
                additional monthly earnings and bank statements helps build a
                more complete and consistent financial picture.
              </p>
            </div>
          </section>
        </>
      )}
    </Shell>
  );
}
