import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRightIcon, SearchIcon, VideoIcon, XIcon } from "../components/Icons";
import TutorCard from "../components/TutorCard";
import { Alert, Container, EmptyState, PageHeader, TutorCardSkeleton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import useFetch from "../hooks/useFetch";
import { matchesSearch } from "../utils/format";

const SORTS = [
  { value: "coins", label: "Most experienced" },
  { value: "skills", label: "Most skills" },
  { value: "name", label: "Name (A–Z)" },
];

export default function FindTutor() {
  const { user } = useAuth();
  const { sessionsVersion } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: tutors, loading, error } = useFetch("/tutors");

  // the learner's own sessions, so each card shows "pending" / "in study room" instead of a request form
  const { data: myConnections } = useFetch("/connections", sessionsVersion);
  const activeSession = useMemo(
    () => (myConnections || []).find((c) => c.status === "active") || null,
    [myConnections]
  );
  const pendingByTutor = useMemo(() => {
    const map = new Map();
    for (const c of myConnections || []) {
      if (c.status === "pending") map.set(c.teacherId, c);
    }
    return map;
  }, [myConnections]);

  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [sortBy, setSortBy] = useState("coins");
  const [onlyVideo, setOnlyVideo] = useState(false);
  const [onlyMatches, setOnlyMatches] = useState(false);

  const myGoals = useMemo(() => (user?.learnSkills || []).map((s) => s.toLowerCase()), [user?.learnSkills]);

  const topSkills = useMemo(() => {
    const counts = new Map();
    for (const tutor of tutors || []) {
      for (const skill of tutor.teachSkills || []) {
        counts.set(skill, (counts.get(skill) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill]) => skill);
  }, [tutors]);

  const shown = useMemo(() => {
    const list = (tutors || []).filter((tutor) => {
      if (!matchesSearch(tutor, tutor.teachSkills, query)) return false;
      if (onlyVideo && !tutor.videoUrl) return false;
      if (onlyMatches && !tutor.teachSkills.some((s) => myGoals.includes(s.toLowerCase()))) return false;
      return true;
    });

    return list.toSorted((a, b) => {
      if (sortBy === "skills") return (b.teachSkills?.length || 0) - (a.teachSkills?.length || 0);
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return b.coins - a.coins;
    });
  }, [tutors, query, onlyVideo, onlyMatches, myGoals, sortBy]);

  function updateQuery(next) {
    setQuery(next);
    if (next.trim()) setSearchParams({ q: next }, { replace: true });
    else setSearchParams({}, { replace: true });
  }

  function clearAllFilters() {
    updateQuery("");
    setOnlyVideo(false);
    setOnlyMatches(false);
  }

  const hasFilters = Boolean(query.trim() || onlyVideo || onlyMatches);

  return (
    <Container>
      <PageHeader
        eyebrow="Peer directory"
        title="Find a tutor"
        subtitle="Click any skill chip on a tutor card to pre-select it and request a 1-to-1 session."
      >
        {!loading && tutors && (
          <span className="meta rounded-xs border border-outline-variant bg-surface-container-low px-3 py-1.5">
            {shown.length} of {tutors.length} tutors
          </span>
        )}
      </PageHeader>

      {activeSession && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-brand-200 bg-primary-container/60 px-4 py-3 text-on-primary-container">
          <p className="text-body-sm font-medium">
            You are currently in a live <strong>{activeSession.skill}</strong> session with <strong>{activeSession.teacherName}</strong>.
          </p>
          <Link to={`/sessions/${activeSession.id}`} className="btn btn-primary btn-sm">
            <span>Return to room</span>
            <ArrowRightIcon size={14} />
          </Link>
        </div>
      )}
      {!activeSession && pendingByTutor.size > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-brand-200 bg-primary-container/60 px-4 py-3 text-on-primary-container">
          <p className="text-body-sm font-medium">
            You have {pendingByTutor.size} pending session proposal(s).
          </p>
          <Link to="/live" className="btn btn-primary btn-sm">
            <span>Open Lobby</span>
            <ArrowRightIcon size={14} />
          </Link>
        </div>
      )}

      <div className="mb-6 flex flex-col gap-3 rounded-md border border-outline-variant bg-surface-container-low p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="search" className="sr-only">
            Search tutors
          </label>
          <div className="relative min-w-64 flex-1">
            <SearchIcon size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-surface-variant" />
            <input
              id="search"
              type="search"
              className="input pl-10"
              placeholder="Search by tutor name or skill (e.g. Python, Figma, Linear Algebra)..."
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
            />
          </div>

          <label htmlFor="tutor-sort" className="sr-only">
            Sort tutors by
          </label>
          <select id="tutor-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input w-auto">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                Sort: {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {myGoals.length > 0 && (
            <button
              type="button"
              onClick={() => setOnlyMatches((v) => !v)}
              aria-pressed={onlyMatches}
              className={`pill-filter ${onlyMatches ? "pill-filter-active" : ""}`}
            >
              Matches my goals
            </button>
          )}
          <button
            type="button"
            onClick={() => setOnlyVideo((v) => !v)}
            aria-pressed={onlyVideo}
            className={`pill-filter ${onlyVideo ? "pill-filter-active" : ""}`}
          >
            <VideoIcon size={14} />
            <span>Has intro video</span>
          </button>

          {topSkills.length > 0 && <span className="mx-1 h-4 w-px bg-outline-variant" aria-hidden="true" />}

          {topSkills.map((skill) => {
            const active = query.trim().toLowerCase() === skill.toLowerCase();
            return (
              <button
                key={skill}
                type="button"
                onClick={() => updateQuery(active ? "" : skill)}
                aria-pressed={active}
                className={`chip cursor-pointer transition-colors duration-120 ${
                  active ? "chip-teach border-primary" : "hover:border-outline hover:bg-surface-container"
                }`}
              >
                {skill}
              </button>
            );
          })}

          {hasFilters && (
            <button type="button" onClick={clearAllFilters} className="btn btn-ghost btn-sm ml-auto">
              <XIcon size={13} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {loading && (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <TutorCardSkeleton />
          <TutorCardSkeleton />
          <TutorCardSkeleton />
        </div>
      )}
      <Alert>{error}</Alert>
      {!loading && !error && shown.length === 0 && (
        <EmptyState
          icon={<SearchIcon size={24} />}
          title={tutors?.length ? "No tutors match those filters" : "No tutors yet"}
          action={
            tutors?.length ? (
              <button type="button" onClick={clearAllFilters} className="btn btn-secondary">
                Clear filters
              </button>
            ) : null
          }
        >
          {tutors?.length ? "Try clearing one of your filters or searching for a broader topic." : "No teachers have registered yet. Check back soon!"}
        </EmptyState>
      )}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((tutor) => (
          <TutorCard
            key={tutor.id}
            tutor={tutor}
            showVideo
            showConnect
            selectedSkill={query}
            busySession={activeSession || pendingByTutor.get(tutor.id) || null}
          />
        ))}
      </div>
    </Container>
  );
}
