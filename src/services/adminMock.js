// Data contoh untuk halaman admin. Hanya dipakai saat USE_MOCK = true.
// Data tersimpan di memori: berubah saat kamu klik, kembali semula saat refresh.
import { calcTotals } from "../shared/pricing.js";

const HOUR = 3600 * 1000;
const ADMIN = { id: 1, name: "Admin" };
const SIZES = ["S", "M", "L", "XL"];

const PRODUCTS = [
  { name: "Eastern Home Jersey 26", price: 429000, color: "Black" },
  { name: "Eastern Away Jersey 26", price: 429000, color: "White" },
  { name: "Terrace Hoodie", price: 499000, color: "Black" },
  { name: "Matchday Scarf", price: 149000, color: "Grey", size: "-" },
  { name: "Club Heavyweight Tee", price: 249000, color: "Black" },
];

const CUSTOMERS = [
  [
    "Raka Pratama",
    "raka.p@mail.com",
    "081234567801",
    "Jl. Ijen No. 12, RT 03/RW 05",
    "Klojen",
    "Malang",
    "Jawa Timur",
    "65119",
  ],
  [
    "Dewi Lestari",
    "dewi.l@mail.com",
    "081234567802",
    "Jl. Soekarno Hatta No. 45",
    "Lowokwaru",
    "Malang",
    "Jawa Timur",
    "65141",
  ],
  [
    "Bagas Wicaksono",
    "bagas.w@mail.com",
    "081234567803",
    "Jl. Darmo Permai 8",
    "Sukomanunggal",
    "Surabaya",
    "Jawa Timur",
    "60187",
  ],
  [
    "Nadia Putri",
    "nadia.p@mail.com",
    "081234567804",
    "Jl. Kaliurang Km 7",
    "Ngaglik",
    "Sleman",
    "DI Yogyakarta",
    "55581",
  ],
  [
    "Fajar Ramadhan",
    "fajar.r@mail.com",
    "081234567805",
    "Jl. Dago No. 101",
    "Coblong",
    "Bandung",
    "Jawa Barat",
    "40135",
  ],
  [
    "Salsabila Ayu",
    "salsa.a@mail.com",
    "081234567806",
    "Jl. Gajah Mada No. 7",
    "Taman Sari",
    "Jakarta Barat",
    "DKI Jakarta",
    "11130",
  ],
  [
    "Dimas Anggara",
    "dimas.a@mail.com",
    "081234567807",
    "Jl. Pemuda No. 90",
    "Semarang Tengah",
    "Semarang",
    "Jawa Tengah",
    "50139",
  ],
  [
    "Rizky Maulana",
    "rizky.m@mail.com",
    "081234567808",
    "Jl. Diponegoro No. 3",
    "Denpasar Timur",
    "Denpasar",
    "Bali",
    "80232",
  ],
  [
    "Citra Kirana",
    "citra.k@mail.com",
    "081234567809",
    "Jl. Veteran No. 21",
    "Blimbing",
    "Malang",
    "Jawa Timur",
    "65126",
  ],
  [
    "Yoga Permana",
    "yoga.p@mail.com",
    "081234567810",
    "Jl. Ahmad Yani No. 66",
    "Gubeng",
    "Surabaya",
    "Jawa Timur",
    "60281",
  ],
  [
    "Aulia Rahma",
    "aulia.r@mail.com",
    "081234567811",
    "Jl. Cihampelas No. 15",
    "Cidadap",
    "Bandung",
    "Jawa Barat",
    "40131",
  ],
  [
    "Hendra Saputra",
    "hendra.s@mail.com",
    "081234567812",
    "Jl. Merdeka No. 4",
    "Tegalrejo",
    "Yogyakarta",
    "DI Yogyakarta",
    "55244",
  ],
  [
    "Maya Kusuma",
    "maya.k@mail.com",
    "081234567813",
    "Jl. Sudirman No. 30",
    "Setiabudi",
    "Jakarta Selatan",
    "DKI Jakarta",
    "12920",
  ],
  [
    "Arif Hidayat",
    "arif.h@mail.com",
    "081234567814",
    "Jl. Basuki Rahmat No. 18",
    "Genteng",
    "Surabaya",
    "Jawa Timur",
    "60275",
  ],
];

