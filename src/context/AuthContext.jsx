import { createContext, useContext, useEffect, useState } from "react";
import {
  getMe,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile as saveProfile,
} from "../services/api";

const AuthContext = createContext(null);

const failure = (err) => ({
  ok: false,
  status: err.status,
  error:
    err.status === 0
      ? "Cannot reach the server. Please try again later."
      : err.message,
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Pulihkan sesi dari cookie saat aplikasi dibuka
  useEffect(() => {
    let cancelled = false;

    getMe()
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const register = async ({ name, email, password }) => {
    try {
      setUser(await registerUser({ name, email, password }));
      return { ok: true };
    } catch (err) {
      return failure(err);
    }
  };

  const login = async ({ email, password }) => {
    try {
      setUser(await loginUser({ email, password }));
      return { ok: true };
    } catch (err) {
      return failure(err);
    }
  };

  const updateProfile = async (data) => {
    try {
      setUser(await saveProfile(data));
      return { ok: true };
    } catch (err) {
      return failure(err);
    }
  };

  const logout = async () => {
    setUser(null);
    try {
      await logoutUser();
    } catch {
      // abaikan: cookie akan kedaluwarsa sendiri
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, register, login, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
};
