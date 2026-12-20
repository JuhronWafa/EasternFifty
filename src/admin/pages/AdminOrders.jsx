import { useCallback, useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import * as adminApi from "../../services/adminApi";
import { USE_MOCK } from "../../services/adminApi";
import { formatRupiah as rupiah } from "../../utils/format";
import AdminPageHeader from "../AdminPageHeader";
import OrderPanel from "../OrderPanel";
import StatCard from "../StatCard";
import StatusBadge from "../StatusBadge";
import { STATUSES, STATUS_LABEL, fmtShort } from "../orderStatus";
import Pagination from "../Pagination";

const PAGE_SIZE = 10;
const COLS = "md:grid-cols-[130px_minmax(0,1fr)_95px_130px]";

const TABS = [
  { id: "", label: "All" },
  ...STATUSES.map((id) => ({ id, label: STATUS_LABEL[id] })),
];

const Pagination = ({ page, pages, onChange }) => {
  if (pages <= 1) return null;
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  const btn =
    "flex h-8 min-w-8 items-center justify-center border border-zinc-300 bg-white px-2 text-[10px] transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 md:text-xs";
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={btn}
      >
        <i aria-hidden className="ri-arrow-left-s-line"></i>
      </button>
      {nums.map((n) => (
        <button
          key={n}
          type="button"
          aria-current={n === page ? "page" : undefined}
          onClick={() => onChange(n)}
          className={`${btn} ${n === page ? "border-black bg-black text-white hover:bg-black" : ""}`}
        >
          {n}
        </button>
      ))}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        className={btn}
      >
        <i aria-hidden className="ri-arrow-right-s-line"></i>
      </button>
    </div>
  );
};

const AdminOrders = () => {
  const { reloadSummary } = useOutletContext();
  const [params, setParams] = useSearchParams();

  const rawStatus = params.get("status") ?? "";
  const status = STATUSES.includes(rawStatus) ? rawStatus : "";
  const q = params.get("q") ?? "";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const selected = params.get("order") ?? "";

  const [qInput, setQInput] = useState(q);
  const [data, setData] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [reloadKey, setReloadKey] = useState(0);

  // Pencarian dari top bar mengubah ?q=, samakan isi kolom cari di halaman ini
  useEffect(() => {
    setQInput(q);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listOrders({ status, q, page, pageSize: PAGE_SIZE })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setState({ loading: false, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [status, q, page, reloadKey]);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === "" || v == null) next.delete(k);
      else next.set(k, String(v));
    });
    setParams(next);
  };

  const reload = () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    setReloadKey((n) => n + 1);
  };

  // Dipanggil panel setelah status berubah
  const onChanged = useCallback(() => {
    setReloadKey((n) => n + 1);
    reloadSummary();
  }, [reloadSummary]);

  const submitSearch = (e) => {
    e.preventDefault();
    update({ q: qInput.trim(), page: null, order: null });
  };

  const counts = data?.counts;
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const shownPage = data?.page ?? page;
  const from = total === 0 ? 0 : (shownPage - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, shownPage * PAGE_SIZE);

  return (
    <>
      <AdminPageHeader
        section="Orders"
        title="Matchday orders."
        subtitle="View customer orders, check payments and update progress."
      >
        {USE_MOCK && (
          <span className="bg-zinc-200 px-3 py-1.5 text-[10px] uppercase text-zinc-600">
            Sample data
          </span>
        )}
      </AdminPageHeader>

      <div className={selected ? "hidden xl:block" : ""}>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          <StatCard
            dark
            label="New today"
            icon="ri-shopping-bag-3-line"
            loading={!data}
            value={data?.newToday}
            note="Placed since midnight"
          />
          <StatCard
            to="/admin/orders?status=pending_payment"
            label="Awaiting payment"
            icon="ri-time-line"
            loading={!data}
            value={counts?.pending_payment}
            note="Check proof, then mark as paid"
          />
          <StatCard
            to="/admin/orders?status=paid"
            label="To pack"
            icon="ri-archive-line"
            loading={!data}
            value={(counts?.paid ?? 0) + (counts?.processing ?? 0)}
            note="Paid or being processed"
          />
          <StatCard
            to="/admin/orders?status=shipped"
            label="In transit"
            icon="ri-truck-line"
            loading={!data}
            value={counts?.shipped}
            note="Handed to the courier"
          />
        </div>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Daftar */}
        <div className={`min-w-0 ${selected ? "hidden xl:block" : ""}`}>
          <form onSubmit={submitSearch} role="search" className="relative">
            <i
              aria-hidden
              className="ri-search-line absolute left-4 top-1/2 -translate-y-1/2 text-base leading-none text-zinc-400"
            ></i>
            <input
              type="search"
              value={qInput}
              onChange={(e) => {
                setQInput(e.target.value);
                if (e.target.value === "" && q) {
                  update({ q: "", page: null, order: null });
                }
              }}
              aria-label="Search orders"
              placeholder="Search by order number or email..."
              className="w-full border border-zinc-300 bg-white py-2.5 pl-11 pr-4 text-xs text-black outline-none placeholder:text-zinc-400 focus:border-black md:text-sm"
            />
          </form>

          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {TABS.map((t) => {
              const active = status === t.id;
              const count = t.id === "" ? counts?.all : counts?.[t.id];
              return (
                <button
                  key={t.id || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    update({ status: t.id, page: null, order: null })
                  }
                  className={`shrink-0 whitespace-nowrap px-4 py-2 text-[10px] font-medium transition-colors md:text-xs ${
                    active
                      ? "bg-black text-white"
                      : "border border-zinc-300 bg-white hover:bg-zinc-200"
                  }`}
                >
                  {t.label}
                  {count != null && ` ${count}`}
                </button>
              );
            })}
          </div>

          <div
            className={`mt-4 border border-zinc-200 bg-stone-50 ${state.loading && data ? "opacity-60" : ""}`}
          >
            <div
              className={`hidden bg-zinc-200 px-4 py-3 text-[10px] font-medium uppercase text-zinc-500 md:grid md:gap-3 ${COLS}`}
            >
              <span>Order</span>
              <span>Customer</span>
              <span>Total</span>
              <span>Status</span>
            </div>

            {state.error ? (
              <div className="p-6">
                <p role="alert" className="text-xs text-red-600 md:text-sm">
                  {state.error}
                </p>
                <button
                  type="button"
                  onClick={reload}
                  className="mt-3 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
                >
                  Try again
                </button>
              </div>
            ) : !data ? (
              <p className="p-6 text-xs text-zinc-500 md:text-sm">
                Loading orders...
              </p>
            ) : data.items.length === 0 ? (
              <p className="p-6 text-xs text-zinc-500 md:text-sm">
                No orders match your filters.
              </p>
            ) : (
              <ul>
                {data.items.map((o) => (
                  <li key={o.number}>
                    <button
                      type="button"
                      onClick={() => update({ order: o.number })}
                      aria-current={selected === o.number ? "true" : undefined}
                      className={`grid w-full grid-cols-2 gap-x-3 gap-y-2 border-b border-zinc-200 px-4 py-4 text-left transition-colors hover:bg-zinc-100 md:items-center ${COLS} ${selected === o.number ? "bg-zinc-100" : ""}`}
                    >
                      <span className="order-1 min-w-0 md:order-1">
                        <span className="block truncate text-xs font-medium">
                          #{o.number}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-zinc-500">
                          {fmtShort(o.createdAt)}
                        </span>
                      </span>
                      <span className="order-3 min-w-0 md:order-2">
                        <span className="block truncate text-xs">
                          {o.customer.name}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-zinc-500">
                          {o.itemCount} {o.itemCount === 1 ? "item" : "items"}
                        </span>
                      </span>
                      <span className="order-4 text-right text-xs md:order-3 md:text-left">
                        {rupiah(o.total)}
                      </span>
                      <span className="order-2 justify-self-end md:order-4 md:justify-self-start">
                        <StatusBadge status={o.status} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {data && total > 0 && (
              <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[10px] text-zinc-500 md:text-xs">
                  Showing {from}-{to} of {total}{" "}
                  {total === 1 ? "order" : "orders"}
                </p>
                <Pagination
                  page={shownPage}
                  pages={pages}
                  onChange={(n) =>
                    update({ page: n === 1 ? "" : n, order: null })
                  }
                />
              </div>
            )}
          </div>
        </div>

        {/* Panel detail */}
        <div
          className={`min-w-0 self-start ${selected ? "" : "hidden xl:block"}`}
        >
          {selected ? (
            <OrderPanel
              key={selected}
              number={selected}
              onBack={() => update({ order: "" })}
              onChanged={onChanged}
            />
          ) : (
            <div className="border border-zinc-200 bg-stone-50 p-8 text-center">
              <i
                aria-hidden
                className="ri-file-list-3-line text-5xl leading-none text-zinc-300"
              ></i>
              <p className="mt-4 text-xs text-zinc-600 md:text-sm">
                Select an order to see its details.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default AdminOrders;
