import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import useChat from "../../hooks/useChat";
import { formatDay, formatTime, hasParticipant } from "../../utils/format";
import { can } from "../../utils/permissions";
import { ChatIcon, DownloadIcon, ShieldIcon } from "../Icons";
import { Alert, Avatar, InlineConfirmButton, Spinner } from "../ui";

const MAX_LENGTH = 2000;
const QUICK_PROMPTS = ["Ready to start!", "Can I share my screen?", "Let's summarize key takeaways"];

// Live chat for one session.
// canSend: participants of an active session. Admins get read-only + "Remove".
export default function ChatPanel({ connection, otherName, embedded = false, onIncomingMessage }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const { messages, loading, error, typingName, presence, send, setTyping, removeMessage } = useChat(connection.id);

  const draftKey = `skillswap_draft_${connection.id}`;
  const [text, setText] = useState(() => sessionStorage.getItem(draftKey) || "");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const listRef = useRef(null);
  const typingRef = useRef({ active: false, timer: null });
  const prevCountRef = useRef(null);

  const isParticipant = hasParticipant(connection, user);
  const canSend = can(user, "chat:send") && isParticipant && connection.status === "active";
  const canModerate = can(user, "chat:moderate");
  const otherId = connection.teacherId === user.id ? connection.learnerId : connection.teacherId;
  const otherHere = presence.userIds.includes(otherId);

  useEffect(() => {
    sessionStorage.setItem(draftKey, text);
  }, [draftKey, text]);

  // Notify parent when new messages arrive from the other user after initial load
  useEffect(() => {
    if (loading) return;
    if (prevCountRef.current === null) {
      prevCountRef.current = messages.length;
      return;
    }
    if (messages.length > prevCountRef.current) {
      const latest = messages[messages.length - 1];
      if (latest && latest.senderId !== user.id && latest.kind !== "system" && onIncomingMessage) {
        onIncomingMessage();
      }
    }
    prevCountRef.current = messages.length;
  }, [messages, loading, user.id, onIncomingMessage]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, typingName]);

  useEffect(() => () => clearTimeout(typingRef.current.timer), []);

  function stopTyping() {
    clearTimeout(typingRef.current.timer);
    if (typingRef.current.active) {
      typingRef.current.active = false;
      setTyping(false);
    }
  }

  function handleChange(event) {
    setText(event.target.value);
    setSendError("");
    if (!typingRef.current.active) {
      typingRef.current.active = true;
      setTyping(true);
    }
    clearTimeout(typingRef.current.timer);
    typingRef.current.timer = setTimeout(stopTyping, 2000);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending) return;
    if (message.length > MAX_LENGTH) {
      setSendError(`A message can be at most ${MAX_LENGTH} characters.`);
      return;
    }

    setSending(true);
    stopTyping();
    const result = await send(message);
    setSending(false);
    if (result.ok) {
      setText("");
    } else {
      setSendError(result.message);
    }
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSubmit(event);
    }
  }

  async function handleRemove(messageId) {
    try {
      await removeMessage(messageId);
      notify("Message removed.", "info");
    } catch (err) {
      notify(errorMessage(err, "Could not remove the message."), "error");
    }
  }

  function handleDownloadTranscript() {
    const lines = [
      `SkillSwap Session Transcript`,
      `Skill: ${connection.skill}`,
      `Tutor: ${connection.teacherName}`,
      `Learner: ${connection.learnerName}`,
      `----------------------------------------`,
      ...messages.map((m) => {
        const who = m.kind === "system" ? "SYSTEM" : m.sender?.name || "Member";
        const body = m.removed ? "[Message removed]" : m.text;
        return `[${formatTime(m.createdAt)}] ${who}: ${body}`;
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${connection.skill.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-transcript.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  let lastDay = "";

  const frameClass = embedded
    ? "flex flex-1 flex-col overflow-hidden"
    : "flex h-[32rem] flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest lg:h-full lg:min-h-[32rem]";

  return (
    <section className={frameClass} aria-label="Chat">
      <header className="flex items-center justify-between gap-2 border-b border-outline-variant px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-label-lg text-on-surface">
          <ChatIcon size={15} className="text-primary" />
          <span>Session chat</span>
        </h2>
        <div className="flex items-center gap-3">
          {connection.status === "active" && !canModerate && (
            <span className="flex items-center gap-1.5 text-body-sm font-medium text-on-surface-variant">
              <span className={`size-2 rounded-full ${otherHere ? "bg-success" : "bg-ink-300"}`} />
              {otherHere ? `${otherName} is here` : `${otherName} is away`}
            </span>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadTranscript}
              className="btn btn-ghost btn-sm"
              title="Export chat transcript (.txt)"
            >
              <DownloadIcon size={14} />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}
        </div>
      </header>

      {presence.adminWatching && !canModerate && (
        <p className="flex items-center gap-2 bg-warning-container px-4 py-1.5 text-body-sm font-medium text-on-warning-container">
          <ShieldIcon size={14} />
          <span>An admin is viewing this chat.</span>
        </p>
      )}

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-surface-container-low/50 px-4 py-4">
        {loading && <Spinner label="Loading chat..." />}
        <Alert>{error}</Alert>
        {!loading && messages.length === 0 && (
          <div className="py-8 text-center">
            <p className="text-body-sm text-on-surface-variant">No messages yet. Introduce your study goal or pick a prompt below.</p>
          </div>
        )}

        {messages.map((message) => {
          const day = formatDay(message.createdAt);
          const showDay = day !== lastDay;
          lastDay = day;
          const mine = message.senderId === user.id;

          return (
            <div key={message.id}>
              {showDay && <p className="my-2 text-center eyebrow">{day}</p>}

              {message.kind === "system" ? (
                <p className="mx-auto w-fit rounded-full border border-outline-variant bg-surface-container px-3 py-1 font-mono text-label-sm text-on-surface-variant">
                  {message.text} · {formatTime(message.createdAt)}
                </p>
              ) : (
                <div className={`group flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                  {!mine && <Avatar person={message.sender || { name: "?" }} size={28} />}
                  <div
                    className={`max-w-[82%] rounded-md px-3.5 py-2 text-body-sm ${
                      mine ? "rounded-br-xs bg-primary text-on-primary" : "rounded-bl-xs border border-outline-variant bg-surface-container-lowest text-on-surface"
                    }`}
                  >
                    {canModerate && !mine && <p className="mb-0.5 text-xs font-bold text-on-surface-variant">{message.sender?.name || "Deleted user"}</p>}
                    {message.removed ? (
                      <p className="italic opacity-70">Message removed by an admin</p>
                    ) : (
                      <p className="break-words whitespace-pre-wrap">{message.text}</p>
                    )}
                    <p className={`mt-0.5 text-right font-mono text-[10px] ${mine ? "text-on-primary/75" : "text-on-surface-variant"}`}>{formatTime(message.createdAt)}</p>
                  </div>
                  {canModerate && !message.removed && (
                    <div className="opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                      <InlineConfirmButton
                        label="Remove"
                        prompt="Delete?"
                        confirmLabel="Yes"
                        className="btn btn-ghost btn-sm text-error"
                        onConfirm={() => handleRemove(message.id)}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {typingName && <p className="animate-pulse text-body-sm font-medium text-on-surface-variant">{typingName} is typing...</p>}
      </div>

      {canSend ? (
        <form onSubmit={handleSubmit} className="border-t border-outline-variant p-3">
          {!text && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setText(prompt)}
                  className="chip cursor-pointer transition-colors duration-120 hover:border-primary hover:text-primary"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
          {sendError && <p className="mb-2 text-body-sm font-medium text-error">{sendError}</p>}
          <div className="flex items-end gap-2">
            <label htmlFor="chat-input" className="sr-only">
              Message
            </label>
            <textarea
              id="chat-input"
              rows={1}
              value={text}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${otherName}... (Enter to send)`}
              className="input max-h-32 min-h-[42px] resize-none"
            />
            <button className="btn btn-primary" disabled={!text.trim() || sending}>
              Send
            </button>
          </div>
          {text.length > MAX_LENGTH - 200 && (
            <p className={`mt-1 text-right font-mono text-label-sm ${text.length > MAX_LENGTH ? "text-error" : "text-on-surface-variant"}`}>
              {text.length}/{MAX_LENGTH}
            </p>
          )}
        </form>
      ) : (
        <p className="flex items-center justify-center gap-2 border-t border-outline-variant bg-surface-container-low px-4 py-3 text-center text-body-sm font-medium text-on-surface-variant">
          {canModerate ? (
            <>
              <ShieldIcon size={14} />
              <span>Admin view — read only. Hover a message to remove it.</span>
            </>
          ) : (
            "This session is closed — the chat is saved as a read-only transcript."
          )}
        </p>
      )}
    </section>
  );
}
