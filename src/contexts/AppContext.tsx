import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import type { User } from "../types";
import { authService, db } from "../services/mock";
import { read, write } from "../services/storage";
type App = {
  user: User | null;
  login: (u: User, remember?: boolean) => void;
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
    const id =
      read<string | null>("session", null) ||
      sessionStorage.getItem("agro:session");
    return db.users().find((u) => u.id === id && u.status === "Active") || null;
  });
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
  const login = (u: User, remember = true) => {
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
    } finally {
      setUser(null);
      localStorage.removeItem("agro:session");
      sessionStorage.removeItem("agro:session");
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
          {t("Offline")} · Previous results are available. Up to five image
          analyses can be queued.
        </div>
      )}
      {children}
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
