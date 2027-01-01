import { MOCK_MODE, request } from "../../services/api";
import { json } from "../../services/workspace";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Leaf,
  ShieldCheck,
  Check,
} from "lucide-react";
import {
  Logo,
  Button,
  Field,
  Language,
  Badge,
  Notice,
} from "../../components/ui";
import { photos } from "../../data/seed";
import { useApp } from "../../contexts/AppContext";
import { authService } from "../../services/data";
import { delay, write, read } from "../../services/storage";
export const passwordSchema = z
  .string()
  .max(128)
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/,
    "Use at least 8 characters, an uppercase letter, a lowercase letter, a number and a symbol.",
  );
export const registrationSchema = z
  .object({
    name: z.string().min(2, "Required"),
    mobile: z
      .string()
      .regex(
        /^(?:\+92|0092|0)3\d{9}$/,
        "Please enter a valid Pakistani mobile number.",
      ),
    email: z.string().email("Please enter a valid email."),
    password: passwordSchema,
    confirm: z.string(),
    district: z.string().min(2, "Required"),
    language: z.string(),
    consent: z.literal(true, {
      error: "Please accept the terms and privacy policy.",
    }),
  })
  .refine((d) => d.password === d.confirm, {
    path: ["confirm"],
    message: "Passwords must match.",
  });
