const API_URL = import.meta.env.VITE_API_URL;

async function request(path, { method = "GET", body } = {}) {
  let res;

  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const error = new Error(
      "Tidak dapat terhubung ke server. Coba lagi nanti.",
    );
    error.status = 0;
    throw error;
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const error = new Error(data.message ?? "Gagal memuat data");
    error.status = res.status;
    throw error;
  }

  if (res.status === 204) return null;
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

export const registerUser = (data) =>
  request("/auth/register", { method: "POST", body: data });

export const loginUser = (data) =>
  request("/auth/login", { method: "POST", body: data });

export const logoutUser = () => request("/auth/logout", { method: "POST" });

export const getMe = () => request("/auth/me");
