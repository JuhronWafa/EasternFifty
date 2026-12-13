import { Router } from "express";
import { db } from "../db.js";

const router = Router();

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

const SELECT_PRODUCTS = `
  SELECT
    p.id, p.name, p.slug, p.variant, p.badge,
    COALESCE(p.description, c.description) AS description,
    p.material, p.price,
    p.image_url AS image,
    p.colors, p.sizes,
    c.name AS category, c.slug AS categorySlug
  FROM products p
  JOIN categories c ON c.id = p.category_id
  WHERE p.is_active = 1
`;

// Tambahkan stockBySize (per ukuran) dan stock (total) dari product_stock
const withStock = async (rows) => {
  if (rows.length === 0) return rows;

  const [stockRows] = await db.query(
    "SELECT product_id, size, stock FROM product_stock WHERE product_id IN (?)",
    [rows.map((r) => r.id)],
  );
  const byProduct = new Map();
  for (const s of stockRows) {
    if (!byProduct.has(s.product_id)) byProduct.set(s.product_id, {});
    byProduct.get(s.product_id)[s.size] = Number(s.stock);
  }

  return rows.map((r) => {
    const have = byProduct.get(r.id) ?? {};
    const sizes = asArray(r.sizes);
    const keys = sizes.length > 0 ? sizes : ["-"];
    const stockBySize = Object.fromEntries(keys.map((k) => [k, have[k] ?? 0]));
    const stock = Object.values(stockBySize).reduce((a, b) => a + b, 0);
    return { ...r, stockBySize, stock };
  });
};

router.get("/", async (req, res) => {
  const { category } = req.query;

  if (category !== undefined && typeof category !== "string") {
    return res.status(400).json({ message: "Parameter category tidak valid" });
  }

  let sql = SELECT_PRODUCTS;
  const params = [];

  if (category) {
    sql += " AND c.slug = ?";
    params.push(category);
  }

  sql += " ORDER BY p.id";

  const [rows] = await db.query(sql, params);
  res.json(await withStock(rows));
});

router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "ID produk tidak valid" });
  }

  const [rows] = await db.query(SELECT_PRODUCTS + " AND p.id = ?", [id]);

  if (rows.length === 0) {
    return res.status(404).json({ message: "Produk tidak ditemukan" });
  }

  const [product] = await withStock(rows);
  res.json(product);
});

export default router;