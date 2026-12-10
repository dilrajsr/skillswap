import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import ArrangeSessionForm from "../components/ArrangeSessionForm";
import { ArrowRightIcon, CalendarIcon, CheckIcon, CoinsIcon, GraduationCapIcon, SearchIcon } from "../components/Icons";
import { Alert, Avatar, Badge, Container, EmptyState, ListRowSkeleton, PageHeader, SkillTags } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { useToast } from "../context/ToastContext";
import useFetch from "../hooks/useFetch";
import { matchesSearch } from "../utils/format";

function StudentCard({ learner, user, existingSession, onSelectSkill, selectedSkill }) {
  const { notify } = useToast();
  const navigate = useNavigate();
  const isTeacher = user.role === "teacher";
  const mySkills = useMemo(() => (user.teachSkills || []).map((s) => s.toLowerCase()), [user.teachSkills]);
  const overlap = learner.learnSkills.filter((s) => mySkills.includes(s.toLowerCase()));

  // Skills a teacher can invite this student for: overlap first, then teacher's skills + student's goals
  const candidateSkills = useMemo(() => {
    const merged = [...overlap, ...(user.teachSkills || []), ...(learner.learnSkills || [])];
    const seen = new Set();
    return merged.filter((s) => {
      const k = s.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [overlap, user.teachSkills, learner.learnSkills]);

  const [open, setOpen] = useState(false);
  const [skill, setSkill] = useState(() => overlap[0] || candidateSkills[0] || "");
  const [sending, setSending] = useState(false);

  async function handleInvite(payload) {
    if (!payload.skill) {
      notify("Please choose a skill first.", "error");
      return;
    }
    setSending(true);
    try {
      await api.post("/connections", {
        learnerId: learner.id,
        ...payload,
      });
      notify(`Session invitation sent to ${learner.name}.`, "success");
      navigate("/live");
    } catch (err) {
      notify(errorMessage(err, "Could not send invitation."), "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <article className={`card flex flex-col gap-4 ${overlap.length > 0 ? "border-primary/40" : ""}`}>
      <div className="flex items-center gap-3">
        <Avatar person={learner} size={52} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-title-lg">{learner.name}</h3>
          <Badge tone="success" className="mt-1">
            <CoinsIcon size={12} />
            {learner.coins} coins attending
          </Badge>
        </div>
      </div>

      <div>
        <p className="mb-2 eyebrow">Wants to learn</p>
        <SkillTags
          variant="learn"
          skills={learner.learnSkills}
          empty="No learning goals yet"
          highlightSkills={mySkills}
          selectedSkill={selectedSkill}
          onSelect={(clicked) => {
            if (isTeacher) {
              setSkill(clicked);
              setOpen(true);
            }
            if (onSelectSkill) onSelectSkill(clicked);
          }}
        />
      </div>

      {overlap.length > 0 && (
        <p className="rounded-xs border border-primary/20 bg-primary-container/50 px-3 py-2 text-body-sm font-medium text-on-primary-container">
          You teach: <strong>{overlap.join(", ")}</strong>
        </p>
      )}
      {learner.bio && <p className="text-body-sm text-on-surface-variant">{learner.bio}</p>}

      {isTeacher && (
        <div className="mt-auto border-t border-outline-variant pt-4">
          {existingSession ? (
            <Link to={existingSession.status === "active" ? `/sessions/${existingSession.id}` : "/live"} className="btn btn-secondary w-full">
              <span>
                {existingSession.status === "active"
                  ? `Active room (${existingSession.skill})`
                  : `Pending (${existingSession.skill})`}
              </span>
              <ArrowRightIcon size={14} />
            </Link>
          ) : open ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="eyebrow text-primary">Invite to study session</span>
                <button type="button" onClick={() => setOpen(false)} className="meta hover:text-on-surface">
                  Close
                </button>
              </div>
              <ArrangeSessionForm
                skills={candidateSkills}
                skill={skill}
                onSkillChange={setSkill}
                onSubmit={handleInvite}
                busy={sending}
                submitLabel="Send invite"
              />
            </div>
          ) : (
            <button type="button" onClick={() => setOpen(true)} className="btn btn-primary w-full">
              <CalendarIcon size={15} />
              <span>Arrange session</span>
            </button>
          )}
        </div>
      )}
    </article>
  );
}

// Teachers (and admins) can browse learners and invite them to arrange a session
export default function FindStudents() {
  const { user } = useAuth();
  const { sessionsVersion } = useSocket();
  const { data: learners, loading, error } = useFetch("/learners");
  const isTeacher = user.role === "teacher";
  const { data: myConnections } = useFetch(isTeacher ? "/connections" : null, sessionsVersion);

  const [query, setQuery] = useState("");
  const [onlyMatches, setOnlyMatches] = useState(false);

  const mySkills = useMemo(() => (user.teachSkills || []).map((s) => s.toLowerCase()), [user.teachSkills]);

  const activeByLearner = useMemo(() => {
    const map = new Map();
    for (const c of myConnections || []) {
      if (c.status === "active" || c.status === "pending") map.set(c.learnerId, c);
    }
    return map;
  }, [myConnections]);

  const shown = useMemo(() => {
    return (learners || []).filter((learner) => {
      if (!matchesSearch(learner, learner.learnSkills, query)) return false;
      if (onlyMatches && !learner.learnSkills.some((s) => mySkills.includes(s.toLowerCase()))) return false;
      return true;
    });
  }, [learners, query, onlyMatches, mySkills]);

  const matchCount = useMemo(
    () => (learners || []).filter((l) => l.learnSkills.some((s) => mySkills.includes(s.toLowerCase()))).length,
    [learners, mySkills]
  );

  return (
    <Container>
      <PageHeader
        eyebrow="Learner goals"
        title={user.role === "admin" ? "Learners" : "Find students"}
        subtitle={
          user.role === "admin"
            ? "All learners on SkillSwap and their learning goals."
            : "Browse learners' goals and invite anyone to arrange a 1-to-1 video or audio study session."
        }
      >
        {isTeacher && (
          <Link to="/skills" className="btn btn-secondary">
            Update my teaching skills
          </Link>
        )}
      </PageHeader>

      <div className="mb-8 flex flex-wrap items-center gap-3 rounded-md border border-outline-variant bg-surface-container-low p-4">
        <label htmlFor="search" className="sr-only">
          Search learners
        </label>
        <div className="relative min-w-64 flex-1">
          <SearchIcon size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-surface-variant" />
          <input
            id="search"
            type="search"
            className="input pl-10"
            placeholder="Search by student name or desired skill..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {isTeacher && (
          <button
            type="button"
            onClick={() => setOnlyMatches((v) => !v)}
            aria-pressed={onlyMatches}
            className={`pill-filter ${onlyMatches ? "pill-filter-active" : ""}`}
          >
            <CheckIcon size={14} />
            <span>Matches my skills ({matchCount})</span>
          </button>
        )}

        {query && (
          <button type="button" onClick={() => setQuery("")} className="meta underline-offset-2 hover:text-on-surface hover:underline">
            Clear
          </button>
        )}
      </div>

      {loading && <ListRowSkeleton count={4} />}
      <Alert>{error}</Alert>
      {!loading && !error && shown.length === 0 && (
        <EmptyState
          icon={<GraduationCapIcon size={24} />}
          title="No students match that filter"
          action={
            (query || onlyMatches) && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setOnlyMatches(false);
                }}
                className="btn btn-secondary"
              >
                Show all students
              </button>
            )
          }
        />
      )}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((learner) => (
          <StudentCard
            key={learner.id}
            learner={learner}
            user={user}
            existingSession={activeByLearner.get(learner.id) || null}
            selectedSkill={query}
            onSelectSkill={(skill) => setQuery((q) => (q.toLowerCase() === skill.toLowerCase() ? "" : skill))}
          />
        ))}
      </div>
    </Container>
  );
}
