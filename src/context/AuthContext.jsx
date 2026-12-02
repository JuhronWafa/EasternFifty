import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);
const SESSION_KEY = "ef-session";
const USERS_KEY = "ef-users";

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage penuh / diblokir : abaikan
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => read(SESSION_KEY, null));

  const startSession = (u) => {
    write(SESSION_KEY, u);
    setUser(u);
  };

  //   Nanti: POST /auth/register
  const register = async ({ name, email }) => {
    const key = email.trim().toLowerCase();
    const users = read(USERS_KEY, []);
    if (users.some((u) => u.email === key)) {
      return { ok: false, error: "An account with this email already exists." };
    }
    const created = {
      name: name.trim(),
      email: key,
      since: new Date().toISOString(),
    };
    write(USERS_KEY, [...users, created]);
    startSession(created);
    return { ok: true };
  };

  // Nanti: POST /auth/login (password diverifikasi server)
  const login = async ({ email }) => {
    const key = email.trim().toLowerCase();
    const found = read(USERS_KEY, []).find((u) => u.email === key);
    if (!found) {
      return {
        ok: false,
        error: "No account found for this email. Create one first.",
      };
    }
    startSession(found);
    return { ok: true };
  };

  //   Nanti: POST /auth/logout
  const logout = () => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // abaikan
    }
    setUser(null);
  };
  return (
    <AuthContext.Provider value={{ user, register, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
};
