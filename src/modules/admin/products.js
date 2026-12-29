import { Router } from "express";
import { db } from "../db.js";
import {
  HttpError,
  queryText,
  positiveInt,
  getLowStockLimit,
  loadCatalog,
  lowRows,
} from "./helpers.js";

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const SORTERS = {
  "": (a, b) => b.createdAt - a.createdAt || b.id - a.id,
  name: (a, b) => a.name.localeCompare(b.name),
  price_asc: (a, b) => a.price - b.price || a.id - b.id,
  price_desc: (a, b) => b.price - a.price || a.id - b.id,
};

const paginate = (list, query) => {
  const pageSize = Math.min(positiveInt(query.pageSize, 10), 100);
  const last = Math.max(1, Math.ceil(list.length / pageSize));
  const page = Math.min(positiveInt(query.page, 1), last);
  return {
    items: list.slice((page - 1) * pageSize, page * pageSize),
    total: list.length,
    page,
    pageSize,
  };
};

const stockItem = (p) => ({
  id: p.id,
  name: p.name,
  category: p.category,
  price: p.price,
  image: p.image,
  active: p.active,
  stockBySize: p.stockBySize,
  stock: p.stock,
  level: p.level,
});

const fullProduct = ({ createdAt, ...rest }) => rest;

const toId = (value) => {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new HttpError(404, "Product not found.");
  }
  return id;
};

async function findProduct(id) {
  const catalog = await loadCatalog(await getLowStockLimit());
  const product = catalog.find((p) => p.id === id);
  if (!product) throw new HttpError(404, "Product not found.");
  return product;
}

const categoryNames = async () => {
  const [rows] = await db.query("SELECT name FROM categories ORDER BY name");
  return rows.map((r) => r.name);
};

/* ---------- validasi ---------- */
const invalid = (message) => {
  throw new HttpError(422, message);
};

const textField = (value, label, max) => {
  if (value !== undefined && value !== null && typeof value !== "string") {
    invalid(`${label} is invalid.`);
  }
  const text = (value ?? "").trim();
  if (text.length > max) invalid(`${label} is too long (max ${max}).`);
  return text;
};

async function cleanProduct(body, exceptId = 0) {
  const name = textField(body.name, "Name", 150);
  if (name.length < 3) invalid("Product name must be at least 3 characters.");

  const { price, colors, active } = body;
  if (!Number.isInteger(price) || price < 1 || price > 1_000_000_000) {
    invalid("Price must be a whole number of rupiah.");
  }
  if (
    !Array.isArray(colors) ||
    colors.length > 10 ||
    !colors.every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c))
  ) {
    invalid("Colors must be hex codes like #111111.");
  }
  if (typeof active !== "boolean") invalid("Active must be true or false.");

  const [[category]] = await db.query(
    "SELECT id FROM categories WHERE name = ?",
    [textField(body.category, "Category", 100)],
  );
  if (!category) invalid("Unknown category.");

  const [same] = await db.query(
    "SELECT id FROM products WHERE name = ? AND id <> ?",
    [name, exceptId],
  );
  if (same.length > 0) {
    throw new HttpError(409, "A product with this name already exists.");
  }

  return {
    category_id: category.id,
    name,
    variant: textField(body.variant, "Variant", 100),
    badge: textField(body.badge, "Badge", 30) || null,
    // Kosong = NULL, supaya toko memakai deskripsi kategori
    description: textField(body.description, "Description", 5000) || null,
    material: textField(body.material, "Material", 1000) || null,
    price,
    image_url: textField(body.image, "Image", 255) || null,
    colors: JSON.stringify(colors),
    is_active: active ? 1 : 0,
  };
}

// Kunci stockBySize harus sama persis dengan ukuran produk
function cleanStock(stockBySize, sizes) {
  const keys = sizes.length > 0 ? sizes : ["-"];
  if (
    !stockBySize ||
    typeof stockBySize !== "object" ||
    Object.keys(stockBySize).length !== keys.length ||
    !keys.every((k) => Object.hasOwn(stockBySize, k))
  ) {
    invalid("Sizes do not match this product.");
  }
  if (
    !keys.every(
      (k) =>
        Number.isInteger(stockBySize[k]) &&
        stockBySize[k] >= 0 &&
        stockBySize[k] <= 1_000_000,
    )
  ) {
    invalid("Stock must be a whole number of 0 or more.");
  }
  // Urutan sama dengan reserveStock supaya tidak deadlock
  return [...keys]
    .sort((a, b) => a.localeCompare(b))
    .map((k) => [k, stockBySize[k]]);
}

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "product";

async function uniqueSlug(conn, name) {
  const base = slugify(name).slice(0, 140);
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const [rows] = await conn.query("SELECT id FROM products WHERE slug = ?", [
      slug,
    ]);
    if (rows.length === 0) return slug;
  }
}

async function withTransaction(fn) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    if (err.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "A product with this name already exists.");
    }
    throw err;
  } finally {
    conn.release();
  }
}

