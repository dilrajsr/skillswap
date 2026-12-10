import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import { BookOpenIcon, CalendarIcon, CheckIcon, GraduationCapIcon, MicIcon, VideoIcon, XIcon } from "../components/Icons";
import { Alert, Avatar, Badge, Container, EmptyState, InlineConfirmButton, PageHeader, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { useToast } from "../context/ToastContext";
import useFetch from "../hooks/useFetch";
import { formatScheduledLabel, isMyTurn, otherPerson, toLocalInputValue } from "../utils/format";

function WaitingElapsed({ since }) {
  const [elapsed, setElapsed] = useState(() => Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 1000)));

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [since]);

  const mins = Math.floor(elapsed / 60);
  const secs = String(elapsed % 60).padStart(2, "0");
  return <span className="meta">Updated {mins > 0 ? `${mins}m ${secs}s` : `${secs}s`} ago</span>;
}

function RequestCard({ request, user, awaitingMe, busyId, onAction, onReschedule }) {
  const other = otherPerson(request, user);
  const partnerObj = user.role === "teacher" ? request.learner : request.teacher;
  const partnerSkills = user.role === "teacher" ? partnerObj?.learnSkills : partnerObj?.teachSkills;
  const isInitiator = request.initiatedBy === user.role;
  const [editing, setEditing] = useState(false);
  const [timingMode, setTimingMode] = useState(request.scheduledFor ? "scheduled" : "now");
  const [scheduledFor, setScheduledFor] = useState(() => {
    const base = request.scheduledFor ? new Date(request.scheduledFor) : new Date(Date.now() + 60 * 60 * 1000);
    return toLocalInputValue(base);
  });
  const [durationMinutes, setDurationMinutes] = useState(request.durationMinutes || 45);
  const [callMode, setCallMode] = useState(request.callMode || "video");

  async function saveSchedule(e) {
    e.preventDefault();
    await onReschedule(request.id, {
      scheduledFor: timingMode === "scheduled" && scheduledFor ? new Date(scheduledFor).toISOString() : null,
      durationMinutes,
      callMode,
    });
    setEditing(false);
  }

  return (
    <li className={`card p-5 ${awaitingMe ? "border-primary/40" : ""}`}>
      <div className="flex flex-wrap items-start gap-4">
        <Avatar person={other} size={48} />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-title-md text-on-surface">
              {request.skill} <span className="font-normal text-on-surface-variant">with {other.name}</span>
            </p>
            <Badge tone={awaitingMe ? "warning" : "neutral"} pill>
              {awaitingMe ? "Needs your agreement" : `Waiting on ${other.name}`}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-body-sm text-on-surface-variant">
            <Badge tone="teach">
              <CalendarIcon size={12} />
              <span>{formatScheduledLabel(request.scheduledFor)}</span>
            </Badge>
            <Badge tone={request.callMode === "audio" ? "learn" : "neutral"}>
              {request.callMode === "audio" ? <MicIcon size={12} /> : <VideoIcon size={12} />}
              <span>{request.callMode === "audio" ? "Audio call" : "Video call"}</span>
            </Badge>
            <span className="meta">{request.durationMinutes || 45} min</span>
            <span className="text-outline-variant" aria-hidden="true">&middot;</span>
            <WaitingElapsed since={request.requestedAt} />
          </div>

          {request.agenda && (
            <p className="rounded-xs border border-outline-variant bg-surface-container-low px-3 py-2 text-body-sm text-on-surface-variant">
              <strong className="text-on-surface">Goal:</strong> {request.agenda}
            </p>
          )}
          {(partnerObj?.bio || partnerSkills?.length > 0) && (
            <div className="space-y-1 pt-0.5 text-body-sm text-on-surface-variant">
              {partnerObj?.bio && <p className="line-clamp-2">{partnerObj.bio}</p>}
              {partnerSkills?.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="eyebrow">{user.role === "teacher" ? "Learning:" : "Teaches:"}</span>
                  {partnerSkills.slice(0, 4).map((s) => (
                    <span key={s} className={`chip ${user.role === "teacher" ? "chip-learn" : "chip-teach"}`}>
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {editing && (
        <form onSubmit={saveSchedule} className="mt-4 space-y-3 rounded-sm border border-outline-variant bg-surface-container-low p-4 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="eyebrow">Propose date, time &amp; call format</span>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setTimingMode("now")} className={`chip cursor-pointer ${timingMode === "now" ? "chip-teach border-primary" : ""}`}>
                Start now
              </button>
              <button type="button" onClick={() => setTimingMode("scheduled")} className={`chip cursor-pointer ${timingMode === "scheduled" ? "chip-teach border-primary" : ""}`}>
                Pick date &amp; time
              </button>
            </div>
          </div>

          {timingMode === "scheduled" && (
            <input
              type="datetime-local"
              value={scheduledFor}
              min={toLocalInputValue(new Date())}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="input"
              aria-label="Proposed date and time"
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => setCallMode("video")} className={`pill-filter justify-center ${callMode === "video" ? "pill-filter-active" : ""}`}>
                <VideoIcon size={14} />
                <span>Video</span>
              </button>
              <button type="button" onClick={() => setCallMode("audio")} className={`pill-filter justify-center ${callMode === "audio" ? "pill-filter-active" : ""}`}>
                <MicIcon size={14} />
                <span>Audio</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[30, 45, 60].map((m) => (
                <button key={m} type="button" onClick={() => setDurationMinutes(m)} className={`pill-filter justify-center font-mono ${durationMinutes === m ? "pill-filter-active" : ""}`}>
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busyId === request.id} className="btn btn-primary btn-sm">
              Send updated proposal
            </button>
            <button type="button" onClick={() => setEditing(false)} className="btn btn-ghost btn-sm">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-outline-variant pt-4">
        {awaitingMe && (
          <button type="button" className="btn btn-primary btn-sm" disabled={busyId === request.id} onClick={() => onAction(request, "accept")}>
            <CheckIcon size={15} />
            <span>Agree &amp; open study room</span>
          </button>
        )}

        <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === request.id} onClick={() => setEditing((v) => !v)}>
          <CalendarIcon size={14} />
          <span>{editing ? "Close editor" : awaitingMe ? "Propose new time" : "Edit time / format"}</span>
        </button>

        {user.role === "learner" && (
          <Link to={`/tutors/${request.teacherId}`} className="btn btn-ghost btn-sm">
            Tutor profile
          </Link>
        )}

        <div className="ml-auto flex gap-2">
          {awaitingMe && (
            <button type="button" className="btn btn-ghost btn-sm text-error" disabled={busyId === request.id} onClick={() => onAction(request, "reject")}>
              <XIcon size={14} />
              <span>Decline</span>
            </button>
          )}
          {isInitiator && (
            <InlineConfirmButton
              label="Withdraw"
              prompt="Cancel request?"
              confirmLabel="Yes"
              className="btn btn-ghost btn-sm text-error"
              disabled={busyId === request.id}
              onConfirm={() => onAction(request, "cancel")}
            />
          )}
        </div>
      </div>
    </li>
  );
}

// Unified Study Lobby for both teachers and learners:
//   - Active session -> opens the live study room
//   - Pending proposals -> agree on date/time/call format, counter-propose, or withdraw
export default function LiveSession() {
  const { user } = useAuth();
  const { notify } = useToast();
  const { connected, sessionsVersion } = useSocket();
  const { data, loading, error, reload } = useFetch("/connections", sessionsVersion);
  const [busyId, setBusyId] = useState(null);

  if (loading && !data) return <Spinner label="Checking your study lobby..." />;

  const connections = data || [];
  const active = connections.find((c) => c.status === "active");
  if (active) return <Navigate to={`/sessions/${active.id}`} replace />;

  const pending = connections.filter((c) => c.status === "pending");
  const incoming = pending.filter((r) => isMyTurn(r, user));
  const outgoing = pending.filter((r) => !isMyTurn(r, user));
  const latest = connections[0];

  async function act(connection, action) {
    setBusyId(connection.id);
    try {
      await api.post(`/connections/${connection.id}/${action}`);
      if (action === "accept") notify(`Agreed! Opening ${connection.skill} study room...`, "success");
      if (action === "cancel") notify("Request withdrawn.", "info");
      if (action === "reject") notify("Request declined.", "info");
      reload();
    } catch (err) {
      notify(errorMessage(err, "Could not update the request."), "error");
      reload();
    } finally {
      setBusyId(null);
    }
  }

  async function reschedule(id, payload) {
    setBusyId(id);
    try {
      await api.patch(`/connections/${id}/schedule`, payload);
      notify("Updated date, time & format sent to your partner.", "success");
      reload();
    } catch (err) {
      notify(errorMessage(err, "Could not update schedule."), "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Container className="max-w-3xl">
      <PageHeader
        eyebrow="Scheduling & live room"
        title="Study lobby"
        subtitle="Send requests, propose a date & time, choose video or audio, and enter your study room once both agree."
      >
        <span className="inline-flex items-center gap-2 rounded-xs border border-outline-variant bg-surface-container-low px-3 py-1.5 font-mono text-label-md text-on-surface-variant">
          <span className={`size-2 rounded-full ${connected ? "bg-success" : "animate-pulse bg-warning"}`} aria-hidden="true" />
          <span>{connected ? "Live updates on" : "Reconnecting..."}</span>
        </span>
      </PageHeader>
      <Alert className="mb-4">{error}</Alert>

      {pending.length === 0 ? (
        <>
          {latest?.status === "rejected" && (
            <Alert className="mb-4">
              Your latest {latest.skill} proposal was declined. Choose another time or partner below.
            </Alert>
          )}
          <EmptyState
            icon={user.role === "teacher" ? <BookOpenIcon size={24} /> : <GraduationCapIcon size={24} />}
            title="No pending session proposals"
            action={
              <Link to={user.role === "teacher" ? "/find-students" : "/find-tutor"} className="btn btn-primary">
                {user.role === "teacher" ? "Invite a student" : "Find a tutor"}
              </Link>
            }
          >
            {user.role === "teacher"
              ? "Browse learners to send a session invitation with a proposed date and time, or wait for incoming requests."
              : "Pick a tutor, choose a date, time, and video/audio format, and send a request."}
          </EmptyState>
        </>
      ) : (
        <div className="space-y-8">
          {incoming.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-headline-sm">Needs your agreement ({incoming.length})</h2>
              <ul className="space-y-4">
                {incoming.map((req) => (
                  <RequestCard key={req.id} request={req} user={user} awaitingMe busyId={busyId} onAction={act} onReschedule={reschedule} />
                ))}
              </ul>
            </section>
          )}

          {outgoing.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-headline-sm">Waiting on partner ({outgoing.length})</h2>
              <ul className="space-y-4">
                {outgoing.map((req) => (
                  <RequestCard key={req.id} request={req} user={user} awaitingMe={false} busyId={busyId} onAction={act} onReschedule={reschedule} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Container>
  );
}
