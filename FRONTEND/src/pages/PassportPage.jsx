import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, Download, Share2, ShieldCheck } from "lucide-react";
import api from "../services/api";
import Shell from "../components/layout/Shell";
import Stat from "../components/common/Stat";
import Brand from "../components/common/Brand";
import { date, formatDocumentType, inr } from "../utils/formatters";

export default function PassportPage() {
  const [overview, setOverview] = useState(null);
  const [reconciliation, setReconciliation] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  useEffect(() => {
    api
      .get("/passport/preview")
      .then((response) => {
        const data = response.data.data;
        setOverview(data.overview);
        setReconciliation(data.reconciliation || null);
        setDocuments(data.documents || []);
      })
      .catch((error) => {
        setLoadError(
          error.response?.data?.message || "Could not load passport preview",
        );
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
      {loadError ? (
        <div className="panel loading-panel">
          <p className="muted-text">{loadError}</p>
        </div>
      ) : !overview ? (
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
              {overview.dateRange && (
                <p className="panel__subtitle">
                  Available history: {overview.dateRange.start} to{" "}
                  {overview.dateRange.end} ({overview.activeMonths} active{" "}
                  {overview.activeMonths === 1 ? "month" : "months"})
                </p>
              )}
            </div>
            <span className="count-pill">
              {overview.recordCount} records compiled from your uploads
            </span>
          </header>

          {overview.hasIncompleteEvidence && (
            <div className="warning-banner">
              <AlertTriangle size={18} />
              <div>
                <strong>Based on incomplete evidence:</strong>{" "}
                {overview.excludedRecordCount} record(s) were excluded from
                totals ({overview.incompleteReasons?.join("; ")}).
              </div>
            </div>
          )}

          <div className="stats stats--three passport__stats">
            <Stat label="Total gross earnings" value={overview.totalGross} accent="brand" />
            <Stat label="Total net payouts" value={overview.netPayouts} accent="navy" />
            <Stat label="Average monthly earnings" value={overview.averageMonthly} />
            <Stat label="Incentives (in payouts)" value={overview.incentives} />
            <Stat label="Deductions" value={overview.deductions} />
            <Stat label="Recorded expenses" value={overview.recordedExpenses} />
          </div>

          <div className="passport__breakdowns">
            {overview.monthly?.length > 0 && (
              <div className="passport__table-card">
                <h3>Monthly breakdown</h3>
                <div className="table-wrap">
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
              </div>
            )}

            {overview.platforms?.length > 0 && (
              <div className="passport__table-card">
                <h3>Platform breakdown</h3>
                <div className="table-wrap">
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
              </div>
            )}
          </div>

          {reconciliation && (
            <div className="passport__table-card section-gap">
              <h3>Payout reconciliation summary</h3>
              <p className="panel__subtitle">
                Matched with bank credits: {reconciliation.matched} · Possible
                matches: {reconciliation.possible} · Needs review:{" "}
                {reconciliation.needsReview} · Unmatched:{" "}
                {reconciliation.unmatched}
              </p>
            </div>
          )}

          {documents.length > 0 && (
            <div className="passport__table-card section-gap">
              <h3>Uploaded evidence summary</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Type</th>
                      <th>Uploaded</th>
                      <th>Extraction status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((doc) => (
                      <tr key={doc._id}>
                        <td className="file-cell__name">
                          {doc.originalFileName}
                        </td>
                        <td>{formatDocumentType(doc.documentType)}</td>
                        <td className="muted-text">{date(doc.uploadDate)}</td>
                        <td>
                          <span className={`status ${doc.processingStatus}`}>
                            {doc.processingStatus.replace("_", " ")}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="passport__disclaimer section-gap">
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
