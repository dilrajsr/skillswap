import { useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { CoinsIcon, MicIcon, SearchIcon, VideoIcon } from "../components/Icons";
import { Alert, Avatar, Badge, Container, EmptyState, ListRowSkeleton, PageHeader, StatusBadge, Table } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import useFetch from "../hooks/useFetch";
import { formatScheduledLabel, otherPerson } from "../utils/format";
import { COINS } from "../utils/permissions";

const FILTERS = ["all", "active", "pending", "ended", "rejected", "cancelled"];

export default function Sessions() {
  const { user } = useAuth();
  const { sessionsVersion } = useSocket();
  const isAdmin = user.role === "admin";
  const { data, loading, error } = useFetch(isAdmin ? null : "/connections", sessionsVersion);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  if (isAdmin) return <Navigate to="/admin/sessions" replace />;

  const isTeacher = user.role === "teacher";
  const all = data || [];

  const counts = useMemo(() => {
    const map = { all: all.length };
    for (const c of all) map[c.status] = (map[c.status] || 0) + 1;
    return map;
  }, [all]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((c) => {
      if (filter !== "all" && c.status !== filter) return false;
      if (!q) return true;
      const other = otherPerson(c, user);
      return c.skill.toLowerCase().includes(q) || other.name.toLowerCase().includes(q);
    });
  }, [all, filter, query, user]);

  function actionFor(connection) {
    if (connection.status === "active")
      return (
        <Link to={`/sessions/${connection.id}`} className="btn btn-primary btn-sm">
          Join room &rarr;
        </Link>
      );
    if (connection.status === "pending")
      return (
        <Link to="/live" className="btn btn-secondary btn-sm">
          Arrange / agree &rarr;
        </Link>
      );
    if (connection.status === "ended")
      return (
        <Link to={`/sessions/${connection.id}`} className="btn btn-secondary btn-sm">
          Transcript &amp; notes
        </Link>
      );
    return <span className="text-ink-300">-</span>;
  }

  return (
    <Container>
      <PageHeader eyebrow="History & transcripts" title="My sessions" subtitle="Review scheduled sessions, transcripts, and shared study notes." />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-outline-variant bg-surface-container-low p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`pill-filter capitalize ${filter === f ? "pill-filter-active" : ""}`}
              aria-pressed={filter === f}
            >
              <span>{f === "ended" ? "completed" : f}</span>
              <span className="meta">({counts[f] || 0})</span>
            </button>
          ))}
        </div>

        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <SearchIcon size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by skill or partner..."
            className="input pl-9"
            aria-label="Filter sessions by skill or partner"
          />
        </div>
      </div>

      {loading && !data && <ListRowSkeleton count={4} />}
      <Alert>{error}</Alert>
      {data && shown.length === 0 && (
        <EmptyState
          title={all.length ? "No sessions match your filters" : "You have no sessions yet"}
          action={
            all.length ? (
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                }}
                className="btn btn-secondary"
              >
                Clear filters
              </button>
            ) : (
              <Link to={isTeacher ? "/find-students" : "/find-tutor"} className="btn btn-primary">
                {isTeacher ? "Browse students" : "Find a tutor"}
              </Link>
            )
          }
        />
      )}

      {shown.length > 0 && (
        <Table head={[isTeacher ? "Learner" : "Tutor", "Skill", "Format", "Status", "Coins", "Date & time", ""]}>
          {shown.map((connection) => {
            const other = otherPerson(connection, user);
            return (
              <tr key={connection.id} className="transition-colors duration-120 hover:bg-surface-container-low">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar person={other} size={32} />
                    <span className="font-semibold text-on-surface">{other.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 font-semibold">{connection.skill}</td>
                <td className="px-4 py-3">
                  <Badge tone="neutral">
                    {connection.callMode === "audio" ? <MicIcon size={12} /> : <VideoIcon size={12} />}
                    <span>{connection.callMode === "audio" ? "Audio" : "Video"} · {connection.durationMinutes || 45}m</span>
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={connection.status} />
                </td>
                <td className="px-4 py-3">
                  {connection.status === "ended" ? (
                    <Badge tone="success">
                      <CoinsIcon size={12} />+{isTeacher ? COINS.teaching : COINS.attending}
                    </Badge>
                  ) : (
                    <span className="text-ink-300">-</span>
                  )}
                </td>
                <td className="meta px-4 py-3 whitespace-nowrap">
                  {formatScheduledLabel(connection.scheduledFor || connection.startedAt || connection.requestedAt)}
                </td>
                <td className="px-4 py-3 text-right">{actionFor(connection)}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </Container>
  );
}
