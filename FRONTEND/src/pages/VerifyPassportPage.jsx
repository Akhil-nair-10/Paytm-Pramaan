import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { AlertTriangle, ShieldAlert, ShieldCheck } from "lucide-react";
import api from "../services/api";
import Brand from "../components/common/Brand";
import { date } from "../utils/formatters";

const STATUS_META = {
  VALID: {
    label: "VALID",
    title: "Financial Passport Verified",
    description:
      "This Financial Passport token matches an active Pramaan passport record.",
    Icon: ShieldCheck,
    tone: "valid",
  },
  EXPIRED: {
    label: "EXPIRED",
    title: "Financial Passport Expired",
    description:
      "This Financial Passport was issued by Pramaan, but its verification period has ended.",
    Icon: AlertTriangle,
    tone: "expired",
  },
  INVALID: {
    label: "INVALID",
    title: "Invalid Verification Token",
    description:
      "No matching Financial Passport was found for this verification link.",
    Icon: ShieldAlert,
    tone: "invalid",
  },
};

export default function VerifyPassportPage() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const token = (paramToken || searchParams.get("token") || "").trim();

  const [loading, setLoading] = useState(Boolean(token));
  const [result, setResult] = useState(token ? null : { status: "INVALID" });
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!token) {
      setResult({ status: "INVALID" });
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .get(`/passport/verify/${encodeURIComponent(token)}`)
      .then((response) => {
        if (!cancelled) {
          setResult(response.data?.data || { status: "INVALID" });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Could not verify passport right now. Please try again.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const statusKey =
    result?.status && STATUS_META[result.status] ? result.status : "INVALID";
  const meta = STATUS_META[statusKey];
  const StatusIcon = meta.Icon;

  return (
    <div className="auth">
      <div className="auth__card verify-card">
        <div className="auth__brand">
          <Link to="/" className="auth__brand-link">
            <Brand showTagline />
          </Link>
        </div>

        <p className="auth__eyebrow">PUBLIC PASSPORT VERIFICATION</p>

        {loading ? (
          <div className="verify-loading">
            <h1>Verifying passport…</h1>
            <p className="auth__intro">
              Checking verification token against Pramaan records.
            </p>
          </div>
        ) : error ? (
          <div>
            <h1>Verification unavailable</h1>
            <p className="auth__intro">{error}</p>
            <Link className="primary" to="/">
              Return home
            </Link>
          </div>
        ) : (
          <>
            <div className={`verify-badge verify-badge--${meta.tone}`}>
              <StatusIcon size={16} />
              <span>{meta.label}</span>
            </div>

            <h1>{meta.title}</h1>
            <p className="auth__intro">{meta.description}</p>

            {statusKey !== "INVALID" && (
              <dl className="verify-details">
                <div className="verify-details__row">
                  <dt>Status</dt>
                  <dd>{meta.label}</dd>
                </div>
                <div className="verify-details__row">
                  <dt>Name</dt>
                  <dd>{result.user?.fullName || "—"}</dd>
                </div>
                <div className="verify-details__row">
                  <dt>Email</dt>
                  <dd>{result.user?.email || "—"}</dd>
                </div>
                <div className="verify-details__row">
                  <dt>Passport ID</dt>
                  <dd className="numeric">{result.passportId || "—"}</dd>
                </div>
                <div className="verify-details__row">
                  <dt>Issue Date</dt>
                  <dd>{date(result.issuedAt)}</dd>
                </div>
                <div className="verify-details__row">
                  <dt>Expiry Date</dt>
                  <dd>{date(result.expiresAt)}</dd>
                </div>
              </dl>
            )}

            <p className="verify-note">
              This public check confirms passport token status and identity
              metadata only. Financial records and earnings are not disclosed.
            </p>

            <div className="verify-actions">
              <Link className="primary" to="/">
                Return to Pramaan
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
