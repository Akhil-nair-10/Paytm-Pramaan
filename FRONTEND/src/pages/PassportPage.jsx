import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Download, Share2, ShieldCheck } from "lucide-react";
import api from "../services/api";
import Shell from "../components/layout/Shell";
import Stat from "../components/common/Stat";
import Brand from "../components/common/Brand";
import { inr } from "../utils/formatters";

export default function PassportPage() {
  const [overview, setOverview] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  useEffect(() => {
    api.get("/passport/preview").then((response) => {
      setOverview(response.data.data.overview);
    });
  }, []);

  const handleDownloadPdf = async () => {
    if (isDownloading) {
      return;
    }

    setIsDownloading(true);

    try {
      const response = await api.get("/passport/download", {
        responseType: "blob",
      });
      const objectUrl = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");

      anchor.href = objectUrl;
      anchor.download = "pramaan-financial-passport.pdf";
      anchor.click();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Passport needs more records",
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSimulatedShare = async () => {
    if (isSharing) {
      return;
    }

    setIsSharing(true);

    try {
      const response = await api.post("/passport/share");
      toast.success(response.data.message);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not complete sharing preview",
      );
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <Shell
      title="Financial Passport"
      subtitle="Exportable informational summary compiled from your uploaded financial records"
    >
      {!overview ? (
        <div className="panel loading-panel">
          <p className="muted-text">Loading passport preview…</p>
        </div>
      ) : !overview.recordCount ? (
        <section className="empty-state">
          <div className="empty-state__icon">
            <ShieldCheck size={24} />
          </div>
          <h2>Your passport needs evidence</h2>
          <p>
            Upload meaningful earnings, payout or expense records before
            generating an informational Financial Passport.
          </p>
          <Link className="primary" to="/documents">
            Upload documents
          </Link>
        </section>
      ) : (
        <section className="panel passport">
          <header className="passport__header">
            <div>
              <span className="eyebrow">INFORMATIONAL FINANCIAL SUMMARY</span>
              <h2 className="passport__title">
                <Brand inline /> — Financial Passport
              </h2>
            </div>
            <span className="count-pill">
              {overview.recordCount} verified-source records
            </span>
          </header>

          <div className="stats stats--three passport__stats">
            <Stat label="Total gross earnings" value={overview.totalGross} accent="brand" />
            <Stat label="Total net payouts" value={overview.netPayouts} accent="navy" />
            <Stat label="Average monthly earnings" value={overview.averageMonthly} />
          </div>

          <div className="passport__breakdowns">
            {overview.monthly?.length > 0 && (
              <div className="passport__table-card">
                <h3>Monthly breakdown</h3>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th className="align-right">Net earnings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.monthly.map((entry) => (
                      <tr key={entry.month}>
                        <td>{entry.month}</td>
                        <td className="align-right numeric">
                          {inr(entry.net)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {overview.platforms?.length > 0 && (
              <div className="passport__table-card">
                <h3>Platform breakdown</h3>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Platform</th>
                      <th className="align-right">Recorded amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.platforms.map((entry) => (
                      <tr key={entry.platform}>
                        <td>
                          <span className="platform-badge">
                            {entry.platform}
                          </span>
                        </td>
                        <td className="align-right numeric">
                          {inr(entry.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="passport__disclaimer">
            This passport summarizes records you provided. It is not a credit
            score, loan approval, income guarantee, or independent verification.
          </div>

          <div className="passport__actions">
            <button
              type="button"
              className="primary"
              disabled={isDownloading}
              onClick={handleDownloadPdf}
            >
              <Download size={16} />
              <span>{isDownloading ? "Generating PDF…" : "Download PDF"}</span>
            </button>

            <button
              type="button"
              className="secondary-btn"
              disabled={isSharing}
              onClick={handleSimulatedShare}
            >
              <Share2 size={16} />
              <span>
                {isSharing
                  ? "Confirming…"
                  : "Confirm simulated lender sharing"}
              </span>
            </button>
          </div>
        </section>
      )}
    </Shell>
  );
}
