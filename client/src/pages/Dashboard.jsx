import { Link, Navigate } from "react-router-dom";
import { ArrowRightIcon, CalendarIcon, CheckIcon, MicIcon, VideoIcon } from "../components/Icons";
import { Alert, Avatar, Badge, Container, EmptyState, ListRowSkeleton, StatCard, StatusBadge } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import useFetch from "../hooks/useFetch";
import { formatScheduledLabel, isMyTurn, otherPerson } from "../utils/format";

export default function Dashboard() {
  const { user } = useAuth();
  const { sessionsVersion } = useSocket();
  const isAdmin = user.role === "admin";
  const { data: connections, loading, error } = useFetch(isAdmin ? null : "/connections", sessionsVersion);

  // admins have their own panel
  if (isAdmin) return <Navigate to="/admin" replace />;

  const isTeacher = user.role === "teacher";
  const list = connections || [];
  const completed = list.filter((c) => c.status === "ended").length;
  const active = list.find((c) => c.status === "active");
  const waiting = list.filter((c) => c.status === "pending");
  const needsMyAgreement = waiting.filter((r) => isMyTurn(r, user));
  const recent = list.slice(0, 5);

  const mySkills = isTeacher ? user.teachSkills : user.learnSkills;
  const checklist = [
    { label: isTeacher ? "Add at least one skill you teach" : "Add at least one learning goal", done: mySkills.length > 0, to: "/skills" },
    { label: "Write a short bio about your focus", done: Boolean(user.bio?.trim()), to: "/profile" },
    { label: "Upload a profile photo", done: Boolean(user.pictureUrl), to: "/profile" },
    ...(isTeacher ? [{ label: "Add an intro video for learners", done: Boolean(user.videoUrl), to: "/profile" }] : []),
    { label: "Complete your first 1-to-1 session", done: completed > 0, to: isTeacher ? "/find-students" : "/find-tutor" },
  ];
  const doneCount = checklist.filter((item) => item.done).length;
  const showChecklist = !loading && doneCount < checklist.length;
  const readinessPct = Math.round((doneCount / checklist.length) * 100);

  return (
    <Container>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar person={user} size={64} />
          <div>
            <p className="eyebrow text-primary">{isTeacher ? "Tutor workspace" : "Learner workspace"}</p>
            <h1 className="page-title">Welcome back, {user.name}</h1>
            <p className="page-subtitle">Your {isTeacher ? "teaching" : "learning"} progress and arranged sessions.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/live" className="btn btn-secondary">
            <CalendarIcon size={15} />
            <span>Study lobby</span>
          </Link>
          <Link to={isTeacher ? "/find-students" : "/find-tutor"} className="btn btn-primary">
            <span>{isTeacher ? "Arrange with students" : "Find a tutor"}</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>
      </div>

      {active && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-md border border-success/30 bg-success-container p-5">
          <div className="flex items-center gap-3">
            <span className="size-2.5 animate-pulse rounded-full bg-success" aria-hidden="true" />
            <p className="font-semibold text-on-success-container">
              Your {active.skill} session ({active.callMode === "audio" ? "Audio" : "Video"}) with {otherPerson(active, user).name} is live right now.
            </p>
          </div>
          <Link to={`/sessions/${active.id}`} className="btn btn-success">
            <span>Join study room</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>
      )}
      {!active && needsMyAgreement.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-md border border-warning/30 bg-warning-container p-5">
          <p className="font-semibold text-on-warning-container">
            You have {needsMyAgreement.length} session proposal(s) waiting for your agreement on date &amp; time.
          </p>
          <Link to="/live" className="btn btn-primary">
            <span>Review &amp; agree</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>
      )}
      {!active && needsMyAgreement.length === 0 && waiting.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-md border border-brand-200 bg-primary-container/60 p-5 text-on-primary-container">
          <p className="font-semibold">
            You have {waiting.length} outgoing proposal(s) waiting for your partner&rsquo;s confirmation.
          </p>
          <Link to="/live" className="btn btn-primary">
            <span>View in Study Lobby</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-3">
        <StatCard
          label={isTeacher ? "Skills taught" : "Learning goals"}
          value={mySkills.length}
          to="/skills"
          linkText="Manage skills"
        />
        <StatCard label={isTeacher ? "Sessions taught" : "Sessions attended"} value={loading ? "…" : completed} to="/sessions" linkText="View sessions" />
        <StatCard label="Coins balance" value={user.coins} accent="text-secondary" to="/coins" linkText="View ranking" />
      </div>

      <div className={`mt-10 grid gap-8 ${showChecklist ? "lg:grid-cols-12" : ""}`}>
        <section className={showChecklist ? "lg:col-span-7" : ""}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-headline-md">Recent sessions</h2>
            <Link to="/sessions" className="link text-label-lg">
              See all &rarr;
            </Link>
          </div>
          {loading && <ListRowSkeleton count={3} />}
          <Alert>{error}</Alert>
          {!loading && recent.length === 0 && (
            <EmptyState
              title="No sessions yet"
              action={
                <Link to={isTeacher ? "/find-students" : "/find-tutor"} className="btn btn-primary">
                  {isTeacher ? "Browse students" : "Find a tutor"}
                </Link>
              }
            >
              {isTeacher ? "Invite a learner from Find Students or wait for an incoming request." : "Find a tutor, choose a date, time & call format, and send a request."}
            </EmptyState>
          )}
          <ul className="space-y-3">
            {recent.map((connection) => {
              const other = otherPerson(connection, user);
              return (
                <li key={connection.id}>
                  <Link to={`/sessions/${connection.id}`} className="card card-interactive flex flex-wrap items-center gap-4 p-4">
                    <Avatar person={other} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-on-surface">
                        {connection.skill} <span className="font-normal text-on-surface-variant">with {other.name}</span>
                      </p>
                      <p className="meta mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{formatScheduledLabel(connection.scheduledFor || connection.startedAt || connection.requestedAt)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone="neutral">
                        {connection.callMode === "audio" ? <MicIcon size={12} /> : <VideoIcon size={12} />}
                        <span>{connection.callMode === "audio" ? "Audio" : "Video"}</span>
                      </Badge>
                      <StatusBadge status={connection.status} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {showChecklist && (
          <aside className="lg:col-span-5">
            <section className="card">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="eyebrow">Getting started</p>
                  <h2 className="mt-1 text-title-lg">Profile setup</h2>
                </div>
                <span className="meta text-primary">
                  {doneCount}/{checklist.length} ({readinessPct}%)
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-container-high">
                <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${readinessPct}%` }} />
              </div>
              <ul className="mt-4 divide-y divide-outline-variant">
                {checklist.map((item) => (
                  <li key={item.label} className="py-2.5 first:pt-0 last:pb-0">
                    <Link to={item.to} className="group flex items-center justify-between gap-3 text-body-sm">
                      <span className="flex items-center gap-2.5">
                        <span
                          className={`flex size-5 shrink-0 items-center justify-center rounded-xs border ${
                            item.done ? "border-success bg-success-container text-on-success-container" : "border-outline-variant bg-surface-container-low text-transparent"
                          }`}
                        >
                          <CheckIcon size={12} />
                        </span>
                        <span className={item.done ? "text-on-surface-variant line-through" : "font-medium text-on-surface group-hover:text-primary"}>
                          {item.label}
                        </span>
                      </span>
                      {!item.done && <ArrowRightIcon size={14} className="text-on-surface-variant group-hover:text-primary" />}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        )}
      </div>
    </Container>
  );
}
