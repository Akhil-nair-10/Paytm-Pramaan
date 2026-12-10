import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarRange,
  FilePlus2,
  IndianRupee,
  Receipt,
  Wallet,
} from "lucide-react";
import api from "../services/api";
import Shell from "../components/layout/Shell";
import Stat from "../components/common/Stat";
import { Trend, Platforms } from "../components/dashboard/Charts";
import { useAuth } from "../context/AuthContext";
import { inr } from "../utils/formatters";

const getGreeting = () => {
  const hour = new Date().getHours();

  if (hour < 12) {
    return "Good morning";
  }

  if (hour < 17) {
    return "Good afternoon";
  }

  return "Good evening";
};

export default function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const { user } = useAuth();

  useEffect(() => {
    api
      .get("/financial/overview")
      .then((response) => {
        setOverview(response.data.data.overview);
      })
      .catch((error) => {
        setLoadError(
          error.response?.data?.message || "Could not load financial overview",
        );
      });
  }, []);

  const firstName = user?.fullName?.split(" ")[0] || "Partner";

  return (
    <Shell
      title="Overview"
      subtitle="Consolidated view of your extracted earnings, payouts and expenses"
    >
      <section className="welcome-banner">
        <div>
          <h2>
            {getGreeting()}, {firstName}
          </h2>
          <p>
            Here is the latest summary grounded in your uploaded statements.
          </p>
        </div>

        <div className="welcome-banner__actions">
          <Link className="secondary-btn" to="/passport">
            <span>View Passport</span>
            <ArrowUpRight size={15} />
          </Link>
          <Link className="primary" to="/documents">
            <FilePlus2 size={16} />
            <span>Upload documents</span>
          </Link>
        </div>
      </section>

      {loadError ? (
        <div className="panel loading-panel">
          <p className="muted-text">{loadError}</p>
        </div>
      ) : !overview ? (
        <div className="panel loading-panel">
          <p className="muted-text">Loading your financial profile…</p>
        </div>
      ) : !overview.recordCount ? (
        <section className="empty-state">
          <div className="empty-state__icon">
            <FilePlus2 size={24} />
          </div>
          <h2>Your financial story starts here</h2>
          <p>
            Upload earnings or bank statements to build a clear, evidence-backed
            financial picture across your gig platforms.
          </p>
          <Link className="primary" to="/documents">
            Upload documents
          </Link>
        </section>
      ) : (
        <>
          {overview.hasIncompleteEvidence && (
            <div className="warning-banner">
              <AlertTriangle size={18} />
              <div>
                <strong>Incomplete evidence notice:</strong>{" "}
                {overview.excludedRecordCount} record(s) require review or had
                missing fields and were excluded from totals.
              </div>
            </div>
          )}

          <section className="stats" aria-label="Key financial metrics">
            <Stat
              label="Total earnings"
              value={overview.totalGross}
              icon={IndianRupee}
              accent="brand"
            />
            <Stat
              label="Net payouts"
              value={overview.netPayouts}
              icon={Wallet}
              accent="navy"
            />
            <Stat
              label="Recorded expenses"
              value={overview.recordedExpenses}
              icon={Receipt}
            />
            <Stat
              label="Average monthly earnings"
              value={overview.averageMonthly}
              icon={CalendarRange}
            />
          </section>

          <section className="two">
            <Trend data={overview.monthly} />
            <Platforms data={overview.platforms} />
          </section>

          {overview.platforms?.length > 0 && (
            <section className="panel section-gap">
              <div className="panel__header">
                <div>
                  <h3>Platform contribution summary</h3>
                  <p className="panel__subtitle">
                    Recorded amounts across {overview.activeMonths} active{" "}
                    {overview.activeMonths === 1 ? "month" : "months"} (
                    {overview.includedRecordCount ?? overview.recordCount}{" "}
                    included financial records)
                  </p>
                </div>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Platform</th>
                      <th className="align-right">Net recorded amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.platforms.map((item) => (
                      <tr key={item.platform}>
                        <td>
                          <span className="platform-badge">{item.platform}</span>
                        </td>
                        <td className="align-right numeric">
                          {inr(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </Shell>
  );
}
