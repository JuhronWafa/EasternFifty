import { useCallback, useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDashboardSummary } from "../services/adminApi";

// badge = nama field di ringkasan dashboard yang ditampilkan sebagai angka
const NAV = [
  { to: "/admin", label: "Overview", icon: "ri-layout-grid-line", end: true },
  { to: "/admin/products", label: "Products", icon: "ri-t-shirt-line" },
  {
    to: "/admin/orders",
    label: "Orders",
    icon: "ri-shopping-bag-3-line",
    badge: "awaitingPayment",
  },
  {
    to: "/admin/inventory",
    label: "Inventory",
    icon: "ri-box-3-line",
    badge: "lowStockCount",
  },
  { to: "/admin/discounts", label: "Discounts", icon: "ri-coupon-3-line" },
  { to: "/admin/settings", label: "Settings", icon: "ri-equalizer-line" },
];

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

const Sidebar = ({ summary, onSignOut }) => {
  const { pathname } = useLocation();

  return (
    <div className="flex h-full flex-col bg-neutral-900 text-white">
      <div className="px-6 py-6">
        <div className="logo flex items-center gap-x-2">
          <img
            src="/assets/Macan.png"
            alt="Logo Eastern Fifty"
            className="h-8 w-auto shrink-0"
          />
          <h1 className="whitespace-nowrap font-lokal text-3xl font-medium leading-none text-white">
            Eastern Fifty
          </h1>
          <sup className="-ml-2 shrink-0 align-top text-xs leading-none">®</sup>
        </div>
        <span className="mt-2 inline-block bg-gray-500 px-2 py-1 text-[10px] font-medium uppercase leading-none">
          Admin
        </span>
      </div>

      <p className="px-6 pb-2 text-[10px] font-medium uppercase tracking-widest text-zinc-500">
        Manage
      </p>
      <nav className="flex-1 px-3" aria-label="Admin">
        <ul className="space-y-1">
          {NAV.map((n) => {
            const active = n.end
              ? pathname === n.to
              : pathname === n.to || pathname.startsWith(`${n.to}/`);
            const count = n.badge ? (summary?.[n.badge] ?? 0) : 0;
            return (
              <li key={n.to}>
                <Link
                  to={n.to}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-between px-3 py-3 text-xs transition-colors ${
                    active
                      ? "bg-gray-500 text-white"
                      : "text-zinc-400 hover:bg-neutral-800 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <i
                      aria-hidden
                      className={`${n.icon} text-base leading-none`}
                    ></i>
                    {n.label}
                  </span>
                  {count > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        active
                          ? "bg-white text-black"
                          : "bg-gray-500 text-white"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="px-3 pb-5">
        <div className="mb-3 bg-neutral-800 p-4">
          <p className="text-xs font-medium">Storefront</p>
          <p className="mt-1 text-[10px] leading-relaxed text-zinc-400">
            See the store the way customers do.
          </p>
          <Link
            to="/"
            className="mt-3 inline-flex items-center gap-1 bg-gray-500 px-3 py-2 text-[10px] font-medium uppercase leading-none text-white transition-colors hover:bg-gray-600"
          >
            View Storefront
            <i aria-hidden className="ri-store-2-line text-sm leading-none"></i>
          </Link>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center gap-3 px-3 py-3 text-xs text-zinc-400 transition-colors hover:text-white"
        >
          <i
            aria-hidden
            className="ri-logout-box-line text-base leading-none"
          ></i>
          Log out
        </button>
      </div>
    </div>
  );
};

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  // Ringkasan dipakai sidebar (angka lencana), lonceng, dan halaman Overview.
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const reloadSummary = useCallback(() => setReloadKey((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    setSummaryError("");
    getDashboardSummary()
      .then((d) => {
        if (!cancelled) setSummary(d);
      })
      .catch((err) => {
        if (!cancelled) setSummaryError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Tutup menu HP setiap pindah halaman
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Tutup dengan tombol Esc
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!user) return null;

  const signOut = () => {
    navigate("/login", { replace: true });
    logout();
  };

  const search = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    navigate(`/admin/orders?q=${encodeURIComponent(q)}`);
  };

  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-stone-100 text-black lg:grid lg:grid-cols-[288px_minmax(0,1fr)]">
      {/* Sidebar desktop */}
      <aside className="hidden lg:block">
        <div className="sticky top-0 h-screen">
          <Sidebar summary={summary} onSignOut={signOut} />
        </div>
      </aside>

      <div className="min-w-0">
        {/* Bar hitam, hanya selebar kolom konten */}
        <div className="bg-black py-1 text-center text-white">
          <p className="font-montserrat text-xs font-medium md:text-sm">
            Kandangan Boys 1950 | +64294 Krue
          </p>
        </div>

        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-zinc-200 bg-stone-100 px-4 py-3 md:px-10">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            className="flex h-9 w-9 items-center justify-center hover:bg-zinc-200 lg:hidden"
          >
            <i aria-hidden className="ri-menu-line text-xl leading-none"></i>
          </button>
          <div className="logo flex items-center gap-x-2 lg:hidden">
            <img
              src="/assets/Macan.png"
              alt="Logo Eastern Fifty"
              className="h-8 w-auto shrink-0"
            />
            <p className="font-lokal text-3xl font-medium leading-none text-black">
              Eastern Fifty
            </p>
            <sup className="-ml-2 align-top text-[10px] leading-none">®</sup>
          </div>
          <form
            onSubmit={search}
            role="search"
            className="relative hidden max-w-md flex-1 lg:block"
          >
            <i
              aria-hidden
              className="ri-search-line absolute left-4 top-1/2 -translate-y-1/2 text-base leading-none text-zinc-400"
            ></i>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search orders"
              placeholder="Search orders by number or email..."
              className="w-full border border-zinc-300 bg-white py-2.5 pl-11 pr-4 text-sm text-black outline-none placeholder:text-zinc-400 focus:border-black"
            />
          </form>

          <div className="ml-auto flex items-center gap-4">
            <p className="hidden text-xs text-zinc-500 xl:block">{today}</p>
            <Link
              to="/admin/orders?status=pending_payment"
              aria-label="Orders awaiting payment"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-zinc-300 bg-white transition-colors hover:bg-zinc-200"
            >
              <i
                aria-hidden
                className="ri-notification-3-line text-lg leading-none"
              ></i>
              {summary?.awaitingPayment > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gray-500"></span>
              )}
            </Link>
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900 font-anton text-sm text-gray-400"
              >
                {initials(user.name)}
              </span>
              <div className="hidden min-w-0 sm:block">
                <p className="max-w-40 truncate text-xs font-medium">
                  {user.name}
                </p>
                <p className="text-[10px] text-zinc-500">Store admin</p>
              </div>
            </div>
          </div>
        </header>

        <main className="px-6 py-6 md:px-10">
          <Outlet context={{ summary, summaryError, reloadSummary }} />
        </main>
      </div>

      {/* Menu geser HP */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/50"
          ></button>
          <div className="relative h-full w-72 max-w-[85%]">
            <Sidebar summary={summary} onSignOut={signOut} />
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLayout;
