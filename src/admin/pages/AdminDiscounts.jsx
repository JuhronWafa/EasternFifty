import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import * as adminApi from "../../services/adminApi";
import { USE_MOCK } from "../../services/adminApi";
import AdminPageHeader from "../AdminPageHeader";
import DiscountForm from "../DiscountForm";
import StatCard from "../StatCard";
import { fmtDate } from "../orderStatus";

const COLS = "md:grid-cols-[minmax(0,1fr)_90px_90px_100px]";

const TABS = [
  { id: "", label: "All" },
  { id: "active", label: "Active" },
  { id: "inactive", label: "Inactive" },
];

const statusOf = (d) =>
  !d.active
    ? "inactive"
    : d.expiresAt && new Date(d.expiresAt) < new Date()
      ? "expired"
      : "active";

const STATUS_PILL = {
  active: ["Active", "bg-green-100 text-green-800"],
  inactive: ["Inactive", "bg-zinc-200 text-zinc-600"],
  expired: ["Expired", "bg-red-100 text-red-700"],
};

const AdminDiscounts = () => {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get("tab"))
    ? (params.get("tab") ?? "")
    : "";
  const selected = params.get("discount") ?? "";

  const [items, setItems] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listDiscounts()
      .then((d) => {
        if (cancelled) return;
        setItems(d.items);
        setState({ loading: false, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === "" || v == null) next.delete(k);
      else next.set(k, String(v));
    });
    setParams(next);
  };

  const reload = () => {
    setState({ loading: true, error: "" });
    setReloadKey((n) => n + 1);
  };

  const onSaved = (item, created) => {
    setReloadKey((n) => n + 1);
    if (created) {
      setNotice(`${item.code} was added.`);
      update({ discount: "" });
    }
  };

  const activeCount =
    items?.filter((d) => statusOf(d) === "active").length ?? 0;
  const inactiveCount = (items?.length ?? 0) - activeCount;
  const totalUses = items?.reduce((s, d) => s + d.usedCount, 0) ?? 0;
  const shown = (items ?? []).filter(
    (d) =>
      !tab ||
      (tab === "active" ? statusOf(d) === "active" : statusOf(d) !== "active"),
  );
  const selectedItem = items?.find((d) => String(d.id) === selected);
  const counts = {
    "": items?.length,
    active: activeCount,
    inactive: inactiveCount,
  };

  return (
    <>
      <AdminPageHeader
        section="Discounts"
        title="Discount codes."
        subtitle="Create codes, change the percentage, or switch them off."
      >
        {USE_MOCK && (
          <span className="bg-zinc-200 px-3 py-1.5 text-[10px] uppercase text-zinc-600">
            Sample data
          </span>
        )}
        <button
          type="button"
          onClick={() => update({ discount: "new" })}
          className="inline-flex items-center gap-2 bg-gray-500 px-5 py-3 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 md:text-xs"
        >
          <i aria-hidden className="ri-add-line text-base leading-none"></i>
          Add code
        </button>
      </AdminPageHeader>

      <div className={selected ? "hidden xl:block" : ""}>
        <div className="mt-8 grid gap-4 sm:grid-cols-3 lg:gap-6">
          <StatCard
            dark
            label="Active codes"
            icon="ri-coupon-3-line"
            loading={!items}
            value={activeCount}
            note="Customers can use these now"
          />
          <StatCard
            label="Inactive codes"
            icon="ri-pause-circle-line"
            loading={!items}
            value={inactiveCount}
            note="Switched off or expired"
          />
          <StatCard
            label="Times used"
            icon="ri-shopping-bag-3-line"
            loading={!items}
            value={totalUses}
            note="Orders that used a code"
          />
        </div>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Daftar */}
        <div className={`min-w-0 ${selected ? "hidden xl:block" : ""}`}>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {TABS.map((t) => (
              <button
                key={t.id || "all"}
                type="button"
                aria-pressed={tab === t.id}
                onClick={() => update({ tab: t.id })}
                className={`shrink-0 whitespace-nowrap px-4 py-2 text-[10px] font-medium transition-colors md:text-xs ${
                  tab === t.id
                    ? "bg-black text-white"
                    : "border border-zinc-300 bg-white hover:bg-zinc-200"
                }`}
              >
                {t.label}
                {counts[t.id] != null && ` ${counts[t.id]}`}
              </button>
            ))}
          </div>

          {notice && (
            <p
              role="status"
              className="mt-4 text-[10px] text-green-600 md:text-xs"
            >
              {notice}
            </p>
          )}

          <div className="mt-4 border border-zinc-200 bg-stone-50">
            <div
              className={`hidden bg-zinc-200 px-4 py-3 text-[10px] font-medium uppercase text-zinc-500 md:grid md:gap-3 ${COLS}`}
            >
              <span>Code</span>
              <span>Discount</span>
              <span>Used</span>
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
            ) : !items ? (
              <p className="p-6 text-xs text-zinc-500 md:text-sm">
                Loading codes...
              </p>
            ) : shown.length === 0 ? (
              <p className="p-6 text-xs text-zinc-500 md:text-sm">
                No discount codes here yet.
              </p>
            ) : (
              <ul>
                {shown.map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => update({ discount: d.id })}
                      aria-current={
                        selected === String(d.id) ? "true" : undefined
                      }
                      className={`grid w-full grid-cols-2 items-center gap-x-3 gap-y-2 border-b border-zinc-200 px-4 py-4 text-left transition-colors hover:bg-zinc-100 ${COLS} ${selected === String(d.id) ? "bg-zinc-100" : ""}`}
                    >
                      <span className="order-1 min-w-0">
                        <span className="block truncate text-xs font-medium md:text-sm">
                          {d.code}
                        </span>
                        {d.expiresAt && (
                          <span className="mt-0.5 block text-[10px] text-zinc-500">
                            Expires {fmtDate(d.expiresAt)}
                          </span>
                        )}
                      </span>
                      <span className="order-3 text-xs md:order-2">
                        {d.percent}% off
                      </span>
                      <span className="order-4 text-right text-xs md:order-3 md:text-left">
                        {d.usedCount} {d.usedCount === 1 ? "order" : "orders"}
                      </span>
                      <span className="order-2 justify-self-end md:order-4 md:justify-self-start">
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-medium ${STATUS_PILL[statusOf(d)][1]}`}
                        >
                          <span
                            aria-hidden
                            className="h-1.5 w-1.5 rounded-full bg-current"
                          ></span>
                          {STATUS_PILL[statusOf(d)][0]}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Panel form */}
        <div
          className={`min-w-0 self-start ${selected ? "" : "hidden xl:block"}`}
        >
          {selected === "new" || selectedItem ? (
            <DiscountForm
              key={selected}
              id={selected}
              item={selectedItem}
              onBack={() => update({ discount: "" })}
              onSaved={onSaved}
            />
          ) : selected ? (
            <div className="border border-zinc-200 bg-stone-50 p-8 text-center">
              <p className="text-xs text-zinc-600 md:text-sm">
                {items ? "This code was not found." : "Loading..."}
              </p>
            </div>
          ) : (
            <div className="border border-zinc-200 bg-stone-50 p-8 text-center">
              <i
                aria-hidden
                className="ri-coupon-3-line text-5xl leading-none text-zinc-300"
              ></i>
              <p className="mt-4 text-xs text-zinc-600 md:text-sm">
                Select a code to edit it, or add a new one.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default AdminDiscounts;
