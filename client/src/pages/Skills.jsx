import { useState } from "react";
import api, { errorMessage } from "../api/client";
import { CheckIcon, PlusIcon, XIcon } from "../components/Icons";
import { Alert, Container, EmptyState, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const SUGGESTIONS = {
  "Tech & Engineering": ["Python", "JavaScript", "React", "SQL", "Data Structures", "System Design", "Git & GitHub"],
  "Design & Research": ["Figma", "UI/UX Design", "Portfolio Critique", "Technical Writing", "Data Visualization"],
  "Academic & Career": ["Linear Algebra", "Statistics", "Mock Interviews", "Resume Review", "Public Speaking", "Spanish"],
};

// Teachers keep the skills they teach, learners keep their learning goals.
// The server picks the right list from the logged in user's role.
export default function Skills() {
  const { user, setUser } = useAuth();
  const [skill, setSkill] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isTeacher = user.role === "teacher";
  const skills = isTeacher ? user.teachSkills : user.learnSkills;
  const lowerSkills = new Set(skills.map((s) => s.toLowerCase()));

  async function addSkill(rawValue) {
    const value = rawValue.trim();
    if (!value) {
      setError("Please enter a skill.");
      return;
    }
    if (lowerSkills.has(value.toLowerCase())) {
      setError("You already added this skill.");
      return;
    }

    setBusy(true);
    try {
      const { data } = await api.post("/skills", { skill: value });
      setUser(data);
      if (rawValue === skill) setSkill("");
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Could not add the skill."));
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd(event) {
    event.preventDefault();
    await addSkill(skill);
  }

  async function handleRemove(index) {
    setBusy(true);
    try {
      const { data } = await api.delete(`/skills/${index}`);
      setUser(data);
    } catch (err) {
      setError(errorMessage(err, "Could not remove the skill."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Container className="max-w-3xl">
      <PageHeader
        eyebrow="Curriculum & goals"
        title={isTeacher ? "Teaching skills" : "Learning goals"}
        subtitle={
          isTeacher
            ? "Add the subjects and career skills you can coach 1-to-1. Learners see them immediately in Find a Tutor."
            : "Keep a focused list of skills you want to study. Tutors and Find a Tutor match against these goals."
        }
      >
        <span className="meta rounded-xs border border-outline-variant bg-surface-container-low px-3 py-1.5">
          {skills.length} / 30 listed
        </span>
      </PageHeader>

      <div className="space-y-6">
        <div className="card">
          <h2 className="text-headline-sm">{isTeacher ? "Skills I can teach" : "Skills I want to learn"}</h2>
          <form onSubmit={handleAdd} className="mt-4 flex gap-2">
            <label htmlFor="skill" className="sr-only">
              Skill
            </label>
            <input
              id="skill"
              className="input"
              maxLength={40}
              value={skill}
              onChange={(e) => {
                setSkill(e.target.value);
                setError("");
              }}
              placeholder={isTeacher ? "e.g. Python, Figma, System Design, Piano..." : "e.g. SQL, Technical Writing, Spanish..."}
            />
            <button className="btn btn-primary" disabled={busy}>
              <PlusIcon size={16} />
              <span>Add</span>
            </button>
          </form>
          <Alert className="mt-3">{error}</Alert>

          {skills.length === 0 ? (
            <div className="mt-6">
              <EmptyState title="No skills listed yet">
                Type a subject above or click any quick-pick topic below to get started.
              </EmptyState>
            </div>
          ) : (
            <ul className="mt-6 divide-y divide-outline-variant rounded-md border border-outline-variant">
              {skills.map((s, index) => (
                <li key={s} className="flex items-center justify-between px-4 py-3 transition-colors duration-120 hover:bg-surface-container-low">
                  <div className="flex items-center gap-3">
                    <span className={`chip ${isTeacher ? "chip-teach" : "chip-learn"}`}>{isTeacher ? "Teach" : "Learn"}</span>
                    <span className="font-medium text-on-surface">{s}</span>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm text-error"
                    disabled={busy}
                    onClick={() => handleRemove(index)}
                    aria-label={`Remove ${s}`}
                  >
                    <XIcon size={14} />
                    <span>Remove</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <section className="card bg-surface-container-low">
          <p className="eyebrow">Quick-pick suggestions</p>
          <h3 className="mt-1 text-title-lg">Popular study &amp; career topics</h3>
          <p className="mt-1 text-body-sm text-on-surface-variant">Click any topic to add it straight to your profile.</p>
          <div className="mt-5 space-y-4">
            {Object.entries(SUGGESTIONS).map(([group, topics]) => (
              <div key={group}>
                <p className="eyebrow mb-2">{group}</p>
                <div className="flex flex-wrap gap-2">
                  {topics.map((topic) => {
                    const added = lowerSkills.has(topic.toLowerCase());
                    return (
                      <button
                        key={topic}
                        type="button"
                        disabled={busy || added}
                        onClick={() => addSkill(topic)}
                        className={`pill-filter ${added ? "border-success/40 bg-success-container text-on-success-container opacity-80" : "cursor-pointer"}`}
                      >
                        {added ? <CheckIcon size={13} /> : <PlusIcon size={13} />}
                        <span>{topic}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Container>
  );
}
