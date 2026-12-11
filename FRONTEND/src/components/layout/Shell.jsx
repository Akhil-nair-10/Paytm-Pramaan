import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ChartNoAxesCombined,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import Brand from "../common/Brand";

const navigationItems = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/documents", label: "My Documents", icon: FileText },
  { to: "/insights", label: "Financial Insights", icon: ChartNoAxesCombined },
  { to: "/assistant", label: "AI Assistant", icon: MessageCircle },
  { to: "/passport", label: "Financial Passport", icon: ShieldCheck },
  { to: "/profile", label: "Profile & Settings", icon: UserRound },
];

const getInitials = (fullName) => {
  if (!fullName) {
    return "U";
  }

  const parts = fullName.trim().split(/\s+/);
  const initials = parts.slice(0, 2).map((part) => part[0]?.toUpperCase());

  return initials.join("") || "U";
};

export default function Shell({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const handleLogout = () => {
    setIsMobileNavOpen(false);
    logout();
    navigate("/");
  };

  return (
    <div className="shell">
      {isMobileNavOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setIsMobileNavOpen(false)}
        />
      )}

      <aside className={`sidebar ${isMobileNavOpen ? "sidebar--open" : ""}`}>
        <div className="sidebar__brand">
          <Brand showTagline />
          <button
            type="button"
            className="sidebar__close-btn"
            aria-label="Close navigation menu"
            onClick={() => setIsMobileNavOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar__nav" aria-label="Primary navigation">
          {navigationItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setIsMobileNavOpen(false)}
              className={({ isActive }) =>
                isActive ? "sidebar__link active" : "sidebar__link"
              }
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__account">
            <div className="avatar avatar--sm" aria-hidden="true">
              {getInitials(user?.fullName)}
            </div>
            <div className="sidebar__account-meta">
              <strong className="sidebar__account-name">
                {user?.fullName || "Worker account"}
              </strong>
              <span className="sidebar__account-platform">
                {user?.primaryPlatform || "Gig partner"}
              </span>
            </div>
          </div>

          <button type="button" className="logout" onClick={handleLogout}>
            <LogOut size={17} strokeWidth={1.9} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="app-viewport">
        <header className="app-header">
          <div className="app-header__inner">
            <div className="app-header__title-group">
              <button
                type="button"
                className="mobile-menu-btn"
                aria-label="Open navigation menu"
                aria-expanded={isMobileNavOpen}
                onClick={() => setIsMobileNavOpen(true)}
              >
                <Menu size={20} />
              </button>
              <div className="app-header__heading">
                <span className="eyebrow">PRAMAAN WORKSPACE</span>
                <h1>{title}</h1>
                {subtitle && <p className="app-header__subtitle">{subtitle}</p>}
              </div>
            </div>

            <div className="header-user" aria-label={user?.fullName}>
              <div className="header-user__details">
                <span className="header-user__name">{user?.fullName}</span>
                <span className="header-user__role">
                  {user?.primaryPlatform || "Gig worker"}
                </span>
              </div>
              <div className="avatar">{getInitials(user?.fullName)}</div>
            </div>
          </div>
        </header>

        <main className="app-main">
          <div className="app-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
