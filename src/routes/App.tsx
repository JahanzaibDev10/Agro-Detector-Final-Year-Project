import { Operations } from "../pages/admin/Operations";
import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, Link } from "react-router-dom";
import { PublicLayout, PortalLayout, Protected } from "../layouts/Layouts";
import { Landing, PublicPage } from "../pages/public/PublicPages";
import { Loading, Empty, Go } from "../components/ui";
const Auth = lazy(() => import("../pages/auth/AuthPage"));
const Dashboard = lazy(() => import("../pages/farmer/Dashboard"));
const Analysis = lazy(() => import("../pages/farmer/Analysis"));
const Result = lazy(() =>
  import("../pages/farmer/Analysis").then((m) => ({
    default: m.AnalysisResult,
  })),
);
const Profile = lazy(() => import("../pages/farmer/Profile"));
const Advice = lazy(() => import("../pages/farmer/Advice"));
const Weather = lazy(() =>
  import("../pages/farmer/WeatherAlerts").then((m) => ({ default: m.Weather })),
);
const Alerts = lazy(() =>
  import("../pages/farmer/WeatherAlerts").then((m) => ({ default: m.Alerts })),
);
const Chatbot = lazy(() => import("../pages/farmer/Chatbot"));
const History = lazy(() => import("../pages/farmer/History"));
const Settings = lazy(() =>
  import("../pages/farmer/Settings").then((m) => ({ default: m.Settings })),
);
const Feedback = lazy(() =>
  import("../pages/farmer/Settings").then((m) => ({ default: m.Feedback })),
);
const Help = lazy(() =>
  import("../pages/farmer/Settings").then((m) => ({ default: m.FarmerHelp })),
);
const AdminDashboard = lazy(() => import("../pages/admin/Dashboard"));
const Users = lazy(() => import("../pages/admin/Users"));
const Datasets = lazy(() => import("../pages/admin/Datasets"));
const Models = lazy(() => import("../pages/admin/Models"));
const Knowledge = lazy(() => import("../pages/admin/Knowledge"));
const Monitoring = lazy(() => import("../pages/admin/Monitoring"));
export default function App() {
  return (
    <Suspense fallback={<Loading label="Preparing your workspace…" />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          {[
            "features",
            "how-it-works",
            "about",
            "contact",
            "faq",
            "privacy-policy",
            "terms-and-conditions",
            "help",
          ].map((path) => (
            <Route key={path} path={path} element={<PublicPage />} />
          ))}
        </Route>
        {[
          "login",
          "register",
          "forgot-password",
          "reset-password",
          "verify-account",
          "admin/login",
        ].map((path) => (
          <Route key={path} path={path} element={<Auth key={path} />} />
        ))}
        <Route element={<Protected />}>
          <Route path="farmer" element={<PortalLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            {["onboarding", "profile"].map((p) => (
              <Route key={p} path={p} element={<Profile />} />
            ))}
            {["soil-analysis", "disease-detection"].map((p) => (
              <Route key={p} path={p} element={<Analysis key={p} />} />
            ))}
            {[
              "soil-analysis/result/:id",
              "disease-detection/result/:id",
              "history/:id",
            ].map((p) => (
              <Route key={p} path={p} element={<Result />} />
            ))}
            {["crop-recommendation", "fertilizer-advice", "irrigation"].map(
              (p) => (
                <Route key={p} path={p} element={<Advice key={p} />} />
              ),
            )}
            <Route path="weather" element={<Weather />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="notifications" element={<Alerts notifications />} />
            <Route path="chatbot" element={<Chatbot />} />
            {["history", "reports"].map((p) => (
              <Route key={p} path={p} element={<History />} />
            ))}
            <Route path="feedback" element={<Feedback />} />
            <Route path="settings" element={<Settings />} />
            <Route path="help" element={<Help />} />
          </Route>
        </Route>
        <Route element={<Protected admin />}>
          <Route path="admin" element={<PortalLayout admin />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="contact-messages" element={<Operations />} />
            <Route path="detections" element={<Operations />} />
            {["users", "users/:id"].map((p) => (
              <Route key={p} path={p} element={<Users />} />
            ))}
            {[
              "datasets",
              "datasets/soil",
              "datasets/leaf",
              "datasets/upload",
              "datasets/:id",
            ].map((p) => (
              <Route key={p} path={p} element={<Datasets key={p} />} />
            ))}
            {["models", "models/soil", "models/disease", "models/:id"].map(
              (p) => (
                <Route key={p} path={p} element={<Models key={p} />} />
              ),
            )}
            {[
              "knowledge-base",
              "knowledge-base/create",
              "knowledge-base/:id/edit",
            ].map((p) => (
              <Route key={p} path={p} element={<Knowledge key={p} />} />
            ))}
            {[
              "feedback",
              "reports",
              "analytics",
              "audit-logs",
              "system-health",
            ].map((p) => (
              <Route key={p} path={p} element={<Monitoring key={p} />} />
            ))}
            {["settings", "profile"].map((p) => (
              <Route key={p} path={p} element={<Settings />} />
            ))}
          </Route>
        </Route>
        <Route
          path="*"
          element={
            <Empty
              title="This field hasn’t been mapped."
              description="The page you’re looking for could not be found."
              action={<Go to="/">Return home</Go>}
            />
          }
        />
      </Routes>
    </Suspense>
  );
}
