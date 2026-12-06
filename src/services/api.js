const API_URL = import.meta.env.VITE_API_URL;

async function request(path) {
  const res = await fetch(`${API_URL}${path}`);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? "Gagal memuat data");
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
