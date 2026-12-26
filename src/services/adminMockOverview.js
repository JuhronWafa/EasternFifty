// Data contoh untuk halaman Overview (hanya saat USE_MOCK = true).
// Penjualan terbaru diambil dari pesanan contoh, jadi ikut berubah saat status diubah.
// Stok menipis diambil dari data stok contoh. Sisanya angka contoh tetap.
import { mockRecentSales } from "./adminMock";
import { mockListStock, products } from "./adminMockProducts";

// Angka acak yang selalu sama untuk indeks yang sama
const seed = (i) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

export function mockOverview(limit = 5) {
  const stock = mockListStock({ pageSize: 1 }, limit);
  return {
    totals: {
      revenue: 128430000,
      revenueChange: 12.4,
      orders: 284,
      ordersChange: 8.1,
      products: products.filter((p) => p.active).length,
      newProducts: 2,
      customers: 942,
      newCustomers: 36,
    },
    categories: [
      { name: "Jerseys", revenue: 52400000 },
      { name: "Hoodies", revenue: 31600000 },
      { name: "T-shirts", revenue: 24300000 },
      { name: "Shorts", revenue: 11200000 },
      { name: "Accessories", revenue: 8900000 },
    ],
    recentSales: mockRecentSales(5),
    lowStock: stock.attention.slice(0, 4),
  };
}

export function mockRevenueSeries(range = "12m") {
  const now = new Date();

  if (range === "12m") {
    const points = Array.from({ length: 12 }, (_, k) => {
      const i = 11 - k;
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      return {
        label: d.toLocaleDateString("en-GB", { month: "short" }),
        value: Math.round((60 + k * 5 + seed(k + 1) * 12) * 1e6),
      };
    });
    return { range, points };
  }

  const days = range === "7d" ? 7 : 30;
  const points = Array.from({ length: days }, (_, k) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - k));
    return {
      label:
        range === "7d"
          ? d.toLocaleDateString("en-GB", { weekday: "short" })
          : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      value: Math.round((3 + seed(k + 20) * 3) * 1e6),
    };
  });
  return { range, points };
}