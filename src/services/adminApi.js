// Lapisan data admin.
// Selama USE_MOCK = true semua fungsi mengembalikan data contoh.
// Saat backend admin siap: ubah USE_MOCK ke false (endpoint ada di kontrak).
import { request } from "./api";
import * as mock from "./adminMock";
import * as mockProducts from "./adminMockProducts";
import * as mockCatalog from "./adminMockCatalog";
import * as mockDiscounts from "./adminMockDiscounts";
import * as mockSettings from "./adminMockSettings";
import * as mockOverview from "./adminMockOverview";

export const USE_MOCK = true;
const MOCK_ORDERS = false;
const MOCK_CATALOG = false;
const MOCK_DISCOUNTS = false;
const MOCK_SETTINGS = false;

// Batas "stok menipis" (per ukuran). Samakan dengan batas "Only N left"
// di kartu produk pelanggan.
export let LOW_STOCK_LIMIT = 5;
export const setLowStockLimit = (n) => {
  LOW_STOCK_LIMIT = n;
};

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

// GET /admin/dashboard
export async function getDashboardSummary() {
  if (MOCK_ORDERS) {
    await wait();
    return {
      ...mock.mockOrderSummary(),
      lowStockCount: mockProducts.mockLowStockCount(LOW_STOCK_LIMIT),
      lowStockLimit: LOW_STOCK_LIMIT,
    };
  }
  const data = await request("/admin/dashboard");
  setLowStockLimit(data.lowStockLimit);
  return data;
}

export async function listOrders({
  status = "",
  q = "",
  page = 1,
  pageSize = 10,
} = {}) {
  if (MOCK_ORDERS) {
    await wait();
    return mock.mockListOrders({ status, q, page, pageSize });
  }
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (status) qs.set("status", status);
  if (q) qs.set("q", q);
  return request(`/admin/orders?${qs}`);
}

export async function getOrder(number) {
  if (MOCK_ORDERS) {
    await wait(200);
    return mock.mockGetOrder(number);
  }
  return request(`/admin/orders/${encodeURIComponent(number)}`);
}

export async function updateOrderStatus(number, body) {
  if (MOCK_ORDERS) {
    await wait(300);
    return mock.mockUpdateOrderStatus(number, body);
  }
  return request(`/admin/orders/${encodeURIComponent(number)}/status`, {
    method: "PUT",
    body,
  });
}

export async function cancelOrder(number) {
  if (MOCK_ORDERS) {
    await wait(300);
    return mock.mockCancelOrder(number);
  }
  return request(`/admin/orders/${encodeURIComponent(number)}/cancel`, {
    method: "POST",
  });
}

export async function updateOrderShipping(number, body) {
  if (MOCK_ORDERS) {
    await wait(300);
    return mock.mockUpdateOrderShipping(number, body);
  }
  return request(`/admin/orders/${encodeURIComponent(number)}/shipping`, {
    method: "PUT",
    body,
  });
}

export async function listStock({
  q = "",
  category = "",
  level = "",
  page = 1,
  pageSize = 10,
} = {}) {
  if (MOCK_CATALOG) {
    await wait();
    return mockProducts.mockListStock(
      { q, category, level, page, pageSize },
      LOW_STOCK_LIMIT,
    );
  }
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (q) qs.set("q", q);
  if (category) qs.set("category", category);
  if (level) qs.set("level", level);
  return request(`/admin/stock?${qs}`);
}

export async function updateStock(productId, stockBySize) {
  if (MOCK_CATALOG) {
    await wait(300);
    return mockProducts.mockUpdateStock(
      productId,
      stockBySize,
      LOW_STOCK_LIMIT,
    );
  }
  return request(`/admin/products/${encodeURIComponent(productId)}/stock`, {
    method: "PUT",
    body: { stockBySize },
  });
}

export async function listProducts({
  q = "",
  category = "",
  status = "",
  sort = "",
  page = 1,
  pageSize = 10,
} = {}) {
  if (MOCK_CATALOG) {
    await wait();
    return mockCatalog.mockListProducts(
      { q, category, status, sort, page, pageSize },
      LOW_STOCK_LIMIT,
    );
  }
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (q) qs.set("q", q);
  if (category) qs.set("category", category);
  if (status) qs.set("status", status);
  if (sort) qs.set("sort", sort);
  return request(`/admin/products?${qs}`);
}

export async function getProduct(id) {
  if (MOCK_CATALOG) {
    await wait(200);
    return mockCatalog.mockGetProduct(id, LOW_STOCK_LIMIT);
  }
  return request(`/admin/products/${encodeURIComponent(id)}`);
}

export async function createProduct(data) {
  if (MOCK_CATALOG) {
    await wait(300);
    return mockCatalog.mockCreateProduct(data, LOW_STOCK_LIMIT);
  }
  return request("/admin/products", { method: "POST", body: data });
}

export async function updateProduct(id, data) {
  if (MOCK_CATALOG) {
    await wait(300);
    return mockCatalog.mockUpdateProduct(id, data, LOW_STOCK_LIMIT);
  }
  return request(`/admin/products/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: data,
  });
}

export async function listDiscounts() {
  if (MOCK_DISCOUNTS) {
    await wait();
    return mockDiscounts.mockListDiscounts();
  }
  return request("/admin/discounts");
}

export async function createDiscount(data) {
  if (MOCK_DISCOUNTS) {
    await wait(300);
    return mockDiscounts.mockCreateDiscount(data);
  }
  return request("/admin/discounts", { method: "POST", body: data });
}

export async function updateDiscount(id, data) {
  if (MOCK_DISCOUNTS) {
    await wait(300);
    return mockDiscounts.mockUpdateDiscount(id, data);
  }
  return request(`/admin/discounts/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: data,
  });
}

export async function getSettings() {
  if (MOCK_SETTINGS) {
    await wait();
    return mockSettings.mockGetSettings();
  }
  return request("/admin/settings");
}

export async function updateSettings(data) {
  if (MOCK_SETTINGS) {
    await wait(300);
    const next = mockSettings.mockUpdateSettings(data);
    setLowStockLimit(next.operations.lowStockLimit);
    return next;
  }
  const next = await request("/admin/settings", { method: "PUT", body: data });
  setLowStockLimit(next.operations.lowStockLimit);
  return next;
}

export async function getOverview() {
  if (USE_MOCK) {
    await wait();
    return mockOverview.mockOverview(LOW_STOCK_LIMIT);
  }
  return request("/admin/overview");
}

export async function getRevenueSeries(range) {
  if (USE_MOCK) {
    await wait(250);
    return mockOverview.mockRevenueSeries(range);
  }
  return request(`/admin/revenue?range=${encodeURIComponent(range)}`);
}
