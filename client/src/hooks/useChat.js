import { useCallback, useEffect, useRef, useState } from "react";
import api, { errorMessage } from "../api/client";
import { useSocket } from "../context/SocketContext";

// Live chat of one session: loads the history, joins the socket room,
// and keeps messages / typing / who-is-here up to date.
export default function useChat(connectionId) {
  const { socket } = useSocket();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [typingName, setTypingName] = useState("");
  const [presence, setPresence] = useState({ userIds: [], adminWatching: false });
  const typingTimer = useRef(null);

  // chat history (REST)
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    api
      .get(`/connections/${connectionId}/messages`)
      .then((res) => !ignore && setMessages(res.data))
      .catch((err) => !ignore && setError(errorMessage(err, "Could not load the chat.")))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [connectionId]);

  // live updates (socket)
  useEffect(() => {
    if (!socket) return;

    const join = () => socket.emit("session:join", { connectionId }, (res) => !res?.ok && setError(res?.message || "Could not join the chat."));
    join();
    socket.on("connect", join); // join again after a reconnect

    const onMessage = (message) => {
      if (message.connectionId !== connectionId) return;
      // the same message may arrive twice (ack + broadcast) - keep one
      setMessages((list) => (list.some((m) => m.id === message.id) ? list : [...list, message]));
      setTypingName("");
    };
    const onRemoved = ({ id, connectionId: cid }) => {
      if (cid !== connectionId) return;
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, removed: true, text: "" } : m)));
    };
    const onTyping = (info) => {
      if (info.connectionId !== connectionId) return;
      setTypingName(info.typing ? info.name : "");
      clearTimeout(typingTimer.current);
      if (info.typing) typingTimer.current = setTimeout(() => setTypingName(""), 4000);
    };
    const onPresence = (info) => info.connectionId === connectionId && setPresence(info);

    socket.on("chat:message", onMessage);
    socket.on("chat:removed", onRemoved);
    socket.on("chat:typing", onTyping);
    socket.on("room:presence", onPresence);

    return () => {
      socket.emit("session:leave", { connectionId });
      socket.off("connect", join);
      socket.off("chat:message", onMessage);
      socket.off("chat:removed", onRemoved);
      socket.off("chat:typing", onTyping);
      socket.off("room:presence", onPresence);
      clearTimeout(typingTimer.current);
    };
  }, [socket, connectionId]);

  // resolves with { ok, message } once the server stored the message
  const send = useCallback(
    (text) =>
      new Promise((resolve) => {
        if (!socket?.connected) return resolve({ ok: false, message: "Not connected. Trying again..." });
        socket.timeout(8000).emit("chat:send", { connectionId, text }, (err, res) => {
          if (err) return resolve({ ok: false, message: "The server did not answer. Please try again." });
          if (res.ok) setMessages((list) => (list.some((m) => m.id === res.message.id) ? list : [...list, res.message]));
          resolve(res);
        });
      }),
    [socket, connectionId]
  );

  const setTyping = useCallback((typing) => socket?.emit("chat:typing", { connectionId, typing }), [socket, connectionId]);

  const removeMessage = useCallback(async (messageId) => {
    await api.delete(`/admin/messages/${messageId}`);
  }, []);

  return { messages, loading, error, typingName, presence, send, setTyping, removeMessage };
}
