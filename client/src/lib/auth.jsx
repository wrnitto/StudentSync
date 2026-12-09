import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getToken, setToken, setUnauthorizedHandler } from "./api.js";

const STUDENT_KEY = "studentsync_student";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [student, setStudent] = useState(() => {
    if (!getToken()) return null;
    try {
      return JSON.parse(localStorage.getItem(STUDENT_KEY));
    } catch {
      return null;
    }
  });

  const clear = useCallback(() => {
    setToken(null);
    localStorage.removeItem(STUDENT_KEY);
    setStudent(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clear();
      navigate("/login", { replace: true, state: { message: "Your session ended. Please log in again." } });
    });
  }, [clear, navigate]);

  const value = useMemo(() => {
    const start = ({ access_token, student: s }) => {
      setToken(access_token);
      localStorage.setItem(STUDENT_KEY, JSON.stringify(s));
      setStudent(s);
    };
    return {
      student,
      isLoggedIn: Boolean(student),
      login: async (credentials) => start(await api.login(credentials)),
      register: async (details) => start(await api.register(details)),
      logout: async () => {
        // The request captures the token first; dropping the stored session right away means a reload
        // during the API call is already logged out. React state clears last so the page can leave first.
        const pending = api.logout().catch(() => {});
        setToken(null);
        localStorage.removeItem(STUDENT_KEY);
        await pending;
        clear();
      },
    };
  }, [student, clear]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
