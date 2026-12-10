import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import api, { tokenStore } from "../api/client";
import { useToast } from "./ToastContext";

const AuthContext = createContext(null);

// while the user picks a profile, the short "pending" token lives in sessionStorage
// (it disappears when the tab is closed)
const PENDING_KEY = "skillswap_pending_login";

export function AuthProvider({ children }) {
  const { notify } = useToast();
  const [token, setToken] = useState(() => tokenStore.get());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));
  const loggedIn = useRef(false);
  loggedIn.current = Boolean(token);

  // on page load: if a token is saved, ask the server who it belongs to
  useEffect(() => {
    const saved = tokenStore.get();
    if (!saved) return;
    let ignore = false;
    api
      .get("/me")
      .then((res) => !ignore && setUser(res.data))
      .catch(() => {
        if (ignore) return;
        tokenStore.clear();
        setToken(null);
      })
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, []);

  const saveLogin = useCallback((data) => {
    tokenStore.set(data.token);
    sessionStorage.removeItem(PENDING_KEY);
    setToken(data.token);
    setUser(data.user);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post("/login", { email, password });
      if (data.chooseProfile) {
        sessionStorage.setItem(PENDING_KEY, data.pendingToken);
        return { chooseProfile: data.chooseProfile };
      }
      saveLogin(data);
      return { user: data.user };
    },
    [saveLogin]
  );

  const chooseProfile = useCallback(
    async (id) => {
      const pendingToken = sessionStorage.getItem(PENDING_KEY);
      const { data } = await api.post("/login/choose", { id, pendingToken });
      saveLogin(data);
      return data.user;
    },
    [saveLogin]
  );

  const register = useCallback(
    async (form) => {
      const { data } = await api.post("/register", form);
      saveLogin(data);
      return data.user;
    },
    [saveLogin]
  );

  const logout = useCallback(
    (message) => {
      if (!loggedIn.current) return;
      loggedIn.current = false;
      api.post("/logout").catch(() => {});
      tokenStore.clear();
      setToken(null);
      setUser(null);
      if (message) notify(message, "error");
    },
    [notify]
  );

  const refreshUser = useCallback(async () => {
    const { data } = await api.get("/me");
    setUser(data);
    return data;
  }, []);

  // the axios interceptor fires this when the server refuses our token
  useEffect(() => {
    const onExpired = (event) => logout(event.detail || "Please login again.");
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, [logout]);

  // logging in or out in another tab updates this tab too
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === tokenStore.key) window.location.reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, chooseProfile, register, logout, refreshUser, setUser }),
    [user, token, loading, login, chooseProfile, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
