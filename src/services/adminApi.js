// Lapisan data admin. Semua data berasal dari backend (rute /admin).
import { request } from "./api";

export const USE_MOCK = false;

// Batas "stok menipis" (per ukuran), mengikuti pengaturan di server
export let LOW_STOCK_LIMIT = 5;
export const setLowStockLimit = (n) => {
  LOW_STOCK_LIMIT = n;
};

// Lewati parameter yang kosong
const query = (params) =>
  new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== ""),
  ).toString();

const id = encodeURIComponent;

export async function getDashboardSummary() {
  const data = await request("/admin/dashboard");
  setLowStockLimit(data.lowStockLimit);
  return data;
}

/* ---------- Pesanan ---------- */
export const listOrders = ({
  status = "",
  q = "",
  page = 1,
  pageSize = 10,
} = {}) => request(`/admin/orders?${query({ status, q, page, pageSize })}`);

export const getOrder = (number) => request(`/admin/orders/${id(number)}`);

export const updateOrderStatus = (number, body) =>
  request(`/admin/orders/${id(number)}/status`, { method: "PUT", body });

export const cancelOrder = (number) =>
  request(`/admin/orders/${id(number)}/cancel`, { method: "POST" });

export const updateOrderShipping = (number, body) =>
  request(`/admin/orders/${id(number)}/shipping`, { method: "PUT", body });

/* ---------- Stok dan produk ---------- */
export const listStock = ({
  q = "",
  category = "",
  level = "",
  page = 1,
  pageSize = 10,
} = {}) =>
  request(`/admin/stock?${query({ q, category, level, page, pageSize })}`);

export const updateStock = (productId, stockBySize) =>
  request(`/admin/products/${id(productId)}/stock`, {
    method: "PUT",
    body: { stockBySize },
  });

export const listProducts = ({
  q = "",
  category = "",
  status = "",
  sort = "",
  page = 1,
  pageSize = 10,
} = {}) =>
  request(
    `/admin/products?${query({ q, category, status, sort, page, pageSize })}`,
  );

export const getProduct = (productId) =>
  request(`/admin/products/${id(productId)}`);

export const createProduct = (body) =>
  request("/admin/products", { method: "POST", body });

export const updateProduct = (productId, body) =>
  request(`/admin/products/${id(productId)}`, { method: "PUT", body });

/* ---------- Kode diskon ---------- */
export const listDiscounts = () => request("/admin/discounts");

export const createDiscount = (body) =>
  request("/admin/discounts", { method: "POST", body });

export const updateDiscount = (discountId, body) =>
  request(`/admin/discounts/${id(discountId)}`, { method: "PUT", body });

/* ---------- Pengaturan ---------- */
export const getSettings = () => request("/admin/settings");

export async function updateSettings(body) {
  const next = await request("/admin/settings", { method: "PUT", body });
  setLowStockLimit(next.operations.lowStockLimit);
  return next;
}

/* ---------- Overview ---------- */
export const getOverview = () => request("/admin/overview");

export const getRevenueSeries = (range) =>
  request(`/admin/revenue?range=${id(range)}`);