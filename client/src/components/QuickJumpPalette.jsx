import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { ArrowRightIcon, BookOpenIcon, CoinsIcon, CompassIcon, SearchIcon, UserIcon, XIcon } from "./Icons";
import { Avatar } from "./ui";

function getNavItems(user) {
  if (!user) {
    return [
      { id: "home", label: "Home", hint: "Landing & skill matcher", to: "/", group: "Pages" },
      { id: "login", label: "Log in", hint: "Sign in to your account", to: "/login", group: "Account" },
      { id: "register", label: "Sign up free", hint: "Create a learner or teacher profile", to: "/register", group: "Account" },
    ];
  }
  if (user.role === "admin") {
    return [
      { id: "admin", label: "Admin panel", hint: "Platform overview & metrics", to: "/admin", group: "Admin" },
      { id: "admin-users", label: "Manage users", hint: "Suspend, restore or inspect accounts", to: "/admin/users", group: "Admin" },
      { id: "admin-sessions", label: "Sessions & chats", hint: "Inspect and moderate sessions", to: "/admin/sessions", group: "Admin" },
      { id: "admin-activity", label: "Activity log", hint: "Recent system events", to: "/admin/activity", group: "Admin" },
      { id: "learners", label: "Learners directory", hint: "Browse learner goals", to: "/find-students", group: "Directory" },
      { id: "coins", label: "Leaderboard", hint: "Tutor & learner standings", to: "/coins", group: "Directory" },
    ];
  }
  const common = [
    { id: "dashboard", label: "Dashboard", hint: "Study summary, streak & recent sessions", to: "/dashboard", group: "Workspace" },
    { id: "skills", label: user.role === "teacher" ? "Teaching skills" : "Learning goals", hint: "Manage your skill list", to: "/skills", group: "Workspace" },
    { id: "live", label: "Study lobby", hint: "Propose dates, agree on requests & join live rooms", to: "/live", group: "Workspace" },
    { id: "sessions", label: "My sessions", hint: "History, transcripts & notes", to: "/sessions", group: "Workspace" },
    { id: "coins", label: "Coins & Ranking", hint: "Progress, leaderboard & activity log", to: "/coins", group: "Workspace" },
    { id: "profile", label: "Edit profile", hint: "Bio, photo & intro video", to: "/profile", group: "Account" },
  ];
  if (user.role === "learner") {
    common.splice(1, 0, { id: "find-tutor", label: "Find a tutor", hint: "Search tutors by skill or topic", to: "/find-tutor", group: "Workspace" });
  } else {
    common.splice(1, 0, { id: "find-students", label: "Find students", hint: "See learners matching your skills", to: "/find-students", group: "Workspace" });
  }
  return common;
}

export default function QuickJumpPalette({ open, onClose, onCycleTheme, themeChoice }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [tutors, setTutors] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    // Focus input on next tick after mount
    const t = setTimeout(() => inputRef.current?.focus(), 10);
    // Load tutors so users can jump straight to a mentor or skill
    api
      .get("/tutors")
      .then((res) => setTutors(res.data || []))
      .catch(() => {});
    return () => clearTimeout(t);
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const navItems = getNavItems(user).map((item) => ({
      ...item,
      icon: item.group === "Account" ? "user" : "compass",
      run: () => navigate(item.to),
    }));

    const themeAction = {
      id: "theme",
      label: `Switch color theme (currently ${themeChoice})`,
      hint: "Cycles System, Light, and Dark",
      group: "Preferences",
      icon: "book",
      run: () => onCycleTheme(),
    };

    const tutorItems = tutors
      .filter((t) => {
        if (!q) return false;
        return t.name.toLowerCase().includes(q) || (t.teachSkills || []).some((s) => s.toLowerCase().includes(q));
      })
      .slice(0, 5)
      .map((t) => ({
        id: `tutor-${t.id}`,
        label: t.name,
        hint: t.teachSkills?.length ? `Teaches ${t.teachSkills.slice(0, 3).join(", ")}` : "Tutor profile",
        group: "Tutors",
        tutor: t,
        run: () => navigate(`/tutors/${t.id}`),
      }));

    const base = [...navItems, themeAction];
    const filteredBase = q
      ? base.filter((item) => item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q) || item.group.toLowerCase().includes(q))
      : base;

    const searchShortcut =
      q && user?.role !== "teacher" && user?.role !== "admin"
        ? [
            {
              id: "search-tutors-query",
              label: `Search tutors for "${query.trim()}"`,
              hint: user ? "Open Find a Tutor with this filter" : "Sign in or browse matching tutors",
              group: "Search",
              icon: "search",
              run: () => navigate(user ? `/find-tutor?q=${encodeURIComponent(query.trim())}` : `/register`),
            },
          ]
        : [];

    return [...filteredBase, ...tutorItems, ...searchShortcut];
  }, [query, user, tutors, themeChoice, navigate, onCycleTheme]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (event.key === "Enter" && items[activeIndex]) {
      event.preventDefault();
      items[activeIndex].run();
      if (items[activeIndex].id !== "theme") onClose();
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl animate-fade-in overflow-hidden rounded-md border border-outline bg-surface-bright"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-outline-variant px-4 py-3">
          <SearchIcon size={18} className="text-on-surface-variant" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, search a skill (e.g. Python), or switch theme..."
            className="w-full bg-transparent text-body-md text-on-surface placeholder:text-ink-400 focus:outline-none"
          />
          <button type="button" onClick={onClose} className="btn btn-ghost size-8 p-0" aria-label="Close quick jump">
            <XIcon size={16} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-body-sm text-on-surface-variant">No matching pages or tutors for &ldquo;{query}&rdquo;.</p>
          ) : (
            <ul className="space-y-0.5" role="listbox">
              {items.map((item, idx) => {
                const selected = idx === activeIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        item.run();
                        if (item.id !== "theme") onClose();
                      }}
                      className={`flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left transition-colors duration-120 ${
                        selected ? "bg-primary-container text-on-primary-container" : "text-on-surface hover:bg-surface-container-low"
                      }`}
                    >
                      {item.tutor ? (
                        <Avatar person={item.tutor} size={28} />
                      ) : (
                        <span className={`flex size-7 items-center justify-center rounded-xs border border-outline-variant bg-surface-container-low ${selected ? "text-primary" : "text-on-surface-variant"}`}>
                          {item.icon === "user" && <UserIcon size={15} />}
                          {item.icon === "book" && <BookOpenIcon size={15} />}
                          {item.icon === "search" && <SearchIcon size={15} />}
                          {item.icon === "coins" && <CoinsIcon size={15} />}
                          {(!item.icon || item.icon === "compass") && <CompassIcon size={15} />}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-label-lg">{item.label}</p>
                        <p className={`truncate text-body-sm ${selected ? "text-on-primary-container/80" : "text-on-surface-variant"}`}>{item.hint}</p>
                      </div>
                      <span className="eyebrow shrink-0">{item.group}</span>
                      {selected && <ArrowRightIcon size={14} className="shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant bg-surface-container-low px-4 py-2 text-body-sm text-on-surface-variant">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="kbd">&uarr;&darr;</kbd> Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="kbd">&crarr;</kbd> Open
            </span>
            <span className="flex items-center gap-1">
              <kbd className="kbd">Esc</kbd> Close
            </span>
          </div>
          <span className="meta">Skill Swap Index</span>
        </div>
      </div>
    </div>
  );
}
