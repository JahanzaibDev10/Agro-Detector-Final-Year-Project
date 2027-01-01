import { MOCK_MODE } from "../services/api";
import { useState, useEffect } from "react";
import {
  Link,
  NavLink,
  Outlet,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  LayoutDashboard,
  ScanLine,
  Leaf,
  Sprout,
  FlaskConical,
  CloudSun,
  Bell,
  Droplets,
  MessageSquare,
  History,
  FileText,
  Settings,
  HelpCircle,
  LogOut,
  ChevronsLeft,
  Menu,
  Users,
  Images,
  BrainCircuit,
  BookOpen,
  ChartNoAxesCombined,
  ScrollText,
  Activity,
  ArrowUpRight,
  ChevronDown,
  Search,
  MapPin,
  X,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Logo, Language, Theme, Badge, Button, Go } from "../components/ui";
import { useApp } from "../contexts/AppContext";
import { db } from "../services/data";
export const farmerNav = [
  ["Overview", "dashboard", LayoutDashboard],
  ["Soil Analysis", "soil-analysis", ScanLine],
  ["Disease Detection", "disease-detection", Leaf],
  ["Crop Recommendation", "crop-recommendation", Sprout],
  ["Fertilizer Advice", "fertilizer-advice", FlaskConical],
  ["Weather", "weather", CloudSun],
  ["Alerts", "alerts", Bell],
  ["Irrigation", "irrigation", Droplets],
  ["Agro Assistant", "chatbot", MessageSquare],
  ["History", "history", History],
  ["Reports", "reports", FileText],
  ["Feedback", "feedback", MessageSquare],
] as const;
export const adminNav = [
  ["Overview", "dashboard", LayoutDashboard],
  ["Users", "users", Users],
  ["Datasets", "datasets", Images],
  ["AI Models", "models", BrainCircuit],
  ["Knowledge Base", "knowledge-base", BookOpen],
  ["Feedback", "feedback", MessageSquare],
  ["Reports", "reports", FileText],
  ["Analytics", "analytics", ChartNoAxesCombined],
  ["Audit Logs", "audit-logs", ScrollText],
  ["Contact messages", "contact-messages", MessageSquare],
  ["Detections", "detections", ScanLine],
  ["System Health", "system-health", Activity],
] as const;
export function Protected({ admin = false }: { admin?: boolean }) {
  const { user } = useApp();
  const location = useLocation();
  if (!user)
    return (
      <Navigate
        to={admin ? "/admin/login" : "/login"}
        replace
        state={{ from: location.pathname }}
      />
    );
  if (user.role !== (admin ? "admin" : "farmer"))
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  if (db.users().find((u) => u.id === user.id)?.status === "Suspended")
    return <Navigate to="/login" replace />;
  return <Outlet />;
}
export function PortalLayout({ admin = false }: { admin?: boolean }) {
  const { t } = useTranslation();
  const { user, logout, online } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [profile, setProfile] = useState(false);
  const nav = admin ? adminNav : farmerNav;
  const prefix = admin ? "/admin" : "/farmer";
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 700px)");
    const reset = () => {
      setCollapsed(false);
      setMobile(false);
    };
    narrow.addEventListener("change", reset);
    return () => narrow.removeEventListener("change", reset);
  }, []);
  useEffect(() => {
    if (!mobile && !profile) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobile(false);
        setProfile(false);
      }
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [mobile, profile]);
  useEffect(() => {
    setMobile(false);
    setProfile(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const current = nav.find(([, path]) => location.pathname.includes(path));
  return (
    <div
      className={`portal ${collapsed ? "collapsed" : ""} ${admin ? "admin-portal" : ""}`}
    >
      {mobile && (
        <button
          className="sidebar-backdrop"
          aria-label="Close menu"
          onClick={() => setMobile(false)}
        />
      )}
      <aside
        id="portal-menu"
        className={`sidebar ${mobile ? "mobile-open" : ""}`}
        onClick={(event) => {
          if ((event.target as Element).closest("a")) setMobile(false);
        }}
      >
        <div className="sidebar-brand">
          <Logo compact={collapsed} />
          <button
            className="icon-btn desktop-only"
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            <ChevronsLeft size={17} />
          </button>
          <button
            className="icon-btn mobile-only"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="workspace-label">
          {t(admin ? "Administration" : "Farmer workspace")}
          <span>⌄</span>
        </div>
        <nav>
          {nav.map(([label, path, Icon], i) => (
            <NavLink
              key={path}
              to={`${prefix}/${path}`}
              title={t(label)}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={19} />
              <span>{t(label)}</span>
              {path === "alerts" && (
                <b>{db.alerts(user!.id).filter((a) => !a.read).length}</b>
              )}
              {i === 4 && <i />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {!admin && (
            <div className="sidebar-tip">
              <span className="tip-icon">
                <Sprout size={21} />
              </span>
              <strong>Better soil. Better tomorrow.</strong>
              <p>Small insights make a big difference.</p>
              <Link to="/farmer/help">
                Explore farming resources <ArrowUpRight size={14} />
              </Link>
            </div>
          )}
          <NavLink to={`${prefix}/settings`} aria-label={t("Settings")}>
            <Settings size={18} />
            <span>{t("Settings")}</span>
          </NavLink>
          <NavLink
            to={admin ? "/admin/profile" : "/farmer/help"}
            aria-label={t(admin ? "Profile" : "Help & Support")}
          >
            <HelpCircle size={18} />
            <span>{t(admin ? "Profile" : "Help & Support")}</span>
          </NavLink>
          <button
            aria-label={t("Logout")}
            onClick={async () => {
              await logout();
              navigate("/");
            }}
          >
            <LogOut size={18} />
            <span>{t("Logout")}</span>
          </button>
          <div className="sidebar-version">
            <span className="status-dot" /> AGRO-DETECTOR <small>v1.0</small>
          </div>
        </div>
      </aside>
      <div className="portal-content">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-btn mobile-only"
              aria-label="Open navigation"
              aria-expanded={mobile}
              aria-controls="portal-menu"
              onClick={() => {
                setProfile(false);
                setMobile(true);
              }}
            >
              <Menu size={21} />
            </button>
            <span>{t(admin ? "Administration" : "Farmer workspace")}</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{t(current?.[0] || "Settings")}</strong>
          </div>
          <div className="topbar-actions">
            <span className={`connection ${!online ? "offline" : ""}`}>
              {online ? <Wifi size={13} /> : <WifiOff size={13} />}
              <span>{t(online ? "Online" : "Offline")}</span>
            </span>
            <Theme />
            <Language />
            <Link
              className="icon-btn notification-bell"
              aria-label="Notifications"
              to={admin ? "/admin/system-health" : "/farmer/notifications"}
            >
              <Bell size={19} />
              <i />
            </Link>
            <div className="profile-wrap">
              <button
                className="profile-button"
                aria-expanded={profile}
                onClick={() => setProfile(!profile)}
              >
                <span className="avatar">
                  {user?.name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <span className="profile-text">
                  <strong>{user?.name}</strong>
                  <small>
                    {t(admin ? "Administrator" : "Farmer")} · {user?.district}
                  </small>
                </span>
                <ChevronDown size={14} />
              </button>
              {profile && (
                <div className="profile-menu">
                  <Link to={`${prefix}/profile`}>{t("Profile")}</Link>
                  <Link to={`${prefix}/settings`}>{t("Settings")}</Link>
                  <button
                    onClick={async () => {
                      await logout();
                      navigate("/");
                    }}
                  >
                    {t("Logout")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="workspace-main">
          <Outlet />
        </main>
        <footer className="portal-footer">
          <span>© 2026 Agro-Detector · University of Central Punjab</span>
          <span>
            <span className="status-dot" />{" "}
            {MOCK_MODE ? "All services simulated" : "Agro-Detector"} · F26CS070
          </span>
        </footer>
      </div>
      <nav className="bottom-nav">
        {nav.slice(0, 3).map(([label, path, Icon]) => (
          <NavLink to={`${prefix}/${path}`} key={path}>
            <Icon size={20} />
            <span>{t(label)}</span>
          </NavLink>
        ))}
        <button
          aria-expanded={mobile}
          aria-controls="portal-menu"
          onClick={() => {
            setProfile(false);
            setMobile(true);
          }}
        >
          <Menu size={20} />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
export function PublicLayout() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <div className="public">
      <header
        className="public-header"
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
      >
        <Logo />
        <nav
          id="public-menu"
          className={open ? "open" : ""}
          onClick={(event) => {
            if ((event.target as Element).closest("a")) setOpen(false);
          }}
        >
          {[
            ["Home", "/"],
            ["Features", "/features"],
            ["How It Works", "/how-it-works"],
            ["About", "/about"],
            ["Contact", "/contact"],
          ].map(([label, to]) => (
            <NavLink key={to} to={to}>
              {t(label)}
            </NavLink>
          ))}
          <Link className="mobile-only" to="/register">
            {t("Get Started")}
          </Link>
          <div className="mobile-only">
            <Theme />
          </div>
        </nav>
        <div className="public-actions">
          <Theme />
          <Language />
          <Link className="login-link" to="/login">
            {t("Login")}
          </Link>
          <Go to="/register">
            {t("Get Started")}
            <ArrowUpRight size={16} />
          </Go>
          <button
            className="icon-btn mobile-only"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-controls="public-menu"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <Outlet />
      <footer className="public-footer">
        <div className="footer-main">
          <div>
            <Logo />
            <p>
              Rooted in local knowledge.
              <br />
              Growing a smarter agricultural future.
            </p>
            <span className="footer-location">
              <MapPin size={15} /> Bahawalpur, Punjab, Pakistan
            </span>
          </div>
          <div>
            <h4>Platform</h4>
            <Link to="/features">Features</Link>
            <Link to="/how-it-works">How it works</Link>
            <Link to="/register">Create an account</Link>
          </div>
          <div>
            <h4>Resources</h4>
            <Link to="/about">Our project</Link>
            <Link to="/faq">FAQs</Link>
            <Link to="/help">Help center</Link>
          </div>
          <div>
            <h4>Get in touch</h4>
            <Link to="/contact">
              Contact the team <ArrowUpRight size={14} />
            </Link>
            <p>
              University of Central Punjab
              <br />
              FYP · F26CS070
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Agro-Detector. An academic research project.</span>
          <div>
            <Link to="/privacy-policy">Privacy policy</Link>
            <Link to="/terms-and-conditions">Terms & conditions</Link>
            <Link to="/admin/login">Admin portal</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
