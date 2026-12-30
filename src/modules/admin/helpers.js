import { db } from "../db.js";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const queryText = (value) => {
  if (value === undefined) return "";
  if (typeof value !== "string") throw new HttpError(400, "Invalid query.");
  return value.trim();
};

export const positiveInt = (value, fallback) => {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) {
    throw new HttpError(400, "Invalid page or pageSize.");
  }
  return n;
};

export const getLowStockLimit = async () => {
  const [rows] = await db.query(
    "SELECT setting_value FROM settings WHERE setting_key = 'low_stock_limit'",
  );
  return rows.length > 0 ? Number(rows[0].setting_value) : 5;
};

// Kolom JSON bisa datang sebagai array (MySQL) atau teks (MariaDB)
const asArray = (v) => {
  if (Array.isArray(v)) return v;
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

// Semua produk beserta stoknya. Cukup untuk katalog berukuran ratusan produk.
export async function loadCatalog(limit) {
  const [products] = await db.query(
    `SELECT p.id, p.name, p.slug, p.variant, p.badge, p.description,
            p.material, p.price, p.image_url, p.colors, p.sizes,
            p.is_active, p.created_at, c.name AS category
     FROM products p
     JOIN categories c ON c.id = p.category_id
     ORDER BY p.id`,
  );
  const [stockRows] = await db.query(
    "SELECT product_id, size, stock FROM product_stock",
  );
  const have = new Map(
    stockRows.map((s) => [`${s.product_id}|${s.size}`, Number(s.stock)]),
  );

  return products.map((p) => {
    const sizes = asArray(p.sizes);
    const keys = sizes.length > 0 ? sizes : ["-"];
    const stockBySize = Object.fromEntries(
      keys.map((k) => [k, have.get(`${p.id}|${k}`) ?? 0]),
    );
    const quantities = Object.values(stockBySize);
    const stock = quantities.reduce((a, b) => a + b, 0);
    const level =
      stock === 0 ? "out" : quantities.some((q) => q <= limit) ? "low" : "in";

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      variant: p.variant,
      badge: p.badge ?? "",
      description: p.description ?? "",
      material: p.material ?? "",
      price: p.price,
      image: p.image_url ?? "",
      colors: asArray(p.colors),
      sizes,
      category: p.category,
      active: Boolean(p.is_active),
      createdAt: p.created_at,
      stockBySize,
      stock,
      level,
    };
  });
}

// Baris (produk aktif, ukuran) yang stoknya <= batas, paling sedikit dulu
export const lowRows = (catalog, limit) =>
  catalog
    .filter((p) => p.active)
    .flatMap((p) =>
      Object.entries(p.stockBySize).map(([size, qty]) => ({
        productId: p.id,
        name: p.name,
        size,
        qty,
      })),
    )
    .filter((r) => r.qty <= limit)
    .sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name));
