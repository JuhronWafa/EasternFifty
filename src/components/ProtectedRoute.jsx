import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-sm text-zinc-500">Memuat akun...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{
          from: location.pathname + location.search,
          fromState: location.state,
        }}
        replace
      />
    );
  }

  return children;
};

export default ProtectedRoute;
