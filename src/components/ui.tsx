import {
  forwardRef,
  useState,
  useId,
  isValidElement,
  cloneElement,
  type ReactElement,
  type ReactNode,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
} from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Sun,
  Moon,
  Globe,
  Leaf,
  Inbox,
  Download,
  Loader2,
  X,
} from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cva } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { useApp } from "../contexts/AppContext";
export function cn(...v: Parameters<typeof clsx>) {
  return twMerge(clsx(v));
}
const variants = cva("btn", {
  variants: {
    variant: {
      primary: "btn-primary",
      outline: "btn-outline",
      ghost: "btn-ghost",
      danger: "btn-danger",
    },
  },
  defaultVariants: { variant: "primary" },
});
export function Button({
  children,
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost" | "danger";
}) {
  return (
    <button className={cn(variants({ variant }), className)} {...props}>
      {children}
    </button>
  );
}
export function Go({
  to,
  children,
  outline = false,
  className = "",
}: {
  to: string;
  children: ReactNode;
  outline?: boolean;
  className?: string;
}) {
  return (
    <Link
      className={cn("btn", outline ? "btn-outline" : "btn-primary", className)}
      to={to}
    >
      {children}
    </Link>
  );
}
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark">
        <Leaf size={25} />
        <i />
      </span>
      {!compact && (
        <span>
          agro<span className="logo-light">detector</span>
          <small>INTELLIGENCE THAT GROWS</small>
        </span>
      )}
    </Link>
  );
}
export function Badge({
  children,
  tone = "green",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`card ${className}`}>{children}</section>;
}
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="page-title">
      <div>
        {eyebrow && <div className="eyebrow">{t(eyebrow)}</div>}
        <h1>{t(title)}</h1>
        {description && <p>{t(description)}</p>}
      </div>
      {action}
    </div>
  );
}
export function SectionTitle({
  title,
  to,
  action,
}: {
  title: string;
  to?: string;
  action?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="section-title">
      <h2>{t(title)}</h2>
      {to ? (
        <Link to={to}>
          {t("View all")} <ArrowUpRight size={15} />
        </Link>
      ) : (
        action
      )}
    </div>
  );
}
export const Field = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    error?: string;
    children?: ReactNode;
  }
>(function Field({ label, error, children, ...props }, ref) {
  const { t } = useTranslation();
  const id = useId();
  const fieldId = props.id || id;
  const control =
    isValidElement(children) &&
    ["select", "textarea", "input"].includes(String(children.type))
      ? cloneElement(children as ReactElement<Record<string, unknown>>, {
          id: fieldId,
          "aria-label": t(label),
          "aria-invalid": !!error,
        })
      : children;
  return (
    <label className="field" htmlFor={fieldId}>
      <span>
        {t(label)}
        {props.required && <span aria-hidden="true"> *</span>}
      </span>
      {control || (
        <input
          ref={ref}
          aria-label={t(label)}
          aria-invalid={!!error}
          {...props}
          id={fieldId}
        />
      )}{" "}
      {error && (
        <small className="field-error" role="alert">
          {t(error)}
        </small>
      )}
    </label>
  );
});
export function Select({
  label,
  options,
  value,
  onChange,
  required = false,
  disabled = false,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (s: string) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Field label={label} required={required}>
      <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {t(o)}
          </option>
        ))}
      </select>
    </Field>
  );
}
export function Toggle({
  label,
  checked,
  onChange,
  description,
}: {
  label: string;
  checked: boolean;
  onChange: (b: boolean) => void;
  description?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="toggle-row">
      <div>
        <strong>{t(label)}</strong>
        {description && <p>{t(description)}</p>}
      </div>
      <button
        className={`switch ${checked ? "on" : ""}`}
        role="switch"
        aria-checked={checked}
        aria-label={t(label)}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}
export function Language() {
  const { i18n } = useTranslation();
  return (
    <button
      className="icon-btn language"
      aria-label="Change language"
      onClick={() => i18n.changeLanguage(i18n.language === "en" ? "ur" : "en")}
    >
      <Globe size={17} />
      <span>{i18n.language === "en" ? "EN" : "اردو"}</span>
    </button>
  );
}
export function Theme() {
  const { theme, setTheme } = useApp();
  return (
    <button
      className="icon-btn"
      aria-label="Toggle theme"
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
    >
      {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
    </button>
  );
}
export function SearchInput({
  value,
  onChange,
  placeholder = "Search",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="search-input">
      <Search size={17} />
      <input
        aria-label={t(placeholder)}
        placeholder={t(placeholder)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button aria-label="Clear search" onClick={() => onChange("")}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}
export function Empty({
  title = "No records yet",
  description = "Start an analysis to see your results here.",
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="empty">
      <Inbox size={36} />
      <h3>{t(title)}</h3>
      <p>{t(description)}</p>
      {action}
    </div>
  );
}
export function Skeleton() {
  return (
    <div aria-label="Loading" className="skeleton-grid">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div className="skeleton" key={i} />
      ))}
    </div>
  );
}
export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="loading">
      <Loader2 className="spin" />
      {label}
    </div>
  );
}
export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <div className={`notice notice-${tone}`}>{children}</div>;
}
export function Confidence({ value }: { value: number }) {
  const { t } = useTranslation();
  return (
    <div className="confidence">
      <div>
        <strong>{value.toFixed(1)}%</strong>
        <Badge tone={value < 60 ? "amber" : "green"}>
          {t(value >= 80 ? "High" : value >= 60 ? "Medium" : "Low")}{" "}
          {t("Confidence")}
        </Badge>
      </div>
      <div className="progress">
        <span style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
export function Pagination({
  page,
  total,
  pageSize = 6,
  onChange,
}: {
  page: number;
  total: number;
  pageSize?: number;
  onChange: (v: number) => void;
}) {
  const { t } = useTranslation();
  const count = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="pagination">
      <span>
        {total} records · {page} / {count}
      </span>
      <Button
        variant="outline"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={16} />
        {t("Previous")}
      </Button>
      <Button
        variant="outline"
        disabled={page >= count}
        onClick={() => onChange(page + 1)}
      >
        {t("Next")}
        <ChevronRight size={16} />
      </Button>
    </div>
  );
}
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="modal-overlay" />
        <DialogPrimitive.Content className="modal">
          <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Review the details below before continuing.
          </DialogPrimitive.Description>
          <DialogPrimitive.Close className="modal-close" aria-label="Close">
            <X size={20} />
          </DialogPrimitive.Close>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
export function Confirm({
  open,
  title,
  description,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onClose} title={t(title)}>
      <p>{description}</p>
      <div className="modal-actions">
        <Button variant="outline" onClick={onClose}>
          {t("Cancel")}
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {t("Continue")}
        </Button>
      </div>
    </Modal>
  );
}
export function Stat({
  label,
  value,
  detail,
  icon,
  change,
}: {
  label: string;
  value: string;
  detail?: string;
  icon: ReactNode;
  change?: string;
}) {
  const { t } = useTranslation();
  return (
    <Card className="stat">
      <div className="stat-top">
        <span>{t(label)}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <div className="stat-value">
        {value}
        {detail && <small>{detail}</small>}
      </div>
      {change && (
        <p>
          <span className="trend-up">↗</span> {t(change)}
        </p>
      )}
    </Card>
  );
}
export { ArrowRight, ArrowUpRight, Download };
