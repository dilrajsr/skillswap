import { useId, useState } from "react";
import { toLocalInputValue } from "../utils/format";
import { ArrowRightIcon, CalendarIcon, MicIcon, VideoIcon } from "./Icons";

export default function ArrangeSessionForm({
  skills = [],
  skill,
  onSkillChange,
  onSubmit,
  busy = false,
  submitLabel = "Send request",
  compact = false,
}) {
  const uid = useId();
  const skillId = `${uid}-skill`;
  const agendaId = `${uid}-agenda`;
  const [timingMode, setTimingMode] = useState("now"); // "now" | "scheduled"
  const [scheduledFor, setScheduledFor] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    return toLocalInputValue(d);
  });
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [callMode, setCallMode] = useState("video");
  const [agenda, setAgenda] = useState("");
  const [showOptions, setShowOptions] = useState(!compact);

  function setPreset(hoursFromNow, tomorrow10 = false) {
    setTimingMode("scheduled");
    const d = new Date();
    if (tomorrow10) {
      d.setDate(d.getDate() + 1);
      d.setHours(10, 0, 0, 0);
    } else {
      d.setTime(d.getTime() + hoursFromNow * 60 * 60 * 1000);
      d.setMinutes(0, 0, 0);
    }
    setScheduledFor(toLocalInputValue(d));
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    onSubmit({
      skill,
      scheduledFor: timingMode === "scheduled" && scheduledFor ? new Date(scheduledFor).toISOString() : null,
      durationMinutes,
      callMode,
      agenda: agenda.trim(),
    });
  }

  const hasSkills = skills.length > 0;

  return (
    <form onSubmit={handleFormSubmit} className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={skillId}>
          Choose skill
        </label>
        <select
          id={skillId}
          className="input flex-1"
          value={skill}
          onChange={(e) => onSkillChange(e.target.value)}
          disabled={!hasSkills || busy}
        >
          <option value="">{hasSkills ? "Choose a skill..." : "No skills listed yet"}</option>
          {skills.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {compact && (
          <button
            type="button"
            onClick={() => setShowOptions((o) => !o)}
            className={`btn btn-secondary ${showOptions ? "border-primary text-primary" : ""}`}
            aria-expanded={showOptions}
            title="Pick date, time & call format"
          >
            <CalendarIcon size={15} />
            <span>{showOptions ? "Less" : "Date & mode"}</span>
          </button>
        )}
      </div>

      {showOptions && (
        <div className="space-y-3 rounded-sm border border-outline-variant bg-surface-container-low p-3.5 animate-fade-in">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="eyebrow">When to meet</span>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setTimingMode("now")}
                  className={`chip cursor-pointer ${timingMode === "now" ? "chip-teach border-primary" : ""}`}
                >
                  Now
                </button>
                <button
                  type="button"
                  onClick={() => setPreset(2)}
                  className="chip cursor-pointer hover:border-outline"
                >
                  +2 hrs
                </button>
                <button
                  type="button"
                  onClick={() => setPreset(0, true)}
                  className="chip cursor-pointer hover:border-outline"
                >
                  Tomorrow 10:00
                </button>
              </div>
            </div>
            {timingMode === "scheduled" && (
              <input
                type="datetime-local"
                value={scheduledFor}
                min={toLocalInputValue(new Date())}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="input mt-1.5"
                aria-label="Session date and time"
              />
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className="eyebrow mb-1.5 block">Call format</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCallMode("video")}
                  aria-pressed={callMode === "video"}
                  className={`pill-filter justify-center ${callMode === "video" ? "pill-filter-active" : ""}`}
                >
                  <VideoIcon size={14} />
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCallMode("audio")}
                  aria-pressed={callMode === "audio"}
                  className={`pill-filter justify-center ${callMode === "audio" ? "pill-filter-active" : ""}`}
                >
                  <MicIcon size={14} />
                  <span>Audio</span>
                </button>
              </div>
            </div>

            <div>
              <span className="eyebrow mb-1.5 block">Duration</span>
              <div className="grid grid-cols-3 gap-1.5">
                {[30, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDurationMinutes(m)}
                    aria-pressed={durationMinutes === m}
                    className={`pill-filter justify-center font-mono ${durationMinutes === m ? "pill-filter-active" : ""}`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor={agendaId} className="eyebrow mb-1 block">
              Study goal / topic note (optional)
            </label>
            <input
              id={agendaId}
              type="text"
              maxLength={300}
              value={agenda}
              onChange={(e) => setAgenda(e.target.value)}
              placeholder="e.g. Review React hooks & build a small form"
              className="input"
            />
          </div>
        </div>
      )}

      <button type="submit" className="btn btn-primary w-full" disabled={!hasSkills || busy}>
        <span>{busy ? "Sending..." : submitLabel}</span>
        {!busy && <ArrowRightIcon size={15} />}
      </button>
    </form>
  );
}
