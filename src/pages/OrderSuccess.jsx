import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import CancelOrder from "../components/CancelOrder";
import { PAYMENT_METHODS } from "../data/payment";
import * as api from "../services/api";
import { formatRupiah as rupiah } from "../utils/format";
import { useWhatsapp } from "../hooks/useWhatsapp";

const labelCls =
  "text-[10px] font-medium uppercase tracking-wide text-zinc-500";

// Teks halaman untuk tiap status
const VIEWS = {
  pending_payment: {
    badge: "Awaiting payment",
    title: "Match secured.",
    intro: "Your order is in.",
    headline: "One last step.",
  },
  paid: {
    badge: "Paid",
    title: "Payment confirmed.",
    intro: "We have received your payment.",
    headline: "You're all set.",
    desc: "Your payment has been verified. We'll start packing soon.",
  },
  processing: {
    badge: "Processing",
    title: "Packing your kit.",
    intro: "Your order is being prepared.",
    headline: "Almost on the way.",
    desc: "We are getting your kit ready for the courier.",
  },
  shipped: {
    badge: "In transit",
    title: "On its way.",
    intro: "Your order has left the club.",
    headline: "On the way to you.",
    desc: "Your order has been handed to the courier.",
  },
  completed: {
    badge: "Delivered",
    title: "Wear it well.",
    intro: "Your order has been delivered.",
    headline: "Full time.",
    desc: "Thanks for being part of the club.",
  },
  cancelled: {
    badge: "Cancelled",
    title: "Order cancelled.",
    intro: "This order has been cancelled.",
    headline: "No payment needed.",
    desc: "If you think this is a mistake, contact the club.",
  },
};

const readSaved = () => {
  try {
    return JSON.parse(localStorage.getItem("ef-last-order"));
  } catch {
    return null;
  }
};

const Info = ({ label, children }) => (
  <div>
    <dt className={labelCls}>{label}</dt>
    <dd className="mt-2 text-xs leading-relaxed md:text-sm">{children}</dd>
  </div>
);

const CopyButton = ({ value, label }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium uppercase text-zinc-300 transition-colors hover:text-white md:text-xs"
    >
      <i
        aria-hidden
        className={`${copied ? "ri-check-line" : "ri-file-copy-line"} text-sm leading-none`}
      ></i>{" "}
      {copied ? "Copied" : "Copy"}
    </button>
  );
};

const PaymentRow = ({ label, children, copy }) => (
  <div className="flex items-center justify-between gap-4 border-b border-zinc-800 py-3 last:border-b-0">
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-1 break-all text-sm font-medium md:text-base">
        {children}
      </p>
    </div>
    {copy && <CopyButton value={copy} label={label} />}
  </div>
);