const loginSchema = z.object({
  email: z.string().min(1, "Required"),
  password: z.string().min(1, "Required"),
  remember: z.boolean().optional(),
});
type AuthValues = {
  name: string;
  mobile: string;
  email: string;
  password: string;
  confirm: string;
  district: string;
  language: string;
  consent: boolean;
  remember: boolean;
};
export default function AuthPage() {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const { login, toast } = useApp();
  const { t, i18n } = useTranslation();
  const admin = pathname === "/admin/login";
  const register = pathname === "/register";
  const forgot = pathname === "/forgot-password";
  const reset = pathname === "/reset-password";
  const verify = pathname === "/verify-account";
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [redirect, setRedirect] = useState("/login");
  const [token] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).get("token"),
  );
  useEffect(() => {
    if (MOCK_MODE || !(verify || reset)) return;
    if (location.hash)
      window.history.replaceState(window.history.state, "", pathname);
    if (done) {
      const timer = window.setTimeout(
        () => window.location.replace(redirect),
        2400,
      );
      return () => window.clearTimeout(timer);
    }
  }, [done, pathname, redirect, reset, verify]);
  const schema = register
    ? registrationSchema
    : reset
      ? z
          .object({ password: passwordSchema, confirm: z.string() })
          .refine((v) => v.password === v.confirm, {
            path: ["confirm"],
            message: "Passwords must match.",
          })
      : forgot
        ? z.object({ email: z.string().email("Please enter a valid email.") })
        : verify
          ? z.object({
              code: MOCK_MODE
                ? z.string().length(6, "Enter the six-digit demo code.")
                : z.string().optional(),
            })
          : loginSchema;
  const {
    register: field,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
  } = useForm<AuthValues & { code: string }>({
    resolver: zodResolver(schema) as unknown as Resolver<
      AuthValues & { code: string }
    >,
    defaultValues: {
      district: "Bahawalpur",
      language: "English",
      remember: true,
    },
  });
  const submit = handleSubmit(async (values) => {
    setError("");
    try {
      if (register) {
        const user = await authService.register(
          {
            name: values.name,
            email: values.email,
            mobile: values.mobile,
            district: values.district,
          },
          values.password,
        );
        await login(user);
        i18n.changeLanguage(values.language === "Urdu" ? "ur" : "en");
        toast(
          MOCK_MODE
            ? "Demo account created. Password is held in memory until refresh only."
            : "verification_queued" in user && user.verification_queued
              ? "Account created. Check your inbox for the verification link."
              : "Account created. Verification email is unavailable. Try again in Settings.",
        );
        navigate("/farmer/onboarding");
      } else if (!MOCK_MODE && (forgot || reset || verify)) {
        if (!forgot && !token)
          throw new Error("Open the link sent to your email.");
        const result = await request<{ login?: string }>(
          forgot
            ? "/auth/forgot-password"
            : reset
              ? "/auth/reset-password"
              : "/auth/verify",
          json(
            "POST",
            forgot
              ? { email: values.email }
              : reset
                ? { token, password: values.password }
                : { token },
          ),
        );
        setRedirect(
          result.login === "/admin/login" ? "/admin/login" : "/login",
        );
        if (reset) window.dispatchEvent(new Event("agro:expired"));
        setDone(true);
      } else if (forgot) {
        await delay();
        write("recovery", {
          email: values.email,
          expires: Date.now() + 15 * 60 * 1000,
        });
        setDone(true);
      } else if (reset) {
        const recovery = read<{ email: string; expires: number } | null>(
          "recovery",
          null,
        );
        if (!recovery || recovery.expires < Date.now())
          throw new Error("Request a demo recovery link first.");
        await authService.resetPassword(recovery.email, values.password);
        write("recovery", null);
        setDone(true);
      } else if (verify) {
        if (values.code !== "123456")
          throw new Error("Use the displayed demonstration code: 123456.");
        await delay();
        setDone(true);
      } else {
        const user = await authService.login(
          values.email,
          values.password,
          admin,
          values.remember,
        );
        await login(user, values.remember);
        navigate(
          state?.from?.startsWith(`/${user.role}/`)
            ? state.from
            : `/${user.role}/dashboard`,
        );
      }
    } catch (e) {
      setError((e as Error).message);
    }
  });
  const title = register
    ? "A better season starts with you."
    : forgot
      ? "Let’s get you back in."
      : reset
        ? "Set a new password."
        : verify
          ? "One small step to get growing."
          : admin
            ? "Your control center awaits."
            : "Welcome back";
  return (
    <div className="auth-page">
      <div className="auth-visual">
        <img src={photos.hero} alt="Sunlit green agricultural landscape" />
        <div className="auth-overlay" />
        <Logo />
        <div className="auth-visual-copy">
          <Badge>ROOTED IN POSSIBILITY</Badge>
          <h2>
            Your fields.
            <br />
            Your future.
            <br />
            <em>A little smarter.</em>
          </h2>
          <p>
            Thoughtful insights for the land you care for.
            <br />
            From Bahawalpur, for a better tomorrow.
          </p>
          <span>
            <Leaf size={18} /> Agro-Detector · University of Central Punjab
          </span>
        </div>
      </div>
      <div className="auth-panel">
        <div className="auth-top">
          <Link to="/">
            <ArrowLeft size={16} /> Back to home
          </Link>
          <Language />
        </div>
        <div className="auth-form-wrap">
          {admin && (
            <span className="admin-lock">
              <ShieldCheck size={26} />
            </span>
          )}
          <div className="eyebrow">
            {admin ? "ADMINISTRATION" : "YOUR FARMING COMPANION"}
          </div>
          <h1>{t(title)}</h1>
          <p>
            {register
              ? "Create your farmer account. Let’s grow something better."
              : forgot
                ? MOCK_MODE
                  ? "Enter your email to begin the mock recovery flow."
                  : "Enter your email to request a password reset link."
                : reset
                  ? MOCK_MODE
                    ? "Passwords are held in memory until refresh and are never saved in browser storage."
                    : "Choose a new password for your account."
                  : verify
                    ? MOCK_MODE
                      ? "Use demo code 123456 to verify this demonstration."
                      : "Confirm your email using the link you received."
                    : admin
                      ? "Sign in to manage the Agro-Detector research platform."
                      : "Sign in to see how your farm is doing today."}
          </p>
          {done ? (
            <div className="auth-success">
              <Check size={36} />
              <h2>
                {forgot
                  ? MOCK_MODE
                    ? "Demo recovery link is ready."
                    : "Check your email."
                  : reset
                    ? MOCK_MODE
                      ? "Demo reset completed."
                      : "Password reset complete."
                    : MOCK_MODE
                      ? "Demo account verified."
                      : "Email verified."}
              </h2>
              <p>
                {forgot
                  ? MOCK_MODE
                    ? "No email was sent. Continue using the local demonstration link."
                    : "If this address is registered, check your inbox and spam folder for a reset link. It expires in 15 minutes."
                  : reset
                    ? MOCK_MODE
                      ? "Your password works until refresh in this demonstration. After refresh, use Farmer123! (farmer) or Admin123! (admin)."
                      : "Sign in with your new password."
                    : "You can continue to your workspace."}
              </p>
              <Link
                className="btn btn-primary"
                to={forgot && MOCK_MODE ? "/reset-password" : redirect}
              >
                {forgot && MOCK_MODE
                  ? "Open demo reset link"
                  : "Continue to login"}
                <ArrowRight size={17} />
              </Link>
            </div>
          ) : (
            <form className="form-stack" onSubmit={submit} noValidate>
              {register && (
                <>
                  <Field
                    label="Full name"
                    autoComplete="name"
                    {...field("name")}
                    error={errors.name?.message}
                  />
                  <Field
                    label="Mobile number"
                    placeholder="03001234567"
                    autoComplete="tel"
                    {...field("mobile")}
                    error={errors.mobile?.message}
                  />
                </>
              )}
              {!reset && !verify && (
                <Field
                  label={
                    register || forgot
                      ? "Email address"
                      : "Email or mobile number"
                  }
                  placeholder={
                    MOCK_MODE && admin
                      ? "admin@agrodetector.demo"
                      : "you@example.com"
                  }
                  autoComplete="username"
                  {...field("email")}
                  error={errors.email?.message}
                />
              )}
              {!forgot && !verify && (
                <Field label="Password" error={errors.password?.message}>
                  <div className="password-input">
                    <input
                      aria-label={t("Password")}
                      type={visible ? "text" : "password"}
                      autoComplete={
                        register || reset ? "new-password" : "current-password"
                      }
                      {...field("password")}
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </Field>
              )}
              {(register || reset) && (
                <Field
                  label="Confirm password"
                  type={visible ? "text" : "password"}
                  autoComplete="new-password"
                  {...field("confirm")}
                  error={errors.confirm?.message}
                />
              )}
              {register && (
                <>
                  <div className="form-grid">
                    <Field
                      label="District"
                      {...field("district")}
                      error={errors.district?.message}
                    />
                    <Field label="Preferred language">
                      <select {...field("language")}>
                        <option>English</option>
                        <option>Urdu</option>
                      </select>
                    </Field>
                  </div>
                  <label className="checkbox-label">
                    <input type="checkbox" {...field("consent")} />
                    <span>
                      I agree to the{" "}
                      <Link to="/terms-and-conditions">Terms</Link> and{" "}
                      <Link to="/privacy-policy">Privacy Policy</Link>.
                    </span>
                  </label>
                  {errors.consent && (
                    <small className="field-error">
                      {t(errors.consent.message || "")}
                    </small>
                  )}
                </>
              )}
              {verify && MOCK_MODE && (
                <Field
                  label="Verification code"
                  inputMode="numeric"
                  maxLength={6}
                  {...field("code")}
                  error={errors.code?.message}
                />
              )}
              {!register && !forgot && !reset && !verify && (
                <div className="login-options">
                  <label className="checkbox-label">
                    <input type="checkbox" {...field("remember")} />
                    {t("Remember me")}
                  </label>
                  <Link to="/forgot-password">{t("Forgot password?")}</Link>
                </div>
              )}
              {error && <Notice tone="error">{error}</Notice>}
              {!MOCK_MODE && (reset || verify) && (error || !token) && (
                <Link to={reset ? "/forgot-password" : "/login"}>
                  {reset
                    ? "Request a new password reset link"
                    : "Sign in and request a new link in Settings"}
                </Link>
              )}
              <Button disabled={isSubmitting} type="submit">
                {isSubmitting
                  ? "Please wait…"
                  : t(
                      register
                        ? "Create farmer account"
                        : forgot
                          ? MOCK_MODE
                            ? "Create demo recovery link"
                            : "Send reset link"
                          : reset
                            ? "Reset password"
                            : verify
                              ? "Verify account"
                              : "Login",
                    )}
                <ArrowRight size={17} />
              </Button>
            </form>
          )}
          {!done && !register && !forgot && !reset && !verify && (
            <>
              {MOCK_MODE && (
                <>
                  <div className="auth-divider">
                    <span>TRY THE DEMONSTRATION</span>
                  </div>
                  <button
                    className="demo-credentials"
                    onClick={() => {
                      setValue(
                        "email",
                        admin
                          ? "admin@agrodetector.demo"
                          : "farmer@agrodetector.demo",
                      );
                      setValue("password", admin ? "Admin123!" : "Farmer123!");
                    }}
                  >
                    <span>
                      <strong>
                        {admin ? "Administrator" : "Farmer"} demo account
                      </strong>
                      <small>
                        {admin
                          ? "admin@agrodetector.demo"
                          : "farmer@agrodetector.demo"}
                      </small>
                    </span>
                    <span>
                      <code>{admin ? "Admin123!" : "Farmer123!"}</code>
                      <small>Click to fill ↗</small>
                    </span>
                  </button>
                </>
              )}
              <p className="auth-bottom">
                {admin ? "Farmer account?" : "New to Agro-Detector?"}{" "}
                <Link to={admin ? "/login" : "/register"}>
                  {admin ? "Farmer login" : "Create an account"}
                </Link>
              </p>
            </>
          )}
          {register && (
            <p className="auth-bottom">
              Already growing with us? <Link to="/login">Sign in</Link>
            </p>
          )}
          <p className="auth-disclaimer">
            {MOCK_MODE
              ? "Academic demonstration · No live backend connected"
              : "Agro-Detector · University of Central Punjab"}
          </p>
        </div>
        <div className="auth-panel-footer">
          © 2026 Agro-Detector <Link to="/help">Need help?</Link>
        </div>
      </div>
    </div>
  );
}
