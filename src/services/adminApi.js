// Lapisan data admin.
// Selama USE_MOCK = true semua fungsi mengembalikan data contoh.
// Saat backend admin siap: ubah USE_MOCK ke false (endpoint ada di kontrak).
import { request } from "./api";
import * as mock from "./adminMock";

export const USE_MOCK = true;

// Batas "stok menipis" (per ukuran). Samakan dengan batas "Only N left"
// di kartu produk pelanggan.
export const LOW_STOCK_LIMIT = 5;

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

// GET /admin/dashboard
export async function getDashboardSummary() {
  if (USE_MOCK) {
    await wait();
    return {
      ...mock.mockOrderSummary(),
      lowStockCount: 4,
      lowStockLimit: LOW_STOCK_LIMIT,
    };
  }
  return request("/admin/dashboard");
}

export async function listOrders({ status = "", q = "", page = 1, pageSize = 10 } = {}) {
  if (USE_MOCK) {
    await wait();
    return mock.mockListOrders({ status, q, page, pageSize });
  }
  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status) qs.set("status", status);
  if (q) qs.set("q", q);
  return request(`/admin/orders?${qs}`);
}

export async function getOrder(number) {
  if (USE_MOCK) {
    await wait(200);
    return mock.mockGetOrder(number);
  }
  return request(`/admin/orders/${encodeURIComponent(number)}`);
}

export async function updateOrderStatus(number, body) {
  if (USE_MOCK) {
    await wait(300);
    return mock.mockUpdateOrderStatus(number, body);
  }
  return request(`/admin/orders/${encodeURIComponent(number)}/status`, {
    method: "PUT",
    body,
  });
}

export async function cancelOrder(number) {
  if (USE_MOCK) {
    await wait(300);
    return mock.mockCancelOrder(number);
  }
  return request(`/admin/orders/${encodeURIComponent(number)}/cancel`, {
    method: "POST",
  });
}

export async function updateOrderShipping(number, body) {
  if (USE_MOCK) {
    await wait(300);
    return mock.mockUpdateOrderShipping(number, body);
  }
  return request(`/admin/orders/${encodeURIComponent(number)}/shipping`, {
    method: "PUT",
    body,
  });
}