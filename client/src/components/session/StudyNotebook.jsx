import { useEffect, useRef, useState } from "react";
import api, { errorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { hasParticipant } from "../../utils/format";
import { ClockIcon, DownloadIcon, NotebookIcon, PauseIcon, PlayIcon, PlusIcon, RotateCcwIcon } from "../Icons";
import { CopyButton } from "../ui";

const TEMPLATES = [
  { label: "Takeaway", text: "\n• Key takeaway: " },
  { label: "Action item", text: "\n[ ] Next step: " },
  { label: "Question", text: "\n? Follow-up: " },
];

// Shared study notebook saved in MongoDB on the Connection and synced live via Socket.io.
export default function StudyNotebook({ connection }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const isParticipant = hasParticipant(connection, user);

  const [notes, setNotes] = useState(() => connection.sharedNotes || "");
  const [syncLabel, setSyncLabel] = useState("Synced");
  const [syncError, setSyncError] = useState("");
  const saveTimerRef = useRef(null);
  const lastRemoteRef = useRef(connection.sharedNotes || "");

  const [duration, setDuration] = useState((connection.durationMinutes || 45) * 60);
  const [left, setLeft] = useState((connection.durationMinutes || 45) * 60);
  const [running, setRunning] = useState(false);

  // Sync initial notes if connection reloads from API
  useEffect(() => {
    const incoming = connection.sharedNotes || "";
    if (incoming !== lastRemoteRef.current) {
      lastRemoteRef.current = incoming;
      setNotes(incoming);
    }
  }, [connection.sharedNotes]);

  // Listen for live notes edits from the study partner
  useEffect(() => {
    if (!socket) return;
    const onNotesUpdated = (payload) => {
      if (payload.connectionId !== connection.id) return;
      if (payload.updatedBy === user.id) return;
      lastRemoteRef.current = payload.notes;
      setNotes(payload.notes);
      setSyncLabel(`Updated by ${payload.updatedByName}`);
    };
    socket.on("notes:updated", onNotesUpdated);
    return () => socket.off("notes:updated", onNotesUpdated);
  }, [socket, connection.id, user.id]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => () => clearTimeout(saveTimerRef.current), []);

  function scheduleSave(nextText) {
    if (!isParticipant) return;
    setSyncLabel("Saving...");
    setSyncError("");
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        await api.put(`/connections/${connection.id}/notes`, { notes: nextText });
        lastRemoteRef.current = nextText;
        setSyncLabel("Synced with partner");
      } catch (err) {
        setSyncLabel("Save failed");
        setSyncError(errorMessage(err, "Could not save shared notes."));
      }
    }, 450);
  }

  function handleChange(e) {
    const next = e.target.value;
    setNotes(next);
    scheduleSave(next);
  }

  function insertSnippet(snippet) {
    const next = `${notes.trimEnd()}${snippet}`.trimStart();
    setNotes(next);
    scheduleSave(next);
  }

  function handleDownload() {
    const content = [
      `SkillSwap Shared Study Notes`,
      `Skill: ${connection.skill}`,
      `Tutor: ${connection.teacherName}`,
      `Learner: ${connection.learnerName}`,
      `Format: ${connection.callMode === "audio" ? "Audio call" : "Video call"} · ${connection.durationMinutes || 45} min`,
      `Date: ${new Date(connection.scheduledFor || connection.startedAt || connection.requestedAt).toLocaleString()}`,
      `----------------------------------------`,
      notes,
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${connection.skill.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-notes.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const wordCount = notes.trim() ? notes.trim().split(/\s+/).length : 0;
  const mins = String(Math.floor(left / 60)).padStart(2, "0");
  const secs = String(left % 60).padStart(2, "0");

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant bg-surface-container-low px-4 py-2.5">
        <div className="flex items-center gap-2">
          <NotebookIcon size={15} className="text-primary" />
          <span className="text-label-lg text-on-surface">Shared study notes</span>
        </div>
        <span className="meta text-on-surface-variant">{syncLabel} · {wordCount} words</span>
      </div>

      {isParticipant && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => insertSnippet(tpl.text)}
                className="chip cursor-pointer transition-colors duration-120 hover:border-primary hover:text-primary"
              >
                <PlusIcon size={11} />
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>

          {connection.status === "active" && (
            <div className="inline-flex items-center gap-1 rounded-xs border border-outline-variant bg-surface-container-low px-2 py-0.5">
              <ClockIcon size={12} className="text-primary" />
              <span className="font-mono text-label-sm text-on-surface tabular-nums">
                {mins}:{secs}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (left === 0) setLeft(duration);
                  setRunning((r) => !r);
                }}
                className="rounded-xs p-0.5 text-on-surface-variant hover:text-on-surface"
                aria-label={running ? "Pause study timer" : "Start study timer"}
                title={running ? "Pause timer" : "Start pacing timer"}
              >
                {running ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = duration === 45 * 60 ? 25 * 60 : 45 * 60;
                  setRunning(false);
                  setDuration(next);
                  setLeft(next);
                }}
                className="font-mono text-label-sm text-on-surface-variant hover:text-on-surface"
                title="Switch 45m / 25m block"
              >
                {duration / 60}m
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setLeft(duration);
                }}
                className="rounded-xs p-0.5 text-on-surface-variant hover:text-on-surface"
                aria-label="Reset study timer"
              >
                <RotateCcwIcon size={11} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 p-3">
        <label htmlFor={`notes-${connection.id}`} className="sr-only">
          Shared session study notes
        </label>
        <textarea
          id={`notes-${connection.id}`}
          value={notes}
          readOnly={!isParticipant}
          onChange={handleChange}
          placeholder={
            isParticipant
              ? `Shared notes for ${connection.skill} — both you and your partner see edits live and can review them later...`
              : "No shared study notes recorded for this session."
          }
          className="ruled-notebook h-72 w-full resize-none rounded-sm border border-outline-variant bg-surface-container-low px-3.5 py-2 font-sans text-body-sm text-on-surface focus:border-primary focus:outline-none lg:h-full lg:min-h-[20rem]"
        />
        {syncError && <p className="mt-1 text-body-sm font-medium text-error">{syncError}</p>}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-outline-variant px-4 py-2.5">
        <CopyButton text={notes} label="Copy notes" copiedLabel="Copied" />
        <button type="button" onClick={handleDownload} className="btn btn-secondary btn-sm">
          <DownloadIcon size={14} />
          <span>Export .txt</span>
        </button>
      </div>
    </div>
  );
}
