// Data contoh kode diskon untuk halaman admin (hanya saat USE_MOCK = true).
// Data tersimpan di memori: berubah saat kamu klik, kembali semula saat refresh.

const daysAgo = (d) =>
  new Date(Date.now() - d * 24 * 3600 * 1000).toISOString();

let discounts = [
  {
    id: 1,
    code: "EASTERN10",
    percent: 10,
    active: true,
    usedCount: 5,
    createdAt: daysAgo(60),
  },
  {
    id: 2,
    code: "EASTERN20",
    percent: 20,
    active: true,
    usedCount: 2,
    createdAt: daysAgo(45),
  },
  {
    id: 3,
    code: "WELCOME5",
    percent: 5,
    active: false,
    usedCount: 0,
    createdAt: daysAgo(10),
  },
];
let nextId = 4;

const fail = (message, status = 400) => {
  const err = new Error(message);
  err.status = status;
  throw err;
};

const clone = (x) => JSON.parse(JSON.stringify(x));

const checkPercent = (percent) => {
  if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
    fail("Discount must be a whole number from 1 to 100.", 422);
  }
};

export function mockListDiscounts() {
  return clone({ items: [...discounts].sort((a, b) => b.id - a.id) });
}

export function mockCreateDiscount({ code, percent, active } = {}) {
  const c = String(code ?? "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{3,20}$/.test(c)) {
    fail("Code must be 3 to 20 letters or numbers.", 422);
  }
  checkPercent(percent);
  if (discounts.some((d) => d.code === c)) {
    fail("This code already exists.", 409);
  }
  const item = {
    id: nextId++,
    code: c,
    percent,
    active: Boolean(active),
    usedCount: 0,
    createdAt: new Date().toISOString(),
  };
  discounts.push(item);
  return clone(item);
}

// Kode tidak bisa diubah setelah dibuat, hanya persen dan status aktif
export function mockUpdateDiscount(id, { percent, active } = {}) {
  const item =
    discounts.find((d) => d.id === Number(id)) ??
    fail("Discount not found.", 404);
  checkPercent(percent);
  item.percent = percent;
  item.active = Boolean(active);
  return clone(item);
}