const DELIVERY = {
  regular: { id: "regular", title: "Regular", desc: "3-5 working days" },
  express: { id: "express", title: "Express", desc: "1-2 working days" },
};

const PAYMENTS = ["Jago", "Gopay", "QRIS"];

// [jam lalu, status, [[produk, qty], ...], pengiriman, kode diskon, pembatal]
const SPECS = [
  [2, "pending_payment", [[0, 1]], "regular", null],
  [
    6,
    "pending_payment",
    [
      [2, 1],
      [3, 1],
    ],
    "express",
    "EASTERN10",
  ],
  [19, "pending_payment", [[1, 2]], "regular", null],
  [5, "paid", [[4, 2]], "regular", null],
  [
    9,
    "paid",
    [
      [0, 1],
      [4, 1],
    ],
    "express",
    "EASTERN20",
  ],
  [14, "processing", [[2, 1]], "regular", null],
  [
    27,
    "processing",
    [
      [1, 1],
      [3, 2],
    ],
    "regular",
    "EASTERN10",
  ],
  [40, "shipped", [[0, 1]], "express", null],
  [55, "shipped", [[2, 2]], "regular", null],
  [110, "completed", [[1, 1]], "regular", null],
  [
    150,
    "completed",
    [
      [0, 2],
      [3, 1],
    ],
    "regular",
    "EASTERN10",
  ],
  [200, "completed", [[4, 1]], "express", null],
  [70, "cancelled", [[2, 1]], "regular", null, "system"],
  [90, "cancelled", [[0, 1]], "regular", null, "admin"],
];

const FLOW = ["pending_payment", "paid", "processing", "shipped", "completed"];
const GAP_HOURS = [0, 1, 3, 20, 72]; // jam sejak pesanan dibuat

const buildOrder = (spec, i) => {
  const [hoursAgo, status, lines, deliveryId, code, cancelledBy] = spec;
  const [name, email, phone, street, district, city, province, postal] =
    CUSTOMERS[i % CUSTOMERS.length];
  const createdMs = Date.now() - hoursAgo * HOUR;

  const items = lines.map(([p, qty], k) => {
    const prod = PRODUCTS[p];
    return {
      name: prod.name,
      image: "",
      size: prod.size ?? SIZES[(i + k) % SIZES.length],
      color: prod.color,
      qty,
      price: prod.price,
    };
  });
  const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
  const percent = code === "EASTERN20" ? 20 : code ? 10 : 0;
  const { discount, shipping, total } = calcTotals({
    subtotal,
    percent,
    deliveryId,
  });

  const history = [];
  if (status === "cancelled") {
    history.push({
      status: "pending_payment",
      at: new Date(createdMs).toISOString(),
      changedBy: null,
    });
    const afterH = cancelledBy === "admin" ? 6 : 24;
    history.push({
      status: "cancelled",
      at: new Date(createdMs + afterH * HOUR).toISOString(),
      changedBy: cancelledBy === "admin" ? ADMIN : null,
    });
  } else {
    FLOW.slice(0, FLOW.indexOf(status) + 1).forEach((s, k) => {
      history.push({
        status: s,
        at: new Date(createdMs + GAP_HOURS[k] * HOUR).toISOString(),
        changedBy: k === 0 ? null : ADMIN,
      });
    });
  }

  const hasShipped = FLOW.indexOf(status) >= 3;
  const d = new Date(createdMs);
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const pay = PAYMENTS[i % PAYMENTS.length];

  return {
    number: `EF-${ymd}-${10000 + i * 371}`,
    createdAt: new Date(createdMs).toISOString(),
    status,
    history,
    customer: { name, email, phone },
    address: { street, district, city, province, postal },
    note: i % 4 === 0 ? "Please pack it carefully, it is a gift." : "",
    delivery: DELIVERY[deliveryId],
    payment: pay,
    paymentId: pay.toLowerCase(),
    discountCode: code,
    items,
    subtotal,
    discount,
    shipping,
    total,
    courier: hasShipped ? "JNE" : null,
    trackingNumber: hasShipped ? `JNE00${48120 + i * 17}` : null,
  };
};

let orders = SPECS.map(buildOrder);

/* ---------- helpers ---------- */
const clone = (x) => JSON.parse(JSON.stringify(x));

const fail = (message, status = 400) => {
  const err = new Error(message);
  err.status = status;
  throw err;
};

const find = (number) =>
  orders.find((o) => o.number === number) ?? fail("Order not found.", 404);

// Perubahan yang diizinkan (cermin aturan yang nanti dipakai server)
const ALLOWED = {
  pending_payment: ["paid", "cancelled"],
  paid: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["completed"],
};

const STATUS_KEYS = [...FLOW, "cancelled"];

/* ---------- baca ---------- */
export function mockOrderSummary() {
  const pending = orders
    .filter((o) => o.status === "pending_payment")
    .map((o) => o.createdAt)
    .sort();
  return {
    awaitingPayment: pending.length,
    oldestAwaitingAt: pending[0] ?? null,
    toPack: orders.filter(
      (o) => o.status === "paid" || o.status === "processing",
    ).length,
  };
}

export function mockListOrders({ status, q, page = 1, pageSize = 10 } = {}) {
  const needle = (q ?? "").trim().toLowerCase();
  const filtered = [...orders]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .filter(
      (o) =>
        (!status || o.status === status) &&
        (!needle ||
          o.number.toLowerCase().includes(needle) ||
          o.customer.email.toLowerCase().includes(needle)),
    );

  const counts = { all: orders.length };
  STATUS_KEYS.forEach((s) => {
    counts[s] = orders.filter((o) => o.status === s).length;
  });

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const newToday = orders.filter(
    (o) => new Date(o.createdAt) >= startOfDay,
  ).length;

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * pageSize;

  return clone({
    items: filtered.slice(start, start + pageSize).map((o) => ({
      number: o.number,
      createdAt: o.createdAt,
      status: o.status,
      customer: { name: o.customer.name, email: o.customer.email },
      total: o.total,
      itemCount: o.items.reduce((s, it) => s + it.qty, 0),
    })),
    total: filtered.length,
    page: current,
    pageSize,
    counts,
    newToday,
  });
}

export function mockGetOrder(number) {
  return clone(find(number));
}

/* ---------- ubah ---------- */
export function mockUpdateOrderStatus(
  number,
  { status, courier, trackingNumber } = {},
) {
  const o = find(number);
  if (status === "cancelled") fail("Use the cancel action to cancel an order.");
  if (!ALLOWED[o.status]?.includes(status)) {
    fail(`This order cannot move from ${o.status} to ${status}.`, 409);
  }
  if (status === "shipped") {
    if (!courier?.trim() || !trackingNumber?.trim()) {
      fail("Courier and tracking number are required.", 422);
    }
    o.courier = courier.trim();
    o.trackingNumber = trackingNumber.trim();
  }
  o.status = status;
  o.history.push({ status, at: new Date().toISOString(), changedBy: ADMIN });
  return clone(o);
}

export function mockCancelOrder(number) {
  const o = find(number);
  if (!ALLOWED[o.status]?.includes("cancelled")) {
    fail("This order can no longer be cancelled.", 409);
  }
  o.status = "cancelled";
  o.history.push({
    status: "cancelled",
    at: new Date().toISOString(),
    changedBy: ADMIN,
  });
  return clone(o);
}

export function mockUpdateOrderShipping(
  number,
  { courier, trackingNumber } = {},
) {
  const o = find(number);
  if (o.status !== "shipped") {
    fail(
      "Shipping details can only be edited while the order is shipped.",
      409,
    );
  }
  if (!courier?.trim() || !trackingNumber?.trim()) {
    fail("Courier and tracking number are required.", 422);
  }
  o.courier = courier.trim();
  o.trackingNumber = trackingNumber.trim();
  return clone(o);
}

export function mockRecentSales(count = 5) {
  return [...orders]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, count)
    .map((o) => ({
      number: o.number,
      createdAt: o.createdAt,
      customerName: o.customer.name,
      itemName:
        o.items[0].name +
        (o.items.length > 1 ? ` +${o.items.length - 1} more` : ""),
      total: o.total,
      status: o.status,
    }));
}
