import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import { ArrowLeftIcon, CalendarIcon, ChatIcon, CoinsIcon, MicIcon, NotebookIcon, VideoIcon } from "../components/Icons";
import ChatPanel from "../components/session/ChatPanel";
import StudyNotebook from "../components/session/StudyNotebook";
import VideoCall from "../components/session/VideoCall";
import { Alert, Avatar, Badge, Container, InlineConfirmButton, Spinner, StatusBadge } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { useToast } from "../context/ToastContext";
import useFetch from "../hooks/useFetch";
import { formatScheduledLabel, hasParticipant, otherPerson } from "../utils/format";
import { can, COINS } from "../utils/permissions";

// /sessions/:id - study room: video/audio call + live chat + MongoDB-synced shared study notes.
export default function SessionRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const { notify } = useToast();
  const { connected, sessionsVersion } = useSocket();
  const { data: connection, loading, error, reload } = useFetch(`/connections/${encodeURIComponent(id)}`, sessionsVersion);
  const [ending, setEnding] = useState(false);
  const [tab, setTab] = useState("chat"); // "chat" | "notes"
  const [unreadCount, setUnreadCount] = useState(0);

  const handleIncomingMessage = useCallback(() => {
    setUnreadCount((count) => (tab === "notes" ? count + 1 : 0));
  }, [tab]);

  if (loading && !connection) return <Spinner label="Opening your study room..." />;
  if (error && !connection) {
    return (
      <Container className="max-w-xl">
        <Alert>{error}</Alert>
        <Link to="/sessions" className="btn btn-secondary mt-4">
          <ArrowLeftIcon size={15} />
          <span>My sessions</span>
        </Link>
      </Container>
    );
  }

  const isAdmin = user.role === "admin";
  const isParticipant = hasParticipant(connection, user);
  const isActive = connection.status === "active";
  const other = isAdmin ? null : otherPerson(connection, user);
  const myCoins = user.role === "teacher" ? COINS.teaching : COINS.attending;

  function switchTab(next) {
    setTab(next);
    if (next === "chat") setUnreadCount(0);
  }

  async function handleEnd() {
    setEnding(true);
    try {
      const { data } = await api.post(`/connections/${connection.id}/end`);
      notify(`Session complete! You earned ${data.earned} Skill Coins.`, "success");
      await refreshUser();
      reload();
    } catch (err) {
      notify(errorMessage(err, "Could not end the session."), "error");
    } finally {
      setEnding(false);
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/connections/${connection.id}`);
      notify("Session deleted.", "success");
      navigate("/admin/sessions");
    } catch (err) {
      notify(errorMessage(err, "Could not delete."), "error");
    }
  }

  return (
    <Container>
      {/* clean room header with agreed schedule & call format */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant pb-5">
        <div className="flex items-center gap-4">
          {isAdmin ? (
            <div className="flex -space-x-3">
              <Avatar person={connection.teacher || { name: connection.teacherName }} size={52} />
              <Avatar person={connection.learner || { name: connection.learnerName }} size={52} />
            </div>
          ) : (
            <Avatar person={other} size={56} />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-headline-md sm:text-headline-lg">{connection.skill}</h1>
              <StatusBadge status={connection.status} />
              <Badge tone={connection.callMode === "audio" ? "learn" : "teach"}>
                {connection.callMode === "audio" ? <MicIcon size={12} /> : <VideoIcon size={12} />}
                <span>{connection.callMode === "audio" ? "Audio" : "Video"}</span>
              </Badge>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-body-sm text-on-surface-variant">
              <span>
                {isAdmin ? (
                  <>
                    Tutor <strong>{connection.teacherName}</strong> · Learner <strong>{connection.learnerName}</strong>
                  </>
                ) : (
                  <>
                    {other.roleLabel}: <strong>{other.name}</strong>
                  </>
                )}
              </span>
              <span className="text-outline-variant" aria-hidden="true">&middot;</span>
              <span className="inline-flex items-center gap-1 font-mono text-label-md">
                <CalendarIcon size={12} />
                {formatScheduledLabel(connection.scheduledFor || connection.startedAt || connection.requestedAt)}
              </span>
              <span className="meta">({connection.durationMinutes || 45}m)</span>
            </div>
            {connection.agenda && (
              <p className="mt-1 text-body-sm text-on-surface-variant">
                <strong className="text-on-surface">Focus:</strong> {connection.agenda}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isParticipant && isActive && can(user, "session:end") && (
            <InlineConfirmButton
              label={
                <span className="inline-flex items-center gap-1.5">
                  <CoinsIcon size={15} />
                  <span>End &amp; collect {myCoins} coins</span>
                </span>
              }
              prompt="End for both?"
              confirmLabel="End session"
              disabled={ending}
              onConfirm={handleEnd}
            />
          )}
          {can(user, "session:delete") && (
            <InlineConfirmButton
              label="Delete session"
              prompt="Delete chat & record?"
              confirmLabel="Delete"
              className="btn btn-secondary text-error"
              onConfirm={handleDelete}
            />
          )}
          <Link to={isAdmin ? "/admin/sessions" : "/sessions"} className="btn btn-secondary">
            <ArrowLeftIcon size={15} />
            <span>Back</span>
          </Link>
        </div>
      </div>

      {isActive && !connected && (
        <Alert type="warning" className="mb-4">
          Live connection interrupted — reconnecting to chat, notes sync, and call signalling...
        </Alert>
      )}
      {connection.status === "ended" && isParticipant && (
        <Alert type="success" className="mb-6">
          This session is complete — you earned {myCoins} Skill Coins. Your chat transcript and shared study notes are saved below.
        </Alert>
      )}
      {connection.status === "pending" && isParticipant && (
        <Alert type="warning" className="mb-6">
          This session proposal is still waiting for agreement.{" "}
          <Link to="/live" className="underline">
            Review in Study Lobby
          </Link>
        </Alert>
      )}

      {isActive && isParticipant && can(user, "call:join") ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <VideoCall connection={connection} other={other} />
          </div>
          <aside className="flex h-[34rem] flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest lg:col-span-5 lg:h-full lg:min-h-[34rem]">
            <div className="grid grid-cols-2 border-b border-outline-variant bg-surface-container-low" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "chat"}
                onClick={() => switchTab("chat")}
                className={`flex items-center justify-center gap-2 py-3 text-label-lg transition-colors ${
                  tab === "chat" ? "border-b-2 border-primary bg-surface-container-lowest text-primary" : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <ChatIcon size={15} />
                <span>Live chat</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-secondary px-1.5 py-0.5 font-mono text-[10px] leading-none text-on-secondary tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "notes"}
                onClick={() => switchTab("notes")}
                className={`flex items-center justify-center gap-2 py-3 text-label-lg transition-colors ${
                  tab === "notes" ? "border-b-2 border-primary bg-surface-container-lowest text-primary" : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <NotebookIcon size={15} />
                <span>Shared notes</span>
              </button>
            </div>
            {/* Keep both panels mounted so WebSocket chat state persists while taking notes */}
            <div className={tab === "chat" ? "flex flex-1 flex-col overflow-hidden" : "hidden"}>
              <ChatPanel connection={connection} otherName={other.name} embedded onIncomingMessage={handleIncomingMessage} />
            </div>
            <div className={tab === "notes" ? "flex flex-1 flex-col overflow-hidden" : "hidden"}>
              <StudyNotebook connection={connection} />
            </div>
          </aside>
        </div>
      ) : (
        (connection.status === "active" || connection.status === "ended" || isAdmin) && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ChatPanel connection={connection} otherName={other?.name || ""} />
            </div>
            <div className="flex flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest lg:col-span-5">
              <StudyNotebook connection={connection} />
            </div>
          </div>
        )
      )}
    </Container>
  );
}
