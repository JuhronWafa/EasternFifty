import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Hanya menyembunyikan tampilan. Akses sebenarnya dijaga server (requireAdmin).
const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center px-6 py-16">
        <p className="text-xs text-zinc-500 md:text-sm">Loading account...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  }

  if (user.role !== "admin") {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
        <i
          aria-hidden
          className="ri-lock-line text-7xl leading-none text-zinc-300"
        ></i>
        <h1 className="mt-6 font-anton text-3xl capitalize leading-none md:text-5xl">
          Admins only
        </h1>
        <p className="mt-3 text-xs text-zinc-600 md:text-sm">
          This account does not have access to the admin area.
        </p>
        <Link
          to="/"
          className="mt-8 bg-black px-8 py-4 text-xs font-medium uppercase text-white transition-colors hover:bg-zinc-800"
        >
          Back to store
        </Link>
      </main>
    );
  }

  return children;
};

export default AdminRoute;
