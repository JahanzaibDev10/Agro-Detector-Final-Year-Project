import { MOCK_MODE, ApiError, request } from "../services/api";
import {
  refresh,
  clearWorkspace,
  refreshAlerts,
  hydrate,
  type Account,
} from "../services/workspace";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import type { User } from "../types";
import { authService, db } from "../services/data";
import { read, write } from "../services/storage";
type App = {
  user: User | null;
  login: (u: User, remember?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  toast: (s: string) => void;
  theme: string;
  setTheme: (s: string) => void;
  online: boolean;
  version: number;
};
const Context = createContext<App>(null!);
export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    if (!MOCK_MODE) return null;
    const id =
      read<string | null>("session", null) ||
      sessionStorage.getItem("agro:session");
    return db.users().find((u) => u.id === id && u.status === "Active") || null;
  });
  const client = useQueryClient();
  const [loading, setLoading] = useState(!MOCK_MODE);
  const [failure, setFailure] = useState("");
  useEffect(() => {
    if (MOCK_MODE) return;
    let live = true;
    const expire = () => {
      clearWorkspace();
      client.clear();
      setUser(null);
    };
    const problem = (e: Event) => setFailure((e as CustomEvent).detail);
    const account = (e: Event) => setUser((e as CustomEvent).detail);
    const reload = async () => {
      try {
        const u = await refresh();
        if (live) setUser(u);
      } catch (err) {
        if (live && err instanceof ApiError && err.status === 401) expire();
        else if (
          live &&
          /^\/(farmer|admin)\//.test(location.pathname) &&
          location.pathname !== "/admin/login"
        )
          setFailure((err as Error).message);
      } finally {
        if (live) setLoading(false);
      }
    };
    reload();
    window.addEventListener("agro:expired", expire);
    window.addEventListener("agro:error", problem);
    window.addEventListener("agro:account", account);
    return () => {
      live = false;
      window.removeEventListener("agro:expired", expire);
      window.removeEventListener("agro:error", problem);
      window.removeEventListener("agro:account", account);
    };
  }, [client]);
  useEffect(() => {
    if (MOCK_MODE || !user) return;
    const check = async () => {
      if (document.hidden || !navigator.onLine) return;
      try {
        const active = await request<Account>("/auth/me", {}, 0);
        if (active.id !== user.id || active.role !== user.role)
          window.location.reload();
        else {
          if (active.verified !== user.verified) setUser(active);
          if (active.role === "farmer") await refreshAlerts();
        }
      } catch {
        // Unauthorized responses dispatch agro:expired. A network outage keeps the tab queue.
      }
    };
    const timer = setInterval(check, 60000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [user]);
  const [theme, setTheme] = useState(() => read("theme", "light"));
  const [notice, setNotice] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [version, setVersion] = useState(0);
  const { t } = useTranslation();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    write("theme", theme);
  }, [theme]);
  useEffect(() => {
    const sync = () => setVersion((v) => v + 1);
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("agro:data", sync);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("agro:data", sync);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  const login = async (u: User, remember = true) => {
    if (!MOCK_MODE) {
      client.clear();
      await hydrate(u as Account);
      setUser(u);
      setFailure("");
      return;
    }
    setUser(u);
    if (remember) {
      sessionStorage.removeItem("agro:session");
      write("session", u.id);
    } else {
      localStorage.removeItem("agro:session");
      sessionStorage.setItem("agro:session", u.id);
    }
  };
  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      setFailure("Unable to confirm sign out. Reconnect and sign out again.");
    } finally {
      clearWorkspace();
      client.clear();
      setUser(null);
      if (MOCK_MODE) {
        localStorage.removeItem("agro:session");
        sessionStorage.removeItem("agro:session");
      }
    }
  };
  return (
    <Context.Provider
      value={{
        user,
        login,
        logout,
        toast: setNotice,
        theme,
        setTheme,
        online,
        version,
      }}
    >
      {!online && (
        <div className="offline-banner" role="status">
          {t("Offline")} · Up to five images can wait in this tab until you
          reconnect.
        </div>
      )}
      {loading ? (
        <div className="empty" role="status">
          Loading account…
        </div>
      ) : (
        children
      )}
      {failure && (
        <div className="toast" role="alert">
          {failure}
          <button onClick={() => setFailure("")}>×</button>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <span>✓</span>
          {t(notice)}
          <button
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
export const useApp = () => useContext(Context);
