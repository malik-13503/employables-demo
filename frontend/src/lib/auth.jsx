import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { trainerApi } from "@/lib/api";

const AuthCtx = createContext(null);
let notice = "";
export const takeAuthNotice = () => { const n = notice; notice = ""; return n; };

// user: null = not checked yet, false = signed out, object = signed in (httpOnly cookie session)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const checked = useRef(false);

  const refresh = useCallback(() => trainerApi.get("/auth/me").then((r) => setUser(r.data)).catch((e) => {
    const d = e?.response?.data?.detail;
    if (d && d !== "Please sign in.") notice = d;
    setUser(false);
  }), []);

  // Participants never have an account, so the session is only checked when a trainer page needs it.
  const ensure = useCallback(() => {
    if (!checked.current) { checked.current = true; refresh(); }
  }, [refresh]);

  useEffect(() => {
    const id = trainerApi.interceptors.response.use((r) => r, (e) => {
      if (e?.response?.status === 401 && !String(e.config?.url).includes("/auth/")) {
        notice = e.response.data?.detail || "";
        setUser(false);
      }
      return Promise.reject(e);
    });
    return () => trainerApi.interceptors.response.eject(id);
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await trainerApi.post("/auth/login", { email, password });
    checked.current = true;
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try { await trainerApi.post("/auth/logout"); } catch { /* ignore */ }
    checked.current = true;
    setUser(false);
  }, []);

  return <AuthCtx.Provider value={{ user, login, logout, refresh, ensure }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

export function ProtectedRoute({ children, admin = false }) {
  const { user, ensure } = useAuth();
  useEffect(() => { ensure(); }, [ensure]);
  if (user === null) return <div className="min-h-screen grid place-items-center text-slate-400" data-testid="auth-loading">Loading…</div>;
  if (!user) return <Navigate to="/trainer/login" replace />;
  if (admin && user.role !== "admin") return <Navigate to="/trainer" replace />;
  return children;
}
