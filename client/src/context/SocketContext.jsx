import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { API_URL } from "../api/client";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

const SocketContext = createContext(null);

// what to tell this user when one of their sessions changes
function describeChange(change, user) {
  const iAmActor = change.actorId === user.id;
  if (iAmActor || user.role === "admin") return null;

  const otherName = user.id === change.teacherId ? change.learnerName : change.teacherName;

  switch (change.action) {
    case "requested":
      return [
        "info",
        user.id === change.teacherId
          ? `${change.learnerName} requested a ${change.skill} session with you.`
          : `${change.teacherName} invited you to arrange a ${change.skill} session.`,
      ];
    case "rescheduled":
      return ["info", `${otherName} proposed a new date & time for ${change.skill}.`];
    case "accepted":
      return ["success", `${otherName} agreed to the ${change.skill} session — your study room is open!`];
    case "rejected":
      return ["error", `${otherName} declined the ${change.skill} session request.`];
    case "cancelled":
      return ["info", `${otherName} cancelled the ${change.skill} request.`];
    case "ended":
      return ["success", `${otherName} ended the ${change.skill} session. Your coins were added.`];
    case "deleted":
      return ["info", `An admin removed a ${change.skill} session.`];
    default:
      return null;
  }
}

// One socket per logged in tab: live notifications, chat, shared notes, and video/audio call signalling
export function SocketProvider({ children }) {
  const { token, user, logout, refreshUser } = useAuth();
  const { notify } = useToast();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [sessionsVersion, setSessionsVersion] = useState(0);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    if (!token) return;

    const options = { auth: { token } };
    const s = API_URL ? io(API_URL, options) : io(options);
    setSocket(s);

    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));
    s.on("connect_error", (err) => {
      if (err.data?.status === 401 || err.data?.status === 403) logout(err.message);
    });

    s.on("account:closed", ({ reason }) => {
      logout(reason === "suspended" ? "Your account has been suspended by an admin." : "Your account was removed by an admin.");
    });

    s.on("connections:changed", (change) => {
      setSessionsVersion((v) => v + 1);
      const me = userRef.current;
      if (!me) return;
      const message = describeChange(change, me);
      if (message) notify(message[1], message[0], 6000);
      if (change.action === "ended") refreshUser().catch(() => {});
      if (!["requested", "rescheduled"].includes(change.action)) {
        setIncomingCall((call) => (call?.connectionId === change.id ? null : call));
      }
    });

    s.on("call:incoming", (call) => setIncomingCall(call));
    s.on("call:ended", ({ connectionId }) => {
      setIncomingCall((call) => (call?.connectionId === connectionId ? null : call));
    });

    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
      setIncomingCall(null);
    };
  }, [token, logout, notify, refreshUser]);

  const value = useMemo(
    () => ({ socket, connected, incomingCall, setIncomingCall, sessionsVersion }),
    [socket, connected, incomingCall, sessionsVersion]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