/* ---------- rute ---------- */
const router = Router();

router.get("/stock", async (req, res) => {
  const q = queryText(req.query.q).toLowerCase();
  const category = queryText(req.query.category);
  const level = queryText(req.query.level);
  if (level && !["in", "low", "out"].includes(level)) {
    throw new HttpError(400, "Unknown level.");
  }

  const limit = await getLowStockLimit();
  const catalog = await loadCatalog(limit);
  const active = catalog.filter((p) => p.active);
  const low = lowRows(catalog, limit);

  const filtered = catalog.filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q)) &&
      (!category || p.category === category) &&
      (!level || p.level === level),
  );
  const page = paginate(filtered, req.query);

  const categories = (await categoryNames())
    .map((name) => ({
      name,
      units: active
        .filter((p) => p.category === name)
        .reduce((s, p) => s + p.stock, 0),
    }))
    .sort((a, b) => b.units - a.units);

  res.json({
    ...page,
    items: page.items.map(stockItem),
    summary: {
      totalUnits: active.reduce((s, p) => s + p.stock, 0),
      lowStockCount: low.length,
      outOfStockCount: active.filter((p) => p.stock === 0).length,
      stockValue: active.reduce((s, p) => s + p.price * p.stock, 0),
      lowStockLimit: limit,
    },
    categories,
    attention: low.slice(0, 6),
  });
});

router.put("/products/:id/stock", async (req, res) => {
  const id = toId(req.params.id);
  const product = await findProduct(id);
  const entries = cleanStock(req.body?.stockBySize, product.sizes);

  await withTransaction(async (conn) => {
    for (const [size, stock] of entries) {
      await conn.query(
        `INSERT INTO product_stock (product_id, size, stock) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE stock = VALUES(stock)`,
        [id, size, stock],
      );
    }
  });

  res.json(stockItem(await findProduct(id)));
});

router.get("/products", async (req, res) => {
  const q = queryText(req.query.q).toLowerCase();
  const category = queryText(req.query.category);
  const status = queryText(req.query.status);
  const sort = queryText(req.query.sort);
  if (status && !["active", "inactive"].includes(status)) {
    throw new HttpError(400, "Unknown status.");
  }
  if (!Object.hasOwn(SORTERS, sort)) {
    throw new HttpError(400, "Unknown sort.");
  }

  const catalog = await loadCatalog(await getLowStockLimit());
  const filtered = catalog
    .filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q)) &&
        (!category || p.category === category) &&
        (!status || p.active === (status === "active")),
    )
    .sort(SORTERS[sort]);
  const page = paginate(filtered, req.query);
  const names = await categoryNames();
  const rank = (s) =>
    SIZE_ORDER.includes(s) ? SIZE_ORDER.indexOf(s) : SIZE_ORDER.length;

  res.json({
    ...page,
    items: page.items.map(({ stockBySize, ...p }) => stockItem(p)),
    counts: {
      all: catalog.length,
      categories: names.map((name) => ({
        name,
        count: catalog.filter((p) => p.category === name).length,
      })),
    },
    options: {
      categories: names,
      sizes: [...new Set(catalog.flatMap((p) => p.sizes))].sort(
        (a, b) => rank(a) - rank(b) || a.localeCompare(b),
      ),
    },
  });
});

router.get("/products/:id", async (req, res) => {
  res.json(fullProduct(await findProduct(toId(req.params.id))));
});

router.post("/products", async (req, res) => {
  const body = req.body ?? {};
  const data = await cleanProduct(body);

  if (
    !Array.isArray(body.sizes) ||
    body.sizes.length > 20 ||
    !body.sizes.every(
      (s) =>
        typeof s === "string" &&
        s === s.trim() &&
        s.length >= 1 &&
        s.length <= 10 &&
        s !== "-",
    ) ||
    new Set(body.sizes.map((s) => s.toLowerCase())).size !== body.sizes.length
  ) {
    invalid("Sizes are invalid.");
  }
  const entries = cleanStock(body.stockBySize, body.sizes);

  const id = await withTransaction(async (conn) => {
    const [result] = await conn.query("INSERT INTO products SET ?", [
      {
        ...data,
        sizes: JSON.stringify(body.sizes),
        slug: await uniqueSlug(conn, data.name),
      },
    ]);
    await conn.query(
      "INSERT INTO product_stock (product_id, size, stock) VALUES ?",
      [entries.map(([size, stock]) => [result.insertId, size, stock])],
    );
    return result.insertId;
  });

  res.status(201).json(fullProduct(await findProduct(id)));
});

// Slug sengaja tidak berubah saat nama diganti, supaya tautan tetap sama
router.put("/products/:id", async (req, res) => {
  const id = toId(req.params.id);
  await findProduct(id);
  const data = await cleanProduct(req.body ?? {}, id);
  await db.query("UPDATE products SET ? WHERE id = ?", [data, id]);
  res.json(fullProduct(await findProduct(id)));
});

export default router;