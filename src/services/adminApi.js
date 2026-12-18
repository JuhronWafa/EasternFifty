// Lapisan data admin.
// Selama USE_MOCK = true semua fungsi mengembalikan data contoh.
// Saat backend admin siap: ubah USE_MOCK ke false (endpoint ada di kontrak).
import { request } from "./api";

export const USE_MOCK = true;

// Batas "stok menipis" (per ukuran). Samakan dengan batas "Only N left"
// di kartu produk pelanggan.
export const LOW_STOCK_LIMIT = 5;

const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();

// GET /admin/dashboard
export async function getDashboardSummary() {
  if (USE_MOCK) {
    await wait();
    return {
      awaitingPayment: 3,
      oldestAwaitingAt: hoursAgo(5),
      toPack: 5,
      lowStockCount: 4,
      lowStockLimit: LOW_STOCK_LIMIT,
    };
  }
  return request("/admin/dashboard");
}
