import {
  ArrowRight,
  ChartNoAxesCombined,
  CheckCircle2,
  FileText,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import Brand from "../components/common/Brand";

const features = [
  {
    icon: FileText,
    title: "Bring your records together",
    text: "Upload earnings statements, bank statements and expenses with your explicit consent.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Understand your income",
    text: "See platform earnings, payout patterns and evidence coverage in one structured workspace.",
  },
  {
    icon: ShieldCheck,
    title: "Share your financial story",
    text: "Create an informational Financial Passport backed directly by your uploaded records.",
  },
];

const workflowSteps = [
  {
    step: "01",
    title: "Upload platform & bank records",
    detail: "PDF statements or payout screenshots stored privately in your account.",
  },
  {
    step: "02",
    title: "Structured income synthesis",
    detail: "Automatic extraction of monthly payouts, platform mix and expenses.",
  },
  {
    step: "03",
    title: "Informational Financial Passport",
    detail: "Download a clean summary PDF or ask the data-grounded AI assistant.",
  },
];

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <div className="landing-nav__actions">
          <a href="#how" className="landing-nav__link landing-nav__link--muted">
            How it works
          </a>
          <Link className="landing-nav__link" to="/login">
            Sign in
          </Link>
          <Link className="primary primary--sm" to="/register">
            Get started
          </Link>
        </div>
      </header>

      <section className="hero">
        <div className="hero__inner">
          <div className="hero__copy">
            <span className="eyebrow">FOR INDIA&apos;S GIG WORKERS</span>
            <h1>
              Your earnings.
              <br />
              Your proof.
            </h1>
            <p className="hero__lead">
              Turn fragmented gig earnings into a clearer financial picture with
              structured record analysis and AI-powered financial intelligence.
            </p>

            <div className="hero__actions">
              <Link className="primary" to="/register">
                <span>Create free account</span>
                <ArrowRight size={16} />
              </Link>
              <a className="secondary-link" href="#how">
                Explore how Pramaan works
              </a>
            </div>
          </div>

          <aside className="hero__summary" aria-label="Pramaan workflow summary">
            <div className="hero__summary-header">
              <span className="eyebrow">HOW PRAMAAN ORGANIZES EVIDENCE</span>
              <span className="hero__summary-badge">Consent-first</span>
            </div>

            <div className="workflow-list">
              {workflowSteps.map((item) => (
                <div key={item.step} className="workflow-item">
                  <span className="workflow-item__step">{item.step}</span>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="hero__summary-footer">
              <CheckCircle2 size={15} />
              <span>Supports Rapido, Swiggy, Zomato, Uber and bank statements</span>
            </div>
          </aside>
        </div>
      </section>

      <section id="how" className="feature-section">
        <div className="feature-section__inner">
          <div className="section-heading">
            <span className="eyebrow">BUILT FOR CLARITY</span>
            <h2>Everything needed to organize your gig income</h2>
          </div>

          <div className="feature-grid">
            {features.map(({ icon: Icon, title, text }) => (
              <article key={title} className="feature-card">
                <div className="feature-card__icon">
                  <Icon size={20} />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="disclaimer-wrap">
        <div className="disclaimer">
          <div className="disclaimer__icon">
            <Lock size={18} />
          </div>
          <div>
            <strong>Privacy and control come first.</strong> Pramaan provides
            insights and documentation—not loan approval, credit scores, or
            guaranteed credit access.
          </div>
        </div>
      </section>
    </div>
  );
}
