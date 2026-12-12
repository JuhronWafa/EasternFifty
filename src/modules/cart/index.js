import { Router } from "express";
import { db } from "../db.js";
import { requireAuth } from "../auth/index.js";

const MAX_LINES = 20;
const MAX_QTY = 10;

// Kolom JSON bisa datang sebagai array (MySQL) atau teks (MariaDB)
const asArray = (v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

// Bentuk yang sama dengan item di CartContext, dengan data produk terbaru
const loadCart = async (conn, userId) => {
  const [rows] = await conn.query(
    `SELECT c.product_id, c.size, c.qty,
            p.name, p.variant, p.price, p.image_url, p.sizes
     FROM cart_items c
     JOIN products p ON p.id = c.product_id AND p.is_active = 1
     WHERE c.user_id = ?
     ORDER BY c.id`,
    [userId],
  );
  return rows.map((r) => ({
    lineId: `${r.product_id}-${r.size}-${r.variant}`,
    id: r.product_id,
    name: r.name,
    price: Math.round(Number(r.price)),
    image: r.image_url,
    sizes: asArray(r.sizes),
    colors: [r.variant],
    size: r.size,
    color: r.variant,
    qty: r.qty,
  }));
};

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  res.json(await loadCart(db, req.user.id));
});

// Ganti seluruh keranjang akun dengan isi kiriman (produk, ukuran, jumlah).
// Baris yang tidak valid dibuang diam-diam: sinkronisasi tidak boleh gagal
// hanya karena satu produk sudah tidak dijual.
router.put("/", async (req, res) => {
  const raw = Array.isArray(req.body?.items)
    ? req.body.items.slice(0, MAX_LINES * 2)
    : [];

  const wanted = [];
  for (const it of raw) {
    const productId = Number(it?.productId);
    const qty = Number(it?.qty);
    if (!Number.isInteger(productId) || productId < 1) continue;
    if (!Number.isInteger(qty) || qty < 1) continue;
    const size = typeof it?.size === "string" ? it.size.trim() : "-";
    wanted.push({ productId, size: size || "-", qty: Math.min(qty, MAX_QTY) });
  }

  const ids = [...new Set(wanted.map((w) => w.productId))];
  let byId = new Map();
  if (ids.length > 0) {
    const [products] = await db.query(
      "SELECT id, sizes FROM products WHERE is_active = 1 AND id IN (?)",
      [ids],
    );
    byId = new Map(products.map((p) => [p.id, p]));
  }

  // Validasi ukuran, lalu gabungkan baris kembar (produk + ukuran sama)
  const merged = new Map();
  for (const w of wanted) {
    const p = byId.get(w.productId);
    if (!p) continue;
    const sizes = asArray(p.sizes);
    let size = w.size;
    if (sizes.length > 0) {
      if (!sizes.includes(size)) continue;
    } else {
      size = "-";
    }
    const key = `${w.productId}|${size}`;
    const prev = merged.get(key);
    merged.set(key, {
      productId: w.productId,
      size,
      qty: Math.min(MAX_QTY, (prev?.qty ?? 0) + w.qty),
    });
  }
  const lines = [...merged.values()].slice(0, MAX_LINES);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("DELETE FROM cart_items WHERE user_id = ?", [req.user.id]);
    if (lines.length > 0) {
      await conn.query(
        "INSERT INTO cart_items (user_id, product_id, size, qty) VALUES ?",
        [lines.map((l) => [req.user.id, l.productId, l.size, l.qty])],
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  res.json(await loadCart(db, req.user.id));
});

export default router;