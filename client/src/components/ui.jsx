// Small reusable UI pieces used by many pages.
// Styled with the "Cream & Cobalt Library" design system (see src/index.css).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fileUrl } from "../api/client";
import { BookOpenIcon, CheckIcon, CopyIcon } from "./Icons";

// the centred page-width box every page puts its content in
export function Container({ children, className = "" }) {
  // a caller-supplied max-w-* (e.g. max-w-md on the auth pages) replaces the default page width
  const width = /(^|\s)max-w-/.test(className) ? "" : "max-w-page";
  return <div className={`mx-auto w-full ${width} px-4 py-section sm:px-6 lg:px-page-margin ${className}`}>{children}</div>;
}

export function Avatar({ person, size = 48, className = "" }) {
  const style = { width: size, height: size };
  const src = fileUrl(person?.pictureUrl);
  // remember which picture failed to load, so a missing file falls back to the initial
  const [failedSrc, setFailedSrc] = useState("");
  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        onError={() => setFailedSrc(src)}
        alt={person.name}
        style={style}
        className={`shrink-0 rounded-full border border-outline-variant object-cover ${className}`}
      />
    );
  }
  const letter = (person?.name || "?").charAt(0).toUpperCase();
  return (
    <div
      style={{ ...style, fontSize: Math.round(size / 2.3) }}
      className={`flex shrink-0 items-center justify-center rounded-full border border-brand-200 bg-primary-container font-display font-semibold text-on-primary-container ${className}`}
      aria-hidden="true"
    >
      {letter}
    </div>
  );
}

export function Spinner({ label = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-on-surface-variant" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-outline-variant border-t-primary" />
      <span className="meta">{label}</span>
    </div>
  );
}

export function TutorCardSkeleton() {
  return (
    <div className="card flex flex-col gap-5" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="skeleton size-13 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-3 w-24" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="skeleton h-3 w-14" />
        <div className="flex gap-1.5">
          <div className="skeleton h-6 w-16" />
          <div className="skeleton h-6 w-20" />
          <div className="skeleton h-6 w-14" />
        </div>
      </div>
      <div className="skeleton mt-auto h-9 w-full" />
    </div>
  );
}

export function ListRowSkeleton({ count = 3 }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card flex items-center gap-4 p-4">
          <div className="skeleton size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-48" />
            <div className="skeleton h-3 w-28" />
          </div>
          <div className="skeleton h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

const ALERT_STYLES = {
  error: "border-error/25 bg-error-container text-on-error-container",
  success: "border-success/25 bg-success-container text-on-success-container",
  info: "border-brand-200 bg-brand-50 text-on-primary-container",
  warning: "border-warning/25 bg-warning-container text-on-warning-container",
};

export function Alert({ type = "error", children, className = "" }) {
  if (!children) return null;
  return (
    <div role={type === "error" ? "alert" : "status"} className={`rounded-sm border px-4 py-3 text-body-sm font-medium ${ALERT_STYLES[type]} ${className}`}>
      {children}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-md border border-dashed border-outline-variant bg-surface-container-low px-6 py-12 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface-variant" aria-hidden="true">
        {icon || <BookOpenIcon size={24} />}
      </div>
      <h3 className="font-display text-headline-sm">{title}</h3>
      {children && <p className="mt-1 max-w-md text-body-sm text-on-surface-variant">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, to, linkText, accent = "text-primary" }) {
  return (
    <div className="card flex flex-col transition-[border-color] duration-150 hover:border-outline">
      <p className="eyebrow">{label}</p>
      <p className={`mt-3 font-mono text-headline-lg font-medium tabular-nums ${accent}`}>{value}</p>
      {hint && <p className="mt-1 text-body-sm text-on-surface-variant">{hint}</p>}
      {to && (
        <Link to={to} className="link mt-auto pt-4 text-label-lg">
          {linkText} &rarr;
        </Link>
      )}
    </div>
  );
}

// status pills: a coloured dot + label, full radius (design system: "full pills for status")
const STATUS = {
  pending: ["Waiting", "warning"],
  active: ["Active", "success"],
  ended: ["Completed", "neutral"],
  rejected: ["Declined", "error"],
  cancelled: ["Cancelled", "neutral"],
};

const DOT = {
  neutral: "bg-outline",
  teach: "bg-primary",
  learn: "bg-secondary",
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
};

export function StatusBadge({ status }) {
  const [text, tone] = STATUS[status] || [status, "neutral"];
  return (
    <Badge tone={tone} pill>
      <span className={`size-1.5 rounded-full ${DOT[tone]} ${status === "active" ? "animate-pulse" : ""}`} aria-hidden="true" />
      {text}
    </Badge>
  );
}

const TONES = {
  neutral: "border-outline-variant bg-surface-container-low text-on-surface-variant",
  teach: "border-transparent bg-primary-container text-on-primary-container",
  learn: "border-transparent bg-secondary-container text-on-secondary-container",
  success: "border-transparent bg-success-container text-on-success-container",
  warning: "border-transparent bg-warning-container text-on-warning-container",
  error: "border-transparent bg-error-container text-on-error-container",
};

// compact metadata tag in mono type
export function Badge({ children, tone = "teach", pill = false, className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-label-md whitespace-nowrap tabular-nums ${pill ? "rounded-full" : "rounded-xs"} ${TONES[tone] || TONES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

// skill chips: cobalt for skills someone teaches, vermilion for skills someone wants to learn.
// Optional onSelect makes each chip interactive (useful for filtering or quick-picking).
export function SkillTags({ skills, variant = "teach", empty = "No skills listed yet", onSelect, selectedSkill, highlightSkills = [] }) {
  if (!skills?.length) return <p className="text-body-sm text-on-surface-variant">{empty}</p>;
  const highlightSet = new Set(highlightSkills.map((s) => s.toLowerCase()));

  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.map((skill) => {
        const isSelected = selectedSkill && selectedSkill.toLowerCase() === skill.toLowerCase();
        const isMatch = highlightSet.has(skill.toLowerCase());
        const base = `chip ${variant === "learn" ? "chip-learn" : "chip-teach"}`;
        const extra = isSelected
          ? "ring-2 ring-primary ring-offset-1 ring-offset-surface"
          : isMatch
            ? "border-primary/40 font-semibold"
            : "";

        if (onSelect) {
          return (
            <button
              key={skill}
              type="button"
              onClick={() => onSelect(skill)}
              aria-pressed={Boolean(isSelected)}
              className={`${base} ${extra} cursor-pointer transition-transform duration-120 hover:-translate-y-px active:translate-y-0`}
              title={`Filter or select ${skill}`}
            >
              {skill}
            </button>
          );
        }
        return (
          <span key={skill} className={`${base} ${extra}`}>
            {skill}
          </span>
        );
      })}
    </div>
  );
}

// Two-step inline confirmation button so destructive actions don't rely on browser window.confirm()
export function InlineConfirmButton({
  label,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  prompt = "Confirm?",
  className = "btn btn-danger",
  confirmClassName = "btn btn-danger btn-sm",
  disabled = false,
  onConfirm,
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(timer);
  }, [armed]);

  if (armed) {
    return (
      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-sm border border-error/30 bg-error-container/60 px-2.5 py-1 animate-fade-in">
        <span className="text-body-sm font-medium text-on-error-container">{prompt}</span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setArmed(false);
            onConfirm();
          }}
          className={confirmClassName}
        >
          {confirmLabel}
        </button>
        <button type="button" disabled={disabled} onClick={() => setArmed(false)} className="btn btn-ghost btn-sm">
          {cancelLabel}
        </button>
      </div>
    );
  }

  return (
    <button type="button" disabled={disabled} onClick={() => setArmed(true)} className={className}>
      {label}
    </button>
  );
}

export function CopyButton({ text, label = "Copy", copiedLabel = "Copied", className = "btn btn-secondary btn-sm" }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return (
    <button type="button" onClick={handleCopy} className={className}>
      {copied ? <CheckIcon size={15} className="text-success" /> : <CopyIcon size={15} />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

export function PageHeader({ title, subtitle, eyebrow, children }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-outline-variant pb-6">
      <div>
        {eyebrow && <p className="eyebrow mb-1.5 text-primary">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

// a table that scrolls sideways on small screens
export function Table({ head, children }) {
  return (
    <div className="overflow-x-auto rounded-md border border-outline-variant bg-surface-container-lowest">
      <table className="w-full text-left text-body-sm">
        <thead className="border-b border-outline-variant bg-surface-container-low">
          <tr>
            {head.map((h) => (
              <th key={h} className="eyebrow px-4 py-3 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">{children}</tbody>
      </table>
    </div>
  );
}
