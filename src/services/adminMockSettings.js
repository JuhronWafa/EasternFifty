// Data contoh pengaturan toko untuk halaman admin (hanya saat USE_MOCK = true).
// Tersimpan di memori: berubah saat disimpan, kembali semula saat refresh.

let settings = {
  store: {
    name: "Eastern Fifty",
    supportEmail: "help@easternfifty.test",
    whatsappNumber: "6281234567890",
    address: "Jl. Contoh No. 1, Malang, Jawa Timur",
  },
  operations: {
    lowStockLimit: 5,
  },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8\d{7,11}$/;

const fail = (message, status = 422) => {
  const err = new Error(message);
  err.status = status;
  throw err;
};

const clone = (x) => JSON.parse(JSON.stringify(x));

export function mockGetSettings() {
  return clone(settings);
}

// data boleh berisi salah satu atau kedua bagian: { store?, operations? }
export function mockUpdateSettings(data = {}) {
  const next = clone(settings);

  if (data.store) {
    const s = data.store;
    const name = String(s.name ?? "").trim();
    const email = String(s.supportEmail ?? "").trim();
    const wa = String(s.whatsappNumber ?? "").replace(/[\s-]/g, "");
    if (name.length < 2) fail("Store name is required.");
    if (!EMAIL_RE.test(email)) fail("Support email is not valid.");
    if (!PHONE_RE.test(wa)) fail("WhatsApp number is not valid.");
    next.store = {
      name,
      supportEmail: email,
      whatsappNumber: wa,
      address: String(s.address ?? "").trim(),
    };
  }

  if (data.operations) {
    const n = data.operations.lowStockLimit;
    if (!Number.isInteger(n) || n < 0 || n > 100) {
      fail("Low stock limit must be a whole number from 0 to 100.");
    }
    next.operations = { lowStockLimit: n };
  }

  settings = next;
  return clone(settings);
}