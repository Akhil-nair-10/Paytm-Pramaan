import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CalendarCheck2,
  GitCompareArrows,
  Info,
  Receipt,
  Sparkles,
} from "lucide-react";
import api from "../services/api";
import Shell from "../components/layout/Shell";
import { Trend, Platforms } from "../components/dashboard/Charts";
import Stat from "../components/common/Stat";
import { date, inr } from "../utils/formatters";

const RECONCILIATION_LABELS = {
  matched: "Matched",
  possible_match: "Possible match",
  needs_review: "Needs review",
  unmatched: "Unmatched",
};

export default function FinancialInsightsPage() {
  const [overview, setOverview] = useState(null);
  const [reconciliation, setReconciliation] = useState(null);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get("/financial/overview"),
      api.get("/financial/reconciliation"),
    ])
      .then(([overviewResponse, reconciliationResponse]) => {
        setOverview(overviewResponse.data.data.overview);
        setReconciliation(reconciliationResponse.data.data.reconciliation);
      })
      .catch((error) => {
        setLoadError(
          error.response?.data?.message || "Could not load financial insights",
        );
      });
  }, []);

  return (
    <Shell
      title="Financial Insights"
      subtitle="Income consistency, active earning history and payout reconciliation"
    >
      {loadError ? (
        <div className="panel loading-panel">
          <p className="muted-text">{loadError}</p>
        </div>
      ) : !overview ? (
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
          {overview.hasIncompleteEvidence && (
            <div className="warning-banner">
              <AlertTriangle size={18} />
              <div>
                <strong>Incomplete evidence:</strong>{" "}
                {overview.excludedRecordCount} record(s) were excluded from
                calculations ({overview.incompleteReasons?.join("; ")}).
              </div>
            </div>
          )}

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

          {reconciliation && (
            <section className="panel section-gap" aria-label="Payout reconciliation">
              <div className="panel__header">
                <div>
                  <h3>Payout reconciliation</h3>
                  <p className="panel__subtitle">
                    Cross-check of platform payouts against uploaded bank credit
                    records (matched payouts are not counted twice)
                  </p>
                </div>
                <span className="count-pill">
                  <GitCompareArrows size={14} style={{ marginRight: 6 }} />
                  {reconciliation.matched} matched / {reconciliation.totalPayouts || 0} payouts
                </span>
              </div>

              <div className="reconciliation-summary">
                <span className="status matched">
                  Matched: {reconciliation.matched}
                </span>
                <span className="status possible_match">
                  Possible match: {reconciliation.possible}
                </span>
                <span className="status needs_review">
                  Needs review: {reconciliation.needsReview}
                </span>
                <span className="status unmatched">
                  Unmatched: {reconciliation.unmatched}
                </span>
              </div>

              {reconciliation.items?.length > 0 ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Platform</th>
                        <th className="align-right">Payout</th>
                        <th>Status</th>
                        <th>Matched bank credit</th>
                        <th>Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reconciliation.items.map((item) => (
                        <tr key={item.id}>
                          <td>{date(item.transactionDate)}</td>
                          <td>
                            <span className="platform-badge">
                              {item.platform}
                            </span>
                          </td>
                          <td className="align-right numeric">
                            {item.amount !== null ? inr(item.amount) : "—"}
                          </td>
                          <td>
                            <span className={`status ${item.status}`}>
                              {RECONCILIATION_LABELS[item.status] || item.status}
                            </span>
                            {item.note && (
                              <div className="doc-subnote">{item.note}</div>
                            )}
                          </td>
                          <td>
                            {item.matchedCredit ? (
                              <span>
                                {inr(item.matchedCredit.amount)} on{" "}
                                {date(item.matchedCredit.transactionDate)}
                              </span>
                            ) : (
                              <span className="muted-text">—</span>
                            )}
                          </td>
                          <td className="muted-text">
                            {item.sourceDocument || "Uploaded record"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="empty">
                  Upload both platform earnings and bank statements to reconcile
                  payouts.
                </p>
              )}
            </section>
          )}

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
