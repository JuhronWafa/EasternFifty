const API_URL = import.meta.env.VITE_API_URL;

export async function request(path, { method = "GET", body } = {}) {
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

export const updateProfile = (data) =>
  request("/auth/me", { method: "PUT", body: data });

export const getAddresses = () => request("/addresses");

export const createAddress = (data) =>
  request("/addresses", { method: "POST", body: data });

export const updateAddress = (id, data) =>
  request(`/addresses/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: data,
  });

export const setDefaultAddress = (id) =>
  request(`/addresses/${encodeURIComponent(id)}/default`, { method: "PUT" });

export const deleteAddress = (id) =>
  request(`/addresses/${encodeURIComponent(id)}`, { method: "DELETE" });

export const getProvinces = () => request("/regions/provinces");

export const getRegencies = (provinceId) =>
  request(`/regions/provinces/${encodeURIComponent(provinceId)}/regencies`);

export const getDistricts = (regencyId) =>
  request(`/regions/regencies/${encodeURIComponent(regencyId)}/districts`);

export const validateDiscount = (code) =>
  request("/discounts/validate", { method: "POST", body: { code } });

export const createOrder = (data) =>
  request("/orders", { method: "POST", body: data });

export const trackOrder = ({ number, email }) =>
  request("/orders/track", { method: "POST", body: { number, email } });

export const getMyOrders = () => request("/orders");

export const getCart = () => request("/cart");

export const saveCart = (items) =>
  request("/cart", { method: "PUT", body: { items } });

export const forgotPassword = (email) =>
  request("/auth/forgot-password", { method: "POST", body: { email } });

export const resetPassword = ({ token, password }) =>
  request("/auth/reset-password", {
    method: "POST",
    body: { token, password },
  });

export const cancelMyOrder = (number) =>
  request(`/orders/${encodeURIComponent(number)}/cancel`, { method: "POST" });

export const getMyOrder = (number) =>
  request(`/orders/${encodeURIComponent(number)}`);
