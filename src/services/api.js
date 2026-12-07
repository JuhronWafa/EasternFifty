const API_URL = import.meta.env.VITE_API_URL;

async function request(path) {
  let res;

  try {
    res = await fetch(`${API_URL}${path}`);
  } catch {
    const error = new Error("Tidak dapat terhubung ke server. Coba lagi nanti.");
    error.status = 0;
    throw error;
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const error = new Error(body.message ?? "Gagal memuat data");
    error.status = res.status;
    throw error;
  }

  return res.json();
}

export const getProducts = (category) =>
  request(
    category
      ? `/products?category=${encodeURIComponent(category)}`
      : "/products",
  );

export const getProduct = (id) =>
  request(`/products/${encodeURIComponent(id)}`);