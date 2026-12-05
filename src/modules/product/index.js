import { Router } from "express";
import { db } from "../db.js";

const router = Router();

const SELECT_PRODUCTS = `
  SELECT
    p.id, p.name, p.slug, p.variant, p.badge,
    COALESCE(p.description, c.description) AS description,
    p.material, p.price,
    p.image_url AS image,
    p.colors, p.sizes, p.stock,
    c.name AS category, c.slug AS categorySlug
  FROM products p
  JOIN categories c ON c.id = p.category_id
  WHERE p.is_active = 1
`;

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
  res.json(rows);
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

  res.json(rows[0]);
});

export default router;
