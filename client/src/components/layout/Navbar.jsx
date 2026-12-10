import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import useFetch from "../../hooks/useFetch";
import useTheme from "../../hooks/useTheme";
import { isMyTurn } from "../../utils/format";
import { ROLE_LABELS } from "../../utils/permissions";
import { ChevronDownIcon, CoinsIcon, MenuIcon, SearchIcon, SwapIcon, UserIcon, XIcon } from "../Icons";
import QuickJumpPalette from "../QuickJumpPalette";
import { Avatar } from "../ui";

const THEME_LABEL = { system: "System theme", light: "Light theme", dark: "Dark theme" };

function ThemeToggle({ choice, cycle }) {
  const next = { system: "light", light: "dark", dark: "system" }[choice];
  return (
    <button
      type="button"
      onClick={cycle}
      className="btn btn-ghost size-9 shrink-0 p-0"
      aria-label={`${THEME_LABEL[choice]} (switch to ${next})`}
      title={`${THEME_LABEL[choice]} — click for ${next}`}
    >
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {choice === "light" && (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
        {choice === "dark" && <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />}
        {choice === "system" && (
          <>
            <rect x="3" y="4" width="18" height="12" rx="1.5" />
            <path d="M8 20h8M12 16v4" />
          </>
        )}
      </svg>
    </button>
  );
}

// Concise labels keep horizontal spacing clean across desktop breakpoints
const MENUS = {
  guest: [
    { to: "/", label: "Home", end: true },
    { to: "/login", label: "Log in" },
  ],
  learner: [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/find-tutor", label: "Find tutors" },
    { to: "/skills", label: "Skills" },
    { to: "/live", label: "Lobby" },
    { to: "/sessions", label: "Sessions" },
  ],
  teacher: [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/find-students", label: "Find students" },
    { to: "/skills", label: "Skills" },
    { to: "/live", label: "Lobby" },
    { to: "/sessions", label: "Sessions" },
  ],
  admin: [
    { to: "/admin", label: "Admin" },
    { to: "/find-students", label: "Learners" },
    { to: "/coins", label: "Leaderboard" },
  ],
};

const linkClass = ({ isActive }) =>
  `relative inline-flex items-center gap-1.5 rounded-sm px-3 py-2 text-label-lg whitespace-nowrap transition-colors duration-120 ease-state-change lg:rounded-none lg:px-0 lg:py-1 ${
    isActive
      ? "bg-primary-container text-on-primary-container lg:bg-transparent lg:text-primary lg:after:absolute lg:after:inset-x-0 lg:after:-bottom-[20px] lg:after:h-0.5 lg:after:bg-primary"
      : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface lg:hover:bg-transparent"
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const { connected, incomingCall, sessionsVersion } = useSocket();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const accountRef = useRef(null);
  const theme = useTheme();

  const isMember = user && user.role !== "admin";
  const { data: connections } = useFetch(isMember ? "/connections" : null, sessionsVersion);

  const pendingActionCount = useMemo(() => {
    if (!isMember || !connections) return 0;
    return connections.filter((c) => c.status === "active" || (c.status === "pending" && isMyTurn(c, user))).length;
  }, [isMember, connections, user]);

  const links = MENUS[user?.role || "guest"];

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setAccountOpen(false);
        setMobileOpen(false);
      }
    }
    function onPointerDown(e) {
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  function handleLogout() {
    logout();
    setMobileOpen(false);
    setAccountOpen(false);
    navigate("/login");
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface-bright">
        <nav className="mx-auto flex h-16 max-w-page items-center justify-between gap-6 px-4 sm:px-6 lg:px-page-margin" aria-label="Primary">
          {/* Left: Brand */}
          <Link to="/" className="flex shrink-0 items-center gap-2.5 font-display text-headline-sm text-on-surface">
            <span className="flex size-8 items-center justify-center rounded-xs bg-primary text-on-primary" aria-hidden="true">
              <SwapIcon size={17} />
            </span>
            <span>Skill Swap</span>
          </Link>

          {/* Center: Clean single-line navigation links */}
          <ul className="hidden items-center gap-7 lg:flex">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end={link.end} className={linkClass}>
                  <span>{link.label}</span>
                  {link.to === "/live" && (incomingCall || pendingActionCount > 0) && (
                    <span
                      className={`inline-flex min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] leading-4 text-on-secondary tabular-nums ${
                        incomingCall ? "animate-pulse bg-secondary" : "bg-primary text-on-primary"
                      }`}
                      title={incomingCall ? "Incoming call" : `${pendingActionCount} item(s) waiting`}
                    >
                      {incomingCall ? "!" : pendingActionCount}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Right: Compact utilities + unified account menu */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="btn btn-ghost size-9 shrink-0 p-0"
              aria-label="Quick jump search (Ctrl+K)"
              title="Quick jump (Ctrl+K)"
            >
              <SearchIcon size={18} />
            </button>
            <ThemeToggle {...theme} />

            {user ? (
              <div ref={accountRef} className="relative ml-1 hidden lg:block">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2.5 rounded-sm border border-outline-variant bg-surface-container-low py-1 pr-2.5 pl-1.5 transition-colors duration-120 hover:border-outline"
                >
                  <span className="relative">
                    <Avatar person={user} size={30} />
                    <span
                      className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-surface-container-low ${connected ? "bg-success" : "bg-ink-300"}`}
                      title={connected ? "Live updates on" : "Reconnecting..."}
                    />
                  </span>
                  <span className="max-w-28 truncate text-label-lg text-on-surface">{user.name}</span>
                  <ChevronDownIcon size={14} className={`text-on-surface-variant transition-transform duration-120 ${accountOpen ? "rotate-180" : ""}`} />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 animate-fade-in overflow-hidden rounded-md border border-outline-variant bg-surface-bright py-1"
                  >
                    <div className="border-b border-outline-variant px-4 py-3">
                      <p className="truncate text-label-lg text-on-surface">{user.name}</p>
                      <p className="eyebrow mt-0.5">{ROLE_LABELS[user.role]}</p>
                    </div>

                    {isMember && (
                      <>
                        <Link
                          to="/coins"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center justify-between px-4 py-2.5 text-body-sm text-on-surface hover:bg-surface-container-low"
                        >
                          <span className="flex items-center gap-2">
                            <CoinsIcon size={15} className="text-secondary" />
                            <span>Coins &amp; ranking</span>
                          </span>
                          <span className="meta font-semibold text-on-surface">{user.coins}</span>
                        </Link>
                        <Link
                          to="/profile"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-body-sm text-on-surface hover:bg-surface-container-low"
                        >
                          <UserIcon size={15} className="text-on-surface-variant" />
                          <span>Edit profile</span>
                        </Link>
                      </>
                    )}

                    {user.role === "admin" && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-body-sm text-on-surface hover:bg-surface-container-low"
                      >
                        <UserIcon size={15} className="text-on-surface-variant" />
                        <span>Admin panel</span>
                      </Link>
                    )}

                    <div className="mt-1 border-t border-outline-variant pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full px-4 py-2.5 text-left text-body-sm font-medium text-error hover:bg-error-container/40"
                      >
                        Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/register" className="btn btn-primary btn-sm ml-2 hidden lg:inline-flex">
                Sign up free
              </Link>
            )}

            <button
              type="button"
              className="btn btn-ghost size-9 p-0 lg:hidden"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              aria-controls="main-menu"
              aria-label="Menu"
            >
              {mobileOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
            </button>
          </div>
        </nav>

        {/* Mobile menu */}
        {mobileOpen && (
          <div id="main-menu" className="border-t border-outline-variant bg-surface-bright p-4 lg:hidden">
            <ul className="flex flex-col gap-1">
              {links.map((link) => (
                <li key={link.to}>
                  <NavLink to={link.to} end={link.end} className={linkClass} onClick={() => setMobileOpen(false)}>
                    <span>{link.label}</span>
                    {link.to === "/live" && (incomingCall || pendingActionCount > 0) && (
                      <span className="ml-auto rounded-full bg-primary px-2 py-0.5 font-mono text-[10px] text-on-primary tabular-nums">
                        {incomingCall ? "Call" : pendingActionCount}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>

            {user ? (
              <div className="mt-3 space-y-2 border-t border-outline-variant pt-3">
                <div className="flex items-center justify-between gap-3 px-2 py-1">
                  <div className="flex items-center gap-2.5">
                    <Avatar person={user} size={34} />
                    <div>
                      <p className="text-label-lg text-on-surface">{user.name}</p>
                      <p className="eyebrow">{ROLE_LABELS[user.role]}</p>
                    </div>
                  </div>
                  {isMember && (
                    <Link to="/coins" onClick={() => setMobileOpen(false)} className="chip">
                      <CoinsIcon size={13} className="text-secondary" />
                      <span>{user.coins}</span>
                    </Link>
                  )}
                </div>
                <div className="flex gap-2">
                  {isMember && (
                    <Link to="/profile" onClick={() => setMobileOpen(false)} className="btn btn-secondary btn-sm flex-1">
                      Edit profile
                    </Link>
                  )}
                  <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm flex-1 text-error">
                    Log out
                  </button>
                </div>
              </div>
            ) : (
              <Link to="/register" onClick={() => setMobileOpen(false)} className="btn btn-primary mt-3 w-full">
                Sign up free
              </Link>
            )}
          </div>
        )}
      </header>

      <QuickJumpPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onCycleTheme={theme.cycle} themeChoice={theme.choice} />
    </>
  );
}
