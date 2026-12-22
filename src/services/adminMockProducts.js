// Data contoh produk dan stok untuk halaman admin (hanya saat USE_MOCK = true).
// Data tersimpan di memori: berubah saat kamu klik, kembali semula saat refresh.
// stockBySize memakai kunci ukuran apa adanya. Produk tanpa ukuran memakai kunci "-".

export const products = [
  {
    id: 1,
    name: "Eastern Home Jersey 26",
    category: "Jerseys",
    price: 429000,
    image: "",
    active: true,
    stockBySize: { S: 24, M: 18, L: 12, XL: 9 },
  },
  {
    id: 2,
    name: "Eastern Away Jersey 26",
    category: "Jerseys",
    price: 429000,
    image: "",
    active: true,
    stockBySize: { S: 10, M: 3, L: 2, XL: 8 },
  },
  {
    id: 3,
    name: "Terrace Hoodie",
    category: "Hoodies",
    price: 499000,
    image: "",
    active: true,
    stockBySize: { S: 2, M: 3, L: 3, XL: 0 },
  },
  {
    id: 4,
    name: "Club Heavyweight Tee",
    category: "T-shirts",
    price: 249000,
    image: "",
    active: true,
    stockBySize: { S: 24, M: 3, L: 42, XL: 38, XXL: 35 },
  },
  {
    id: 5,
    name: "Touchline Shorts",
    category: "Shorts",
    price: 279000,
    image: "",
    active: true,
    stockBySize: { S: 20, M: 28, L: 24, XL: 14 },
  },
  {
    id: 6,
    name: "Matchday Scarf",
    category: "Accessories",
    price: 149000,
    image: "",
    active: true,
    stockBySize: { "-": 4 },
  },
  {
    id: 7,
    name: "Eastern Bucket Cap",
    category: "Accessories",
    price: 189000,
    image: "",
    active: true,
    stockBySize: { "-": 0 },
  },
  {
    id: 8,
    name: "Training Top",
    category: "Jerseys",
    price: 329000,
    image: "",
    active: true,
    stockBySize: { S: 15, M: 15, L: 10, XL: 7 },
  },
  {
    id: 9,
    name: "Matchday Quarter-zip",
    category: "Hoodies",
    price: 549000,
    image: "",
    active: false,
    stockBySize: { S: 10, M: 12, L: 11, XL: 8 },
  },
  {
    id: 10,
    name: "Crest Pin Badge",
    category: "Accessories",
    price: 59000,
    image: "",
    active: true,
    stockBySize: { "-": 120 },
  },
];

const fail = (message, status = 400) => {
  const err = new Error(message);
  err.status = status;
  throw err;
};

const totalOf = (p) => Object.values(p.stockBySize).reduce((s, q) => s + q, 0);

// in = aman, low = ada ukuran yang menipis, out = semua ukuran habis
const levelOf = (p, limit) =>
  totalOf(p) === 0
    ? "out"
    : Object.values(p.stockBySize).some((q) => q <= limit)
      ? "low"
      : "in";

const view = (p, limit) => ({
  id: p.id,
  name: p.name,
  category: p.category,
  price: p.price,
  image: p.image,
  active: p.active,
  stockBySize: { ...p.stockBySize },
  stock: totalOf(p),
  level: levelOf(p, limit),
});

// Baris (produk, ukuran) yang stoknya <= batas, hanya produk aktif
const lowRows = (limit) =>
  products
    .filter((p) => p.active)
    .flatMap((p) =>
      Object.entries(p.stockBySize).map(([size, qty]) => ({
        productId: p.id,
        name: p.name,
        size,
        qty,
      })),
    )
    .filter((r) => r.qty <= limit);

export function mockLowStockCount(limit = 5) {
  return lowRows(limit).length;
}

export function mockListStock(
  { q, category, level, page = 1, pageSize = 10 } = {},
  limit = 5,
) {
  const needle = (q ?? "").trim().toLowerCase();
  const filtered = products.filter(
    (p) =>
      (!needle || p.name.toLowerCase().includes(needle)) &&
      (!category || p.category === category) &&
      (!level || levelOf(p, limit) === level),
  );

  const active = products.filter((p) => p.active);
  const byCategory = {};
  active.forEach((p) => {
    byCategory[p.category] = (byCategory[p.category] ?? 0) + totalOf(p);
  });
  const categories = [...new Set(products.map((p) => p.category))]
    .map((name) => ({ name, units: byCategory[name] ?? 0 }))
    .sort((a, b) => b.units - a.units);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize).map((p) => view(p, limit)),
    total: filtered.length,
    page: current,
    pageSize,
    summary: {
      totalUnits: active.reduce((s, p) => s + totalOf(p), 0),
      lowStockCount: lowRows(limit).length,
      outOfStockCount: active.filter((p) => totalOf(p) === 0).length,
      stockValue: active.reduce((s, p) => s + p.price * totalOf(p), 0),
      lowStockLimit: limit,
    },
    categories,
    attention: lowRows(limit)
      .sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name))
      .slice(0, 6),
  };
}

export function mockUpdateStock(id, stockBySize, limit = 5) {
  const p =
    products.find((x) => x.id === Number(id)) ??
    fail("Product not found.", 404);
  const keys = Object.keys(p.stockBySize);
  const given = Object.keys(stockBySize ?? {});
  if (keys.length !== given.length || !keys.every((k) => k in stockBySize)) {
    fail("Sizes do not match this product.", 422);
  }
  if (
    !keys.every((k) => Number.isInteger(stockBySize[k]) && stockBySize[k] >= 0)
  ) {
    fail("Stock must be a whole number of 0 or more.", 422);
  }
  p.stockBySize = { ...stockBySize };
  return view(p, limit);
}
