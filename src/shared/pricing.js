// Aturan harga yang dipakai bersama:
// backend (menghitung pesanan) dan frontend (menampilkan ringkasan).
// Jangan diubah di satu sisi saja.

export const FREE_SHIPPING_FROM = 500000;
export const SHIPPING_FEE = 20000;
export const EXPRESS_FEE = 30000;

export const DELIVERY_METHODS = {
  regular: { id: "regular", title: "Regular", desc: "3-4 working days" },
  express: { id: "express", title: "Express", desc: "1-2 working days" },
};

export const PAYMENT_TITLES = { jago: "Jago", gopay: "Gopay", qris: "QRIS" };

// Ongkir Regular gratis kalau subtotal (sebelum diskon) mencapai batas
export const shippingFor = (deliveryId, subtotal) => {
  if (deliveryId === "express") return EXPRESS_FEE;
  return subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
};

export const discountFor = (subtotal, percent) =>
  Math.round((subtotal * percent) / 100);

export const calcTotals = ({ subtotal, percent = 0, deliveryId }) => {
  const discount = discountFor(subtotal, percent);
  const shipping = shippingFor(deliveryId, subtotal);
  return { subtotal, discount, shipping, total: subtotal - discount + shipping };
};