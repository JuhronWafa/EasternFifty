// Aturan status pesanan untuk tampilan admin.
// Yang menentukan sah atau tidaknya perubahan status tetap server.

export const STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "shipped",
  "completed",
  "cancelled",
];

export const STATUS_LABEL = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  processing: "Processing",
  shipped: "Shipped",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const HISTORY_LABEL = {
  pending_payment: "Order placed",
  paid: "Payment confirmed",
  processing: "Packing started",
  shipped: "Handed to courier",
  completed: "Marked as completed",
  cancelled: "Order cancelled",
};

// Langkah berikutnya untuk tiap status (tombol utama di panel)
export const NEXT_ACTION = {
  pending_payment: { status: "paid", label: "Mark as paid" },
  paid: { status: "processing", label: "Start processing" },
  processing: { status: "shipped", label: "Mark as shipped" },
  shipped: { status: "completed", label: "Mark as completed" },
};

const CANCELLABLE = ["pending_payment", "paid", "processing"];
export const canCancel = (status) => CANCELLABLE.includes(status);

/* ---------- format tanggal ---------- */
export const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const fmtTime = (d) =>
  new Date(d).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

export const fmtDateTime = (d) => `${fmtDate(d)} · ${fmtTime(d)}`;

export const fmtShort = (d) =>
  `${new Date(d).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  })} · ${fmtTime(d)}`;

/* ---------- lain-lain ---------- */
// 0812... atau +62812... menjadi tautan WhatsApp
export const waLink = (phone = "") => {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return digits ? `https://wa.me/${digits}` : "";
};

// Sisa jam sebelum pesanan pending_payment dibatalkan otomatis (24 jam)
export const hoursUntilAutoCancel = (createdAt) =>
  Math.max(
    0,
    Math.ceil(
      (new Date(createdAt).getTime() + 24 * 3600 * 1000 - Date.now()) /
        (3600 * 1000),
    ),
  );