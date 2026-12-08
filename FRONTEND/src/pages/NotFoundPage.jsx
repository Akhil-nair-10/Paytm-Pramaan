import { Link } from "react-router-dom";
import Brand from "../components/common/Brand";

export default function NotFoundPage() {
  return (
    <div className="auth">
      <div className="auth__card not-found">
        <div className="auth__brand">
          <Brand />
        </div>
        <span className="eyebrow">ERROR 404</span>
        <h1>Page not found</h1>
        <p className="auth__intro">
          The page you requested does not exist or may have been moved.
        </p>
        <Link className="primary" to="/">
          Return home
        </Link>
      </div>
    </div>
  );
}
