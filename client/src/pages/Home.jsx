import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRightIcon, BookOpenIcon, SearchIcon } from "../components/Icons";
import TutorCard from "../components/TutorCard";
import { Alert, Container, TutorCardSkeleton } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import useFetch from "../hooks/useFetch";
import { COINS } from "../utils/permissions";

const STEPS = [
  {
    num: "01",
    title: "Set your skills",
    text: "List subjects you want to study or topics you can coach 1-to-1.",
  },
  {
    num: "02",
    title: "Match & request",
    text: "Pick a peer by topic, review their intro, and send a session request.",
  },
  {
    num: "03",
    title: "Meet in a study room",
    text: "Collaborate over live video, screen share, chat, and personal study notes.",
  },
];

// "Tip of the Day" from a public API, with fetch + async/await and AbortController
function DailyTip() {
  const [tip, setTip] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadTip() {
      try {
        const response = await fetch("https://dummyjson.com/quotes/random", { signal: controller.signal });
        if (!response.ok) throw new Error("Bad response");
        const data = await response.json();
        setTip(data);
      } catch (err) {
        if (err.name !== "AbortError") setError(true);
      }
    }
    loadTip();
    return () => controller.abort();
  }, []);

  if (error || !tip) return null;

  return (
    <aside className="mx-auto max-w-2xl border-l-2 border-secondary py-1 pl-5">
      <p className="eyebrow mb-1.5 flex items-center gap-1.5 text-secondary">
        <BookOpenIcon size={13} />
        <span>From the reading room</span>
      </p>
      <blockquote>
        <p className="font-display text-body-lg font-medium text-on-surface">&ldquo;{tip.quote}&rdquo;</p>
        <footer className="meta mt-2">&mdash; {tip.author}</footer>
      </blockquote>
    </aside>
  );
}

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: tutors, loading, error } = useFetch("/tutors");
  const [topicQuery, setTopicQuery] = useState("");

  // Build real-time skill index from actual registered tutors
  const liveSkills = useMemo(() => {
    const counts = new Map();
    for (const tutor of tutors || []) {
      for (const skill of tutor.teachSkills || []) {
        counts.set(skill, (counts.get(skill) || 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [tutors]);

  const visibleTutors = useMemo(() => {
    const list = tutors || [];
    const q = topicQuery.trim().toLowerCase();
    if (!q) return list.slice(0, 6);
    return list
      .filter((t) => t.name.toLowerCase().includes(q) || (t.teachSkills || []).some((s) => s.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [tutors, topicQuery]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const q = topicQuery.trim();
    if (user?.role === "learner") {
      navigate(q ? `/find-tutor?q=${encodeURIComponent(q)}` : "/find-tutor");
    } else if (user?.role === "teacher") {
      navigate("/find-students");
    } else if (q) {
      document.getElementById("tutor-directory")?.scrollIntoView({ behavior: "smooth" });
    } else {
      navigate("/register");
    }
  }

  return (
    <>
      <section className="border-b border-outline-variant">
        <div className="mx-auto grid max-w-page items-start gap-10 px-4 py-section sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-page-margin lg:py-section-lg">
          <div className="animate-fade-in">
            <p className="eyebrow text-primary">Peer-to-peer study · 1-to-1 video &amp; chat · Free</p>
            <h1 className="mt-3 max-w-2xl text-display-lg-mobile md:text-display-lg">
              Learn what you need. <span className="text-primary">Teach</span> what you know.
            </h1>
            <p className="mt-4 max-w-xl text-body-lg text-on-surface-variant">
              Connect 1-to-1 with peers for coding help, design critiques, exam prep, and career practice — with live chat, screen sharing, and study notes.
            </p>

            <form onSubmit={handleSearchSubmit} className="mt-7 max-w-xl rounded-md border border-outline-variant bg-surface-container-lowest p-1.5 transition-colors duration-120 focus-within:border-primary">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label htmlFor="home-skill-search" className="sr-only">
                  Search by skill or tutor name
                </label>
                <div className="flex flex-1 items-center gap-2.5 px-2.5">
                  <SearchIcon size={17} className="text-on-surface-variant" />
                  <input
                    id="home-skill-search"
                    type="search"
                    value={topicQuery}
                    onChange={(e) => setTopicQuery(e.target.value)}
                    placeholder="Search a skill or tutor (e.g. Python, Figma, Math)..."
                    className="w-full bg-transparent py-2 text-body-md text-on-surface placeholder:text-ink-400 focus:outline-none"
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  <span>{user?.role === "learner" ? "Find tutors" : "Search"}</span>
                  <ArrowRightIcon size={15} />
                </button>
              </div>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {user ? (
                <Link to={user.role === "admin" ? "/admin" : "/dashboard"} className="btn btn-primary">
                  Open dashboard
                </Link>
              ) : (
                <Link to="/register" className="btn btn-primary">
                  Create free account
                </Link>
              )}
              <Link to={user?.role === "teacher" ? "/find-students" : "/find-tutor"} className="btn btn-secondary">
                {user?.role === "teacher" ? "Browse student goals" : "Browse all tutors"}
              </Link>
            </div>
          </div>

          {/* Live Skill Index built from real database tutors */}
          <aside className="rounded-md border border-outline-variant bg-surface-container-low p-6">
            <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
              <span className="eyebrow text-on-surface">Available subjects</span>
              <span className="meta">{tutors ? `${tutors.length} tutors` : "Loading..."}</span>
            </div>

            {loading ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <span key={i} className="skeleton h-7 w-20" />
                ))}
              </div>
            ) : liveSkills.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {liveSkills.map(([skill, count]) => {
                  const active = topicQuery.trim().toLowerCase() === skill.toLowerCase();
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => setTopicQuery(active ? "" : skill)}
                      aria-pressed={active}
                      className={`pill-filter cursor-pointer ${active ? "pill-filter-active" : ""}`}
                    >
                      <span>{skill}</span>
                      <span className="meta">({count})</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 text-body-sm text-on-surface-variant">No tutor subjects listed yet. Register as a teacher to add the first skill.</p>
            )}

            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-outline-variant pt-4">
              <div>
                <dt className="eyebrow">Teaching reward</dt>
                <dd className="mt-0.5 font-mono text-title-md font-medium text-primary tabular-nums">+{COINS.teaching} coins / session</dd>
              </div>
              <div>
                <dt className="eyebrow">Learning reward</dt>
                <dd className="mt-0.5 font-mono text-title-md font-medium text-secondary tabular-nums">+{COINS.attending} coins / session</dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      {/* Compact 3-step horizontal progression */}
      <section className="border-b border-outline-variant bg-surface-container-low">
        <div className="mx-auto max-w-page px-4 py-10 sm:px-6 lg:px-page-margin">
          <ol className="grid gap-8 md:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.num} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-label-md text-on-primary tabular-nums">
                  {step.num}
                </span>
                <div>
                  <h2 className="font-sans text-title-md text-on-surface">{step.title}</h2>
                  <p className="mt-1 text-body-sm text-on-surface-variant">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Container className="space-y-section">
        <section id="tutor-directory">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Tutor directory</p>
              <h2 className="section-title mt-1">
                {topicQuery.trim() ? `Tutors matching "${topicQuery.trim()}"` : "Featured tutors"}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              {topicQuery && (
                <button type="button" onClick={() => setTopicQuery("")} className="btn btn-ghost btn-sm">
                  Clear filter
                </button>
              )}
              <Link to={user?.role === "teacher" ? "/find-students" : "/find-tutor"} className="link text-label-lg">
                View full directory &rarr;
              </Link>
            </div>
          </div>

          <div className="mt-8">
            {loading && (
              <div className="grid gap-6 md:grid-cols-3">
                <TutorCardSkeleton />
                <TutorCardSkeleton />
                <TutorCardSkeleton />
              </div>
            )}
            <Alert>{error}</Alert>
            {!loading && !error && visibleTutors.length === 0 && (
              <div className="rounded-md border border-dashed border-outline-variant bg-surface-container-low p-8 text-center">
                <p className="text-on-surface-variant">
                  {tutors?.length ? (
                    <>No tutors matched &ldquo;{topicQuery.trim()}&rdquo;. Try clearing the filter.</>
                  ) : (
                    <>
                      No tutors yet.{" "}
                      <Link to="/register" className="link">
                        Sign up
                      </Link>{" "}
                      and be the first to offer a skill.
                    </>
                  )}
                </p>
              </div>
            )}
            <div className="grid gap-6 md:grid-cols-3">
              {visibleTutors.map((tutor) => (
                <TutorCard
                  key={tutor.id}
                  tutor={tutor}
                  selectedSkill={topicQuery}
                  onSelectSkill={(skill) => setTopicQuery((prev) => (prev.toLowerCase() === skill.toLowerCase() ? "" : skill))}
                />
              ))}
            </div>
          </div>
        </section>

        <DailyTip />
      </Container>
    </>
  );
}
