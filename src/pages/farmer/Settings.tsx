import { PublishedGuidance } from "../../components/Guidance";
import { MOCK_MODE, request } from "../../services/api";
import { commit, updateAccount, json, refresh } from "../../services/workspace";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Star,
  Save,
  ShieldCheck,
  MessageSquare,
  BookOpen,
  Mail,
  Download,
} from "lucide-react";
import {
  PageTitle,
  Card,
  Field,
  Select,
  Button,
  Toggle,
  Confirm,
  Notice,
  Go,
  Badge,
} from "../../components/ui";
import { useApp } from "../../contexts/AppContext";
import { db, audit, authService } from "../../services/data";
import { read, write, uid, delay } from "../../services/storage";
import { passwordSchema } from "../auth/AuthPage";
import { FAQ } from "../public/PublicPages";
export function Feedback() {
  const { user, toast } = useApp();
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState("");
  const [type, setType] = useState("General feedback");
  const [analysis, setAnalysis] = useState("None");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const own = db.history().filter((r) => r.owner === user!.id);
  return (
    <>
      <PageTitle
        eyebrow="GROW BETTER, TOGETHER"
        title="Feedback"
        description="Your experience helps shape a more useful farming companion."
      />
      <div className="feedback-layout">
        <Card>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!rating) {
                setError("Please choose a star rating.");
                return;
              }
              setBusy(true);
              if (MOCK_MODE) await delay();
              {
                if (
                  !(await commit("feedback", [
                    {
                      id: uid(),
                      owner: user!.id,
                      name: user!.name,
                      rating,
                      content,
                      type,
                      analysis,
                      status: "Pending",
                      date: new Date().toISOString(),
                    },
                    ...db.feedback(),
                  ]))
                ) {
                  setBusy(false);
                  return;
                }
              }
              setBusy(false);
              setContent("");
              setRating(0);
              setError("");
              toast("Your feedback has been saved for admin review.");
            }}
          >
            <h2>How’s your experience growing?</h2>
            <p>Tell us what’s working and what could feel a little better.</p>
            <div className="star-rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                  aria-pressed={rating === n}
                  key={n}
                  onClick={() => setRating(n)}
                >
                  <Star
                    size={32}
                    fill={rating >= n ? "#d0a65b" : "none"}
                    stroke={rating >= n ? "#d0a65b" : "#b8c2b8"}
                  />
                </button>
              ))}
            </div>
            <Select
              label="Feedback type"
              options={["General feedback", "Bug report", "Feature suggestion"]}
              value={type}
              onChange={setType}
            />
            <Select
              label="Linked analysis (optional)"
              options={["None", ...own.map((r) => r.id)]}
              value={analysis}
              onChange={setAnalysis}
            />
            <Field label="Your feedback">
              <textarea
                required
                minLength={10}
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="A little detail helps us understand…"
              />
            </Field>
            {error && <Notice tone="error">{error}</Notice>}
            <Button disabled={busy}>
              {busy ? "Saving…" : "Submit feedback"}
              <MessageSquare size={16} />
            </Button>
          </form>
        </Card>
        <Card className="feedback-note">
          <SproutIcon />
          <h2>
            A platform that grows
            <br />
            with its people.
          </h2>
          <p>
            Thoughtful feedback is part of good research. Your comments are
            available to administrators for review.
          </p>
          <Badge>F26CS070 · UNIVERSITY OF CENTRAL PUNJAB</Badge>
        </Card>
      </div>
    </>
  );
}
function SproutIcon() {
  return (
    <span className="large-soft-icon">
      <ShieldCheck size={35} />
    </span>
  );
}
export function Settings() {
  const { user, theme, setTheme, toast, logout } = useApp();
  const { i18n } = useTranslation();
  const admin = user!.role === "admin";
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const [prefs, setPrefs] = useState(() =>
    read(`prefs:${user!.id}`, {
      alerts: true,
      weather: true,
      analysis: true,
      email: false,
      training: false,
      context: false,
    }),
  );
  const [name, setName] = useState(user!.name);
  const [email, setEmail] = useState(user!.email);
  const [mobile, setMobile] = useState(user!.mobile);
  const [accountPassword, setAccountPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  const toggle = async (key: keyof typeof prefs, v: boolean) => {
    const next = { ...prefs, [key]: v };

    {
      if (!(await commit(`prefs:${user!.id}`, next))) return;
    }
    setPrefs(next);
    toast("Preference saved.");
  };
  return (
    <>
      <PageTitle
        eyebrow="MAKE YOURSELF AT HOME"
        title={
          useLocation().pathname.endsWith("profile") ? "Profile" : "Settings"
        }
        description="Your account, your preferences and a little peace of mind."
      />
      <div className="settings-grid">
        <div>
          <Card>
            <h2>Account information</h2>
            {!MOCK_MODE && (
              <>
                <p>
                  <Badge tone={user?.verified ? "green" : "amber"}>
                    {user?.verified ? "Email verified" : "Email unverified"}
                  </Badge>
                </p>
                {!user?.verified && (
                  <Button
                    variant="outline"
                    disabled={sending || wait > 0}
                    onClick={async () => {
                      setSending(true);
                      try {
                        await request(
                          "/auth/request-verification",
                          json("POST"),
                        );
                        setWait(60);
                        toast(
                          "Verification email accepted. Check your inbox and spam folder.",
                        );
                      } catch (e) {
                        toast((e as Error).message);
                      } finally {
                        setSending(false);
                      }
                    }}
                  >
                    {sending
                      ? "Sending…"
                      : wait
                        ? "Resend in " + wait + "s"
                        : "Resend verification email"}
                  </Button>
                )}
              </>
            )}
            <form
              className="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!/^(?:\+92|0092|0)3\d{9}$/.test(mobile)) {
                  toast("Please enter a valid Pakistani mobile number.");
                  return;
                }
                if (!MOCK_MODE) {
                  try {
                    await updateAccount({
                      name,
                      email,
                      mobile,
                      current_password: accountPassword,
                    });
                    setAccountPassword("");
                    toast("Account details saved.");
                  } catch (error) {
                    toast((error as Error).message);
                  }
                  return;
                }
                write(
                  "users",
                  db
                    .users()
                    .map((u) =>
                      u.id === user!.id ? { ...u, name, email, mobile } : u,
                    ),
                );
                toast(
                  "Account details saved. They will appear on your next sign-in.",
                );
              }}
            >
              <Field
                label="Full name"
                value={name}
                required
                onChange={(e) => setName(e.target.value)}
              />
              <Field
                label="Email address"
                type="email"
                value={email}
                required
                onChange={(e) => setEmail(e.target.value)}
              />
              <Field
                label="Mobile number"
                value={mobile}
                required
                onChange={(e) => setMobile(e.target.value)}
              />
              {!MOCK_MODE &&
                (email !== user!.email || mobile !== user!.mobile) && (
                  <Field
                    label="Confirm current password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={accountPassword}
                    onChange={(e) => setAccountPassword(e.target.value)}
                  />
                )}
              <Button>
                <Save size={16} />
                Save changes
              </Button>
            </form>
          </Card>
          <Card>
            <h2>Change password</h2>
            {!MOCK_MODE && (
              <Field
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            )}
            <form
              className="form-stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const result = passwordSchema.safeParse(password);
                if (!result.success) {
                  setPasswordError(result.error.issues[0].message);
                  return;
                }
                if (password !== confirm) {
                  setPasswordError("Passwords must match.");
                  return;
                }
                setPasswordError("");
                if (!MOCK_MODE) {
                  try {
                    await authService.changePassword(
                      user!.id,
                      password,
                      currentPassword,
                    );
                    setPassword("");
                    setConfirm("");
                    setCurrentPassword("");
                    toast("Password changed.");
                  } catch (e) {
                    setPasswordError((e as Error).message);
                  }
                  return;
                }
                authService
                  .changePassword(user!.id, password)
                  .then(() =>
                    toast(
                      "Password changed for this browser session. It resets on refresh.",
                    ),
                  );
                setPassword("");
                setConfirm("");
              }}
            >
              {MOCK_MODE && (
                <Notice>
                  This test password change lasts until the next reload.
                </Notice>
              )}
              <Field
                label="New password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Field
                label="Confirm password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                error={passwordError}
              />
              <Button variant="outline">
                {MOCK_MODE
                  ? "Change password for this session"
                  : "Change password"}
              </Button>
            </form>
          </Card>
          {admin && (
            <Card>
              <h2>System configuration</h2>
              <form
                className="form-stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  {
                    if (
                      !(await commit(
                        "config",
                        Object.fromEntries(new FormData(e.currentTarget)),
                      ))
                    )
                      return;
                  }
                  audit("Updated system configuration", "Settings");
                  toast("System configuration saved.");
                }}
              >
                <Field
                  label="Platform name"
                  name="name"
                  defaultValue={
                    read<Record<string, string>>("config", {}).name ||
                    "Agro-Detector"
                  }
                  required
                />
                <Select
                  label="Environment"
                  options={[MOCK_MODE ? "Demonstration" : "FastAPI"]}
                  value={MOCK_MODE ? "Demonstration" : "FastAPI"}
                  onChange={() => {}}
                />
                <Field
                  label="Support notice"
                  name="notice"
                  defaultValue={
                    read<Record<string, string>>("config", {}).notice ||
                    "Agro-Detector · F26CS070"
                  }
                />
                <Button>Save configuration</Button>
              </form>
            </Card>
          )}
        </div>
        <div>
          <Card>
            <h2>Appearance & language</h2>
            <Select
              label="Language"
              options={["English", "Urdu"]}
              value={i18n.language === "ur" ? "Urdu" : "English"}
              onChange={(v) => i18n.changeLanguage(v === "Urdu" ? "ur" : "en")}
            />
            <Select
              label="Theme"
              options={["Light", "Dark"]}
              value={theme === "dark" ? "Dark" : "Light"}
              onChange={(v) => setTheme(v.toLowerCase())}
            />
          </Card>
          <Card>
            <h2>Notifications & privacy</h2>
            {(
              [
                [
                  "alerts",
                  "Agricultural risk alerts",
                  "Weather-related field advisories",
                ],
                [
                  "weather",
                  "Weather updates",
                  "Forecast and condition updates",
                ],
                [
                  "analysis",
                  "Analysis notifications",
                  "Reminders when results are ready",
                ],
                [
                  "email",
                  "Email notifications",
                  "Preference for future automatic notifications",
                ],
                [
                  "training",
                  "Image training consent",
                  "Optional consent for future reviewed research use",
                ],
                [
                  "context",
                  "Assistant context preference",
                  "You still approve context for each conversation",
                ],
              ] as const
            ).map(([key, label, description]) => (
              <Toggle
                key={key}
                label={label}
                description={description}
                checked={prefs[key]}
                onChange={(v) => toggle(key, v)}
              />
            ))}
          </Card>
          <Card>
            <h2>Account & data</h2>
            <p>
              Deactivation ends your sessions and retains your records for
              review.
            </p>
            <div className="button-row">
              <Button
                variant="outline"
                onClick={async () => {
                  await logout();
                  navigate("/");
                }}
              >
                Logout
              </Button>
              {(!admin || MOCK_MODE) && (
                <Button variant="danger" onClick={() => setDeleting(true)}>
                  Deactivate account
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>
      <Confirm
        open={deleting}
        title="Deactivate your account?"
        description="Your account will be disabled. Download reports before continuing."
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          if (!MOCK_MODE) {
            try {
              await request("/users/me", json("DELETE"));
              await logout();
              navigate("/");
            } catch (e) {
              toast((e as Error).message);
            }
            return;
          }
          for (const key of [
            "history",
            "conversations",
            "recommendations",
            "feedback",
            "queue",
          ] as const)
            write(
              key,
              db[key]().filter((r) => r.owner !== user!.id),
            );
          write(
            "users",
            db.users().filter((u) => u.id !== user!.id),
          );
          for (const key of ["farm", "prefs", "alerts"])
            localStorage.removeItem(`agro:${key}:${user!.id}`);
          await logout();
          navigate("/");
          toast("Demonstration account and associated records deleted.");
        }}
      />
    </>
  );
}
export function FarmerHelp() {
  return (
    <>
      <PageTitle
        eyebrow="WE’RE HERE TO HELP"
        title="Help & Support"
        description="A little guidance for finding your way."
      />
      <div className="three-grid">
        <Card>
          <BookOpen />
          <h3>Your first analysis</h3>
          <p>Choose a clear photograph and save it for review.</p>
          <Go outline to="/farmer/soil-analysis">
            Start an analysis
          </Go>
        </Card>
        <Card>
          <MessageSquare />
          <h3>A question about farming?</h3>
          <p>
            Save your questions in English or Urdu. Automated replies are
            unavailable.
          </p>
          <Go outline to="/farmer/chatbot">
            Ask Agro Assistant
          </Go>
        </Card>
        <Card>
          <Mail />
          <h3>Contact our project team</h3>
          <p>Report an issue or send your thoughts to the project team.</p>
          <Go outline to="/contact">
            Contact the team
          </Go>
        </Card>
      </div>
      {!MOCK_MODE && <PublishedGuidance />}
      <Card>
        <h2>Frequently asked questions</h2>
        <FAQ />
      </Card>
    </>
  );
}
