// Data contoh katalog produk (nama, harga, deskripsi, dll) untuk halaman admin.
// Memakai daftar produk yang sama dengan adminMockProducts, jadi stok di halaman
// Inventory dan produk di halaman Products selalu sinkron.
import { products } from "./adminMockProducts";

const SIZE_ORDER = ["S", "M", "L", "XL", "XXL"];

const DETAILS = new Map([
  [
    1,
    {
      variant: "Home kit",
      badge: "New",
      material: "100% recycled polyester",
      colors: ["Black"],
      description:
        "The home shirt for the 26 season. Lightweight, breathable and cut for matchday.",
    },
  ],
  [
    2,
    {
      variant: "Away kit",
      badge: "",
      material: "100% recycled polyester",
      colors: ["White"],
      description:
        "The away shirt for the 26 season in a clean white colourway.",
    },
  ],
  [
    3,
    {
      variant: "",
      badge: "",
      material: "80% cotton, 20% polyester fleece",
      colors: ["Black", "Grey"],
      description:
        "Heavy fleece hoodie with a brushed inside for cold terraces.",
    },
  ],
  [
    4,
    {
      variant: "",
      badge: "Best seller",
      material: "100% combed cotton",
      colors: ["Black", "White"],
      description: "Heavyweight everyday tee with a relaxed, boxy fit.",
    },
  ],
  [
    5,
    {
      variant: "",
      badge: "",
      material: "100% polyester",
      colors: ["Black"],
      description:
        "Light training shorts with an elastic waist and side pockets.",
    },
  ],
  [
    6,
    {
      variant: "",
      badge: "",
      material: "100% acrylic",
      colors: ["Grey"],
      description: "Knitted matchday scarf with the club crest.",
    },
  ],
  [
    7,
    {
      variant: "",
      badge: "",
      material: "100% cotton twill",
      colors: ["Black"],
      description: "Soft bucket cap with an embroidered crest.",
    },
  ],
  [
    8,
    {
      variant: "",
      badge: "",
      material: "100% polyester",
      colors: ["Black", "Grey"],
      description: "Quick-dry training top for warm-ups and weekday sessions.",
    },
  ],
  [
    9,
    {
      variant: "",
      badge: "Coming soon",
      material: "90% cotton, 10% polyester",
      colors: ["Black"],
      description: "Quarter-zip pullover, not yet released.",
    },
  ],
  [
    10,
    {
      variant: "",
      badge: "",
      material: "Zinc alloy",
      colors: ["Gold"],
      description: "Enamel crest pin badge.",
    },
  ],
]);

let nextId = 11;

const fail = (message, status = 400) => {
  const err = new Error(message);
  err.status = status;
  throw err;
};

const slugify = (s) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const totalOf = (p) => Object.values(p.stockBySize).reduce((s, q) => s + q, 0);

const levelOf = (p, limit) =>
  totalOf(p) === 0
    ? "out"
    : Object.values(p.stockBySize).some((q) => q <= limit)
      ? "low"
      : "in";

const sizesOf = (p) => Object.keys(p.stockBySize).filter((k) => k !== "-");

const full = (p, limit) => {
  const d = DETAILS.get(p.id) ?? {};
  return {
    id: p.id,
    name: p.name,
    slug: slugify(p.name),
    variant: d.variant ?? "",
    badge: d.badge ?? "",
    description: d.description ?? "",
    material: d.material ?? "",
    price: p.price,
    image: p.image,
    colors: [...(d.colors ?? [])],
    sizes: sizesOf(p),
    category: p.category,
    active: p.active,
    stockBySize: { ...p.stockBySize },
    stock: totalOf(p),
    level: levelOf(p, limit),
  };
};

const find = (id) =>
  products.find((p) => p.id === Number(id)) ?? fail("Product not found.", 404);

// Periksa dan rapikan isian dari form
const clean = (data, exceptId = null) => {
  const name = String(data?.name ?? "").trim();
  const category = String(data?.category ?? "").trim();
  if (name.length < 3) fail("Product name must be at least 3 characters.", 422);
  if (!category) fail("Category is required.", 422);
  if (!Number.isInteger(data.price) || data.price < 1) {
    fail("Price must be a whole number of rupiah.", 422);
  }
  if (
    products.some(
      (p) => p.id !== exceptId && p.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    fail("A product with this name already exists.", 409);
  }
  return {
    name,
    category,
    price: data.price,
    variant: String(data.variant ?? "").trim(),
    badge: String(data.badge ?? "").trim(),
    description: String(data.description ?? "").trim(),
    material: String(data.material ?? "").trim(),
    image: String(data.image ?? "").trim(),
    colors: Array.isArray(data.colors)
      ? data.colors.map((c) => String(c).trim()).filter(Boolean)
      : [],
    active: Boolean(data.active),
  };
};

export function mockListProducts(
  { q, category, status, sort, page = 1, pageSize = 10 } = {},
  limit = 5,
) {
  const needle = (q ?? "").trim().toLowerCase();
  let list = products.filter(
    (p) =>
      (!needle || p.name.toLowerCase().includes(needle)) &&
      (!category || p.category === category) &&
      (!status || (status === "active" ? p.active : !p.active)),
  );

  const sorters = {
    name: (a, b) => a.name.localeCompare(b.name),
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
  };
  list = [...list].sort(sorters[sort] ?? ((a, b) => b.id - a.id));

  const names = [...new Set(products.map((p) => p.category))].sort();
  const sizes = [...new Set(products.flatMap(sizesOf))].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const pages = Math.max(1, Math.ceil(list.length / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * pageSize;

  return {
    items: list.slice(start, start + pageSize).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price: p.price,
      image: p.image,
      active: p.active,
      stock: totalOf(p),
      level: levelOf(p, limit),
    })),
    total: list.length,
    page: current,
    pageSize,
    counts: {
      all: products.length,
      categories: names.map((name) => ({
        name,
        count: products.filter((p) => p.category === name).length,
      })),
    },
    options: { categories: names, sizes },
  };
}

export function mockGetProduct(id, limit = 5) {
  return full(find(id), limit);
}

export function mockCreateProduct(data, limit = 5) {
  const base = clean(data);
  const sizes = Array.isArray(data.sizes) ? data.sizes : [];
  const keys = sizes.length ? sizes : ["-"];
  const given = Object.keys(data.stockBySize ?? {});
  if (
    keys.length !== given.length ||
    !keys.every((k) => k in data.stockBySize)
  ) {
    fail("Stock must be given for every size.", 422);
  }
  if (
    !keys.every(
      (k) => Number.isInteger(data.stockBySize[k]) && data.stockBySize[k] >= 0,
    )
  ) {
    fail("Stock must be a whole number of 0 or more.", 422);
  }

  const p = {
    id: nextId++,
    name: base.name,
    category: base.category,
    price: base.price,
    image: base.image,
    active: base.active,
    stockBySize: { ...data.stockBySize },
  };
  products.push(p);
  DETAILS.set(p.id, {
    variant: base.variant,
    badge: base.badge,
    description: base.description,
    material: base.material,
    colors: base.colors,
  });
  return full(p, limit);
}

// Ukuran dan stok tidak diubah di sini (stok diatur di halaman Inventory)
export function mockUpdateProduct(id, data, limit = 5) {
  const p = find(id);
  const base = clean(data, p.id);
  p.name = base.name;
  p.category = base.category;
  p.price = base.price;
  p.image = base.image;
  p.active = base.active;
  DETAILS.set(p.id, {
    variant: base.variant,
    badge: base.badge,
    description: base.description,
    material: base.material,
    colors: base.colors,
  });
  return full(p, limit);
}
