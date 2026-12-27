import { useEffect, useState } from "react";
import * as adminApi from "../services/adminApi";
import { formatRupiah as rupiah } from "../utils/format";
import StatusBadge from "./StatusBadge";
import {
  HISTORY_LABEL,
  NEXT_ACTION,
  canCancel,
  fmtDateTime,
  hoursUntilAutoCancel,
  waLink,
} from "./orderStatus";

const labelCls =
  "text-[10px] font-medium uppercase tracking-wide text-zinc-500";
const fieldCls =
  "mt-2 w-full border border-zinc-300 bg-white px-3 py-2.5 text-xs text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-black disabled:opacity-60";

const Section = ({ title, children }) => (
  <section className="mt-5 border-t border-zinc-200 pt-5">
    <p className={labelCls}>{title}</p>
    <div className="mt-3">{children}</div>
  </section>
);

const OrderPanel = ({ number, onBack, onChanged }) => {
  const [order, setOrder] = useState(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getOrder(number)
      .then((o) => {
        if (cancelled) return;
        setOrder(o);
        setCourier(o.courier ?? "");
        setTracking(o.trackingNumber ?? "");
        setState({ loading: false, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [number, retry]);

  // Jalankan satu aksi ke server, lalu perbarui panel dan daftar
  const run = async (fn) => {
    setBusy(true);
    setActionError("");
    setSaved(false);
    try {
      const o = await fn();
      setOrder(o);
      setCourier(o.courier ?? "");
      setTracking(o.trackingNumber ?? "");
      setConfirmCancel(false);
      onChanged();
      return true;
    } catch (err) {
      setActionError(
        err.status === 0
          ? "Cannot reach the server. Please try again later."
          : err.message,
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  const next = order ? NEXT_ACTION[order.status] : null;

  const saveShipping = async () => {
    if (!courier.trim() || !tracking.trim()) {
      setActionError("Enter the courier and tracking number first.");
      return false;
    }
    const ok = await run(() =>
      adminApi.updateOrderShipping(order.number, {
        courier: courier.trim(),
        trackingNumber: tracking.trim(),
      }),
    );
    if (ok) setSaved(true);
    return ok;
  };

  const advance = async () => {
    if (!next) return;
    if (next.status === "shipped") {
      if (!courier.trim() || !tracking.trim()) {
        setActionError("Enter the courier and tracking number first.");
        return;
      }
      run(() =>
        adminApi.updateOrderStatus(order.number, {
          status: "shipped",
          courier: courier.trim(),
          trackingNumber: tracking.trim(),
        }),
      );
      return;
    }
    // Perubahan kurir atau resi yang belum disimpan ikut disimpan dulu
    if (
      order.status === "shipped" &&
      (courier.trim() !== (order.courier ?? "") ||
        tracking.trim() !== (order.trackingNumber ?? ""))
    ) {
      const ok = await saveShipping();
      if (!ok) return;
    }
    run(() =>
      adminApi.updateOrderStatus(order.number, { status: next.status }),
    );
  };

  const cancel = () => run(() => adminApi.cancelOrder(order.number));

  return (
    <div className="border border-zinc-200 bg-stone-50 p-5 md:p-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs xl:hidden"
      >
        <i
          aria-hidden
          className="ri-arrow-left-up-line text-sm leading-none"
        ></i>
        Back to orders
      </button>

      {state.loading ? (
        <p className="text-xs text-zinc-500 md:text-sm">Loading order...</p>
      ) : state.error ? (
        <div>
          <p role="alert" className="text-xs text-red-600 md:text-sm">
            {state.error}
          </p>
          <button
            type="button"
            onClick={() => {
              setState({ loading: true, error: "" });
              setRetry((n) => n + 1);
            }}
            className="mt-3 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
          >
            Try again
          </button>
        </div>
      ) : (
        order && (
          <>
            {/* Judul */}
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 break-all font-anton text-2xl uppercase leading-none">
                #{order.number}
              </h2>
              <StatusBadge status={order.status} />
            </div>
            <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
              Placed {fmtDateTime(order.createdAt)}
            </p>

            {/* Cek bukti bayar */}
            {order.status === "pending_payment" && (
              <div className="mt-5 bg-zinc-200 p-4">
                <p className={labelCls}>Check the payment proof</p>
                <dl className="mt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500">Amount to match</dt>
                    <dd className="font-medium">{rupiah(order.total)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500">Method</dt>
                    <dd>{order.payment}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500">Sender</dt>
                    <dd>{order.customer.name}</dd>
                  </div>
                </dl>
                {waLink(order.customer.phone) && (
                  <a
                    href={waLink(order.customer.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
                  >
                    Open WhatsApp
                    <i
                      aria-hidden
                      className="ri-arrow-right-up-line text-sm leading-none"
                    ></i>
                  </a>
                )}
                <p className="mt-3 text-[10px] text-zinc-500">
                  Cancelled automatically in about{" "}
                  {hoursUntilAutoCancel(order.createdAt)}h if unpaid.
                </p>
              </div>
            )}

            {/* Kurir dan resi */}
            {(order.status === "processing" || order.status === "shipped") && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="courier" className={labelCls}>
                    Courier
                  </label>
                  <input
                    id="courier"
                    value={courier}
                    onChange={(e) => {
                      setCourier(e.target.value);
                      setSaved(false);
                    }}
                    placeholder="e.g. JNE"
                    disabled={busy}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="tracking" className={labelCls}>
                    Tracking number
                  </label>
                  <input
                    id="tracking"
                    value={tracking}
                    onChange={(e) => {
                      setTracking(e.target.value);
                      setSaved(false);
                    }}
                    placeholder="Receipt number"
                    disabled={busy}
                    className={fieldCls}
                  />
                </div>
              </div>
            )}

            {/* Tombol utama */}
            {next && (
              <button
                type="button"
                onClick={advance}
                disabled={busy}
                className="mt-5 flex w-full items-center justify-between bg-gray-500 px-5 py-4 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 md:text-xs"
              >
                {busy ? "Saving..." : next.label}
                <i aria-hidden className="ri-arrow-right-up-line ri-lg"></i>
              </button>
            )}

            {order.status === "shipped" && (
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={saveShipping}
                  disabled={busy}
                  className="border border-zinc-300 bg-white px-4 py-2.5 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 disabled:opacity-50"
                >
                  Save shipping details
                </button>
                {saved && (
                  <p
                    role="status"
                    className="text-[10px] text-green-600 md:text-xs"
                  >
                    Saved.
                  </p>
                )}
              </div>
            )}

            {!next && (
              <p className="mt-5 text-xs text-zinc-500">
                No further actions for this order.
                {order.trackingNumber &&
                  ` Shipped with ${order.courier ?? "courier"} / ${order.trackingNumber}.`}
              </p>
            )}

            {actionError && (
              <p
                role="alert"
                className="mt-3 text-[10px] text-red-600 md:text-xs"
              >
                {actionError}
              </p>
            )}

            {/* Batalkan: aksi terpisah dengan konfirmasi */}
            {canCancel(order.status) &&
              (confirmCancel ? (
                <div
                  role="alertdialog"
                  aria-label="Confirm cancellation"
                  className="mt-4 border border-red-300 bg-red-50 p-4"
                >
                  <p className="text-xs font-semibold text-red-700">
                    Cancel this order?
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-red-700 md:text-xs">
                    The reserved stock will be returned.{" "}
                    {order.status !== "pending_payment" &&
                      "The customer has already paid, so any refund must be handled manually outside this system. "}
                    This cannot be undone.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={cancel}
                      disabled={busy}
                      className="bg-red-600 px-4 py-2.5 text-[10px] font-medium uppercase text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                    >
                      {busy ? "Cancelling..." : "Yes, cancel order"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      disabled={busy}
                      className="border border-zinc-300 bg-white px-4 py-2.5 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 disabled:opacity-50"
                    >
                      Keep order
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="mt-4 inline-flex items-center gap-1 text-[10px] font-medium uppercase text-red-600 transition-opacity hover:opacity-60 md:text-xs"
                >
                  <i
                    aria-hidden
                    className="ri-close-circle-line text-sm leading-none"
                  ></i>
                  Cancel order
                </button>
              ))}

            {/* Isi pesanan */}
            <Section title="Items">
              <ul className="space-y-4">
                {order.items.map((it, i) => (
                  <li
                    key={`${it.name}-${it.size}-${it.color}-${i}`}
                    className="flex gap-3"
                  >
                    <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden bg-zinc-200">
                      {it.image ? (
                        <img
                          src={it.image}
                          alt={it.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <i
                          aria-hidden
                          className="ri-t-shirt-line text-xl text-zinc-400"
                        ></i>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium">{it.name}</p>
                      <p className="mt-1 text-[10px] text-zinc-500">
                        {[
                          it.color,
                          it.size !== "-" ? it.size : null,
                          `Qty ${it.qty}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <p className="text-xs font-medium">
                      {rupiah(it.price * it.qty)}
                    </p>
                  </li>
                ))}
              </ul>

              <dl className="mt-5 space-y-2 border-t border-zinc-200 pt-4 text-xs">
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Subtotal</dt>
                  <dd>{rupiah(order.subtotal)}</dd>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">
                      Discount ({order.discountCode})
                    </dt>
                    <dd>-{rupiah(order.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-zinc-500">
                    Shipping ({order.delivery.title})
                  </dt>
                  <dd>
                    {order.shipping === 0 ? "Free" : rupiah(order.shipping)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <dt className="font-medium uppercase">Total</dt>
                  <dd className="font-anton text-2xl leading-none">
                    {rupiah(order.total)}
                  </dd>
                </div>
              </dl>
            </Section>

            {/* Pembeli */}
            <Section title="Customer">
              <p className="text-xs font-medium">{order.customer.name}</p>
              <p className="mt-1 break-all text-xs text-zinc-600">
                {order.customer.email}
              </p>
              <p className="mt-1 text-xs text-zinc-600">
                {order.customer.phone}
                {waLink(order.customer.phone) && (
                  <a
                    href={waLink(order.customer.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 underline underline-offset-2 hover:opacity-60"
                  >
                    WhatsApp
                  </a>
                )}
              </p>
            </Section>

            <Section title="Delivery address">
              <p className="text-xs leading-relaxed text-zinc-600">
                {order.address.street}
                <br />
                {[
                  order.address.district,
                  order.address.city,
                  order.address.province,
                  order.address.postal,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {order.note && (
                <p className="mt-3 text-xs text-zinc-600">
                  <span className="font-medium text-black">Note: </span>
                  {order.note}
                </p>
              )}
            </Section>

            {/* Riwayat */}
            <Section title="History">
              <ol className="space-y-4">
                {order.history.map((h, i) => (
                  <li key={`${h.status}-${h.at}`} className="flex gap-3">
                    <span
                      aria-hidden
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${i === order.history.length - 1 ? "bg-gray-500" : "bg-zinc-300"}`}
                    ></span>
                    <div>
                      <p className="text-xs font-medium">
                        {HISTORY_LABEL[h.status] ?? h.status}
                      </p>
                      <p className="mt-0.5 text-[10px] text-zinc-500">
                        {fmtDateTime(h.at)} ·{" "}
                        {h.status === "pending_payment"
                          ? "Customer"
                          : (h.changedBy?.name ?? "System")}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Section>
          </>
        )
      )}
    </div>
  );
};

export default OrderPanel;