const OrderPage = () => {
  const { state } = useLocation();
  const [params] = useSearchParams();
  const wanted = params.get("order");
  const whatsapp = useWhatsapp();

  // Dari Account: ?order=NOMOR. Dari Checkout/Tracking: state atau simpanan
  const [order, setOrder] = useState(() => {
    const local = state?.order ?? readSaved();
    return !wanted || local?.number === wanted ? local : null;
  });
  const [error, setError] = useState("");
  const number = wanted ?? order?.number;

  const updateOrder = (fresh) => {
    setOrder(fresh);
    // Hanya perbarui simpanan kalau memang pesanan terakhir
    if (readSaved()?.number !== fresh.number) return;
    try {
      localStorage.setItem("ef-last-order", JSON.stringify(fresh));
    } catch {}
  };

  // Selalu ambil status terbaru dari server
  useEffect(() => {
    if (!number) return;
    let ignore = false;
    api
      .getMyOrder(number)
      .then((fresh) => {
        if (!ignore) updateOrder(fresh);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [number]);

  if (!number) return <Navigate to="/shop" replace />;

  if (!order) {
    return (
      <main className="px-6 py-6 md:px-10">
        <p role="status" className="text-xs text-zinc-600 md:text-sm">
          {error || "Loading your order..."}
        </p>
        {error && (
          <Link
            to="/account?tab=orders"
            className="mt-4 inline-block text-[10px] font-medium uppercase hover:opacity-60 md:text-xs"
          >
            Back to my orders
          </Link>
        )}
      </main>
    );
  }

  const status = order.status ?? "pending_payment";
  const view = VIEWS[status] ?? VIEWS.pending_payment;
  const pending = status === "pending_payment";
  const cancelled = status === "cancelled";

  const method = PAYMENT_METHODS[order.paymentId];
  const date = new Date(order.createdAt).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const regionLine = [
    order.address.district,
    order.address.city,
    order.address.province,
  ]
    .filter(Boolean)
    .join(", ");

  const waText = [
    "Halo Eastern Fifty, saya sudah melakukan pembayaran.",
    "",
    `Order : ${order.number}`,
    `Metode : ${order.payment}`,
    `Total : ${rupiah(order.total)}`,
    "",
    "Pesanan :",
    ...order.items.map((i) => {
      const detail = [i.size !== "-" ? i.size : null, i.color]
        .filter(Boolean)
        .join(", ");
      return `- ${i.name}${detail ? ` (${detail})` : ""} x${i.qty}`;
    }),
    "",
    "Kirim ke :",
    order.customer.name,
    order.address.street,
    `${regionLine} ${order.address.postal}`,
    order.customer.phone,
    "",
    "Bukti pembayaran saya lampirkan di chat ini.",
  ].join("\n");
  const waLink = `https://wa.me/${whatsapp}?text=${encodeURIComponent(waText)}`;

  return (
    <main className="px-6 py-6 md:px-10">
      {/* Breadcrumb */}
      <nav className="text-xs uppercase tracking-widest text-zinc-500">
        <Link to="/" className="hover:text-black">
          <i className="ri-arrow-left-up-line ri-lg"></i> Home
        </Link>
        <span className="mx-2">/</span>
        <span className="text-black">Order</span>
      </nav>

      {/* Header */}
      <h1 className="mt-4 font-anton text-3xl uppercase leading-none md:text-5xl lg:text-6xl">
        {view.title}
      </h1>
      <p className="mt-2 text-xs md:text-sm text-zinc-600">
        {view.intro} Order {order.number}.
      </p>

      <hr className="mt-6 border-zinc-300" />

      <section className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div>
          {/* Status dan instruksi pembayaran */}
          <div className="bg-black p-6 text-white md:p-8">
            <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">
              Status · {view.badge}
            </p>
            <h2 className="mt-3 font-anton text-2xl uppercase leading-none md:text-3xl">
              {view.headline}
            </h2>
            <p className="mt-4 max-w-md text-xs md:text-sm text-zinc-400">
              {pending
                ? `Pay ${rupiah(order.total)} via ${order.payment}, then send your proof of payment on WhatsApp so we can confirm your order.`
                : view.desc}
            </p>

            {(status === "shipped" || status === "completed") &&
              order.trackingNumber && (
                <div className="mt-6 border border-zinc-800 px-4 py-2">
                  <PaymentRow
                    label={order.courier ?? "Courier"}
                    copy={order.trackingNumber}
                  >
                    {order.trackingNumber}
                  </PaymentRow>
                </div>
              )}

            {pending && method && (
              <div className="mt-6 border border-zinc-800 px-4 py-2">
                {method.type === "bank" && (
                  <>
                    <PaymentRow label="bank">{method.bank}</PaymentRow>
                    <PaymentRow
                      label="Account number"
                      copy={method.number.replace(/\s/g, "")}
                    >
                      {method.number}
                    </PaymentRow>
                    <PaymentRow label="Account name">
                      {method.holder}
                    </PaymentRow>
                  </>
                )}

                {method.type === "ewallet" && (
                  <>
                    <PaymentRow
                      label="Gopay number"
                      copy={method.number.replace(/\s/g, "")}
                    >
                      {method.number}
                    </PaymentRow>
                    <PaymentRow label="Account name">
                      {method.holder}
                    </PaymentRow>
                  </>
                )}

                {method.type === "qris" && (
                  <div className="py-4 text-center">
                    <img
                      src={method.image}
                      alt="QRIS payment code"
                      className="mx-auto w-56 max-w-full bg-white p-3"
                    />
                    <p className="mt-3 text-[10px] md:text-xs text-zinc-400">
                      Scan with any banking or e-wallet app.
                    </p>
                    <a
                      href={method.image}
                      download="QRIS-Eastern-Fifty.png"
                      className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium uppercase text-zinc-300 hover:text-white md:text-xs"
                    >
                      <i
                        aria-hidden
                        className="ri-download-line text-sm leading-none"
                      ></i>{" "}
                      Save QR image
                    </a>
                  </div>
                )}

                <PaymentRow label="Amount to pay" copy={String(order.total)}>
                  {rupiah(order.total)}
                </PaymentRow>
              </div>
            )}

            {pending && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex items-center justify-between bg-white px-5 py-4 text-[10px] font-medium uppercase text-black transition-opacity hover:opacity-80 md:text-xs"
              >
                I have paid · Send proof on WhatsApp{" "}
                <i aria-hidden className="ri-whatsapp-line ri-lg"></i>
              </a>
            )}
          </div>

          {/* Detail Pesanan */}
          <dl className="mt-10 grid gap-6 sm:grid-cols-2">
            <Info label="Order number">{order.number}</Info>
            <Info label="Date">{date}</Info>
            <Info label="Ship to">
              {order.customer.name}
              <br />
              {order.address.street}
              <br />
              {regionLine} {order.address.postal}
            </Info>
            <Info label="Contact">
              {order.customer.email}
              <br />
              {order.customer.phone}
            </Info>
            <Info label="Delivery">
              {order.delivery.title} · {order.delivery.desc}
            </Info>
            <Info label="Payment">{order.payment}</Info>
            {order.note && (
              <div className="sm:col-span-2">
                <Info label="Order note">{order.note}</Info>
              </div>
            )}
          </dl>

          {/* Barang */}
          <p className={`${labelCls} mt-10`}>Your kit</p>
          <ul className="mt-3 border-t border-zinc-300">
            {order.items.map((item, i) => (
              <li
                key={`${item.name}-${item.size}-${item.color}-${i}`}
                className="flex gap-4 border-b border-zinc-300 py-4"
              >
                <div className="aspect-3/4 w-16 shrink-0 bg-zinc-200">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex min-w-0 flex-1 justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold md:text-sm">
                      {item.name}
                    </p>
                    <p className="mt-1 text-[10px] md:text-xs text-zinc-500">
                      {[
                        item.size !== "-" ? `Size ${item.size}` : null,
                        item.color,
                        `Qty ${item.qty}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs md:text-sm font-medium">
                    {rupiah(item.price * item.qty)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Ringkasan */}
        <aside className="self-start">
          <div className="bg-zinc-200 p-6 md:p-8">
            <h2 className="font-anton text-2xl uppercase leading-none md:text-3xl">
              The final score.
            </h2>

            <dl className="mt-8 space-y-4 text-xs md:text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{rupiah(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <dt>Discount ({order.discountCode})</dt>
                  <dd>-{rupiah(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>{order.delivery.title} shipping</dt>
                <dd
                  className={order.shipping === 0 ? "text-xs font-medium" : ""}
                >
                  {order.shipping === 0 ? "FREE" : rupiah(order.shipping)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex items-baseline justify-between border-t border-zinc-300 pt-6">
              <span className="text-xs font-medium uppercase">Total</span>
              <span className="font-anton text-2xl leading-none md:text-3xl">
                {rupiah(order.total)}
              </span>
            </div>

            {!cancelled && (
              <Link
                to={`/tracking?order=${order.number}`}
                state={{ email: order.customer.email }}
                className="mt-8 flex items-center justify-between bg-gray-500 px-5 py-4 text-[10px] md:text-xs font-medium uppercase text-white transition-colors hover:bg-zinc-800"
              >
                Track your order
                <i aria-hidden className="ri-arrow-right-up-line ri-lg"></i>
              </Link>
            )}
            <Link
              to="/shop"
              className={`${cancelled ? "mt-8" : "mt-3"} flex items-center justify-between border border-zinc-300 bg-white px-5 py-4 text-[10px] md:text-xs font-medium uppercase transition-colors hover:bg-gray-500 hover:text-white`}
            >
              Continue shopping
              <i aria-hidden className="ri-arrow-right-up-line ri-lg"></i>
            </Link>
          </div>

          {pending && (
            <CancelOrder number={order.number} onCancelled={updateOrder} />
          )}
        </aside>
      </section>
    </main>
  );
};

// key: mulai dari nol setiap membuka pesanan lain
const OrderSuccess = () => <OrderPage key={useLocation().key} />;

export default OrderSuccess;
