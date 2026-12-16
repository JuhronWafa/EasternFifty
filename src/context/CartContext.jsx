import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import { getCart, saveCart } from "../services/api";
import { clearDiscount } from "../hooks/useDiscount";

const CartContext = createContext(null);
const STORAGE_KEY = "ef-cart";
// Pemilik isi keranjang di browser: id akun, atau kosong kalau keranjang tamu
const OWNER_KEY = "ef-cart-owner";
const MAX_QTY = 10;

// Satu baris keranjang = kombinasi produk + size + warna
const makeLineId = (i) => `${i.id}-${i.size}-${i.color}`;

const readOwner = () => {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
};

const writeOwner = (id) => {
  try {
    if (id == null) localStorage.removeItem(OWNER_KEY);
    else localStorage.setItem(OWNER_KEY, String(id));
  } catch {
    // abaikan
  }
};

// Gabungkan beberapa daftar baris (produk + ukuran sama dijumlahkan)
// menjadi bentuk kiriman server: { productId, size, qty }
const mergeLines = (...lists) => {
  const map = new Map();
  for (const list of lists) {
    for (const i of list) {
      const key = `${i.id}|${i.size}`;
      const prev = map.get(key);
      map.set(key, {
        productId: i.id,
        size: i.size,
        qty: Math.min(MAX_QTY, (prev?.qty ?? 0) + i.qty),
      });
    }
  }
  return [...map.values()];
};

export const CartProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;

  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
    } catch {
      return [];
    }
  });
  // true kalau keranjang akun sudah dimuat dari server (baru boleh disimpan balik)
  const [ready, setReady] = useState(false);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const owner = useRef(undefined);
  if (owner.current === undefined) owner.current = readOwner();
  const syncedFor = useRef(null); // id akun yang keranjangnya sudah disinkronkan
  const skipSave = useRef(false);

  // Simpan salinan di browser setiap keranjang berubah
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // localStorage penuh / diblokir : abaikan
    }
  }, [items]);

  // Login / logout
  useEffect(() => {
    if (authLoading) return;

    // Tidak login. Kalau isi keranjang masih milik akun (logout, atau sesi
    // habis), kosongkan layar. Isinya tetap aman di database.
    if (!userId) {
      syncedFor.current = null;
      setReady(false);
      if (owner.current !== null) {
        owner.current = null;
        writeOwner(null);
        clearDiscount();
        setItems([]);
      }
      return;
    }

    if (syncedFor.current === userId) return;
    syncedFor.current = userId;
    setReady(false);

    (async () => {
      try {
        // Isi browser yang milik tamu digabung ke akun. Isi yang milik akun
        // (salinan lama) cukup diganti dengan data server.
        const guest = owner.current === null ? itemsRef.current : [];
        const server = await getCart();
        const result =
          guest.length > 0 ? await saveCart(mergeLines(server, guest)) : server;

        skipSave.current = true; // hasil dari server tidak perlu dikirim balik
        owner.current = String(userId);
        writeOwner(userId);
        setItems(result);
        setReady(true);
      } catch {
        // Server tidak terjangkau: keranjang tetap lokal, belum disimpan ke akun
        syncedFor.current = null;
      }
    })();
  }, [userId, authLoading]);

  // Simpan ke server setiap keranjang berubah (hanya kalau login)
  useEffect(() => {
    if (!userId || !ready) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    const timer = setTimeout(() => {
      saveCart(mergeLines(items)).catch(() => {
        // Gagal menyimpan: salinan di browser tetap ada
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [items, userId, ready]);

  // Dipanggil dari tombol Add to cart / Buy now
  const addItem = (product, { size, color, qty = 1 }) => {
    const lineId = makeLineId({ id: product.id, size, color });
    setItems((prev) => {
      const found = prev.find((i) => i.lineId === lineId);
      if (found) {
        return prev.map((i) =>
          i.lineId === lineId
            ? { ...i, qty: Math.min(MAX_QTY, i.qty + qty) }
            : i,
        );
      }
      return [
        ...prev,
        {
          lineId,
          id: product.id,
          name: product.name,
          price: product.price,
          image: product.image,
          sizes: product.sizes,
          colors: [color],
          size,
          color,
          qty,
        },
      ];
    });
  };

  const updateItem = (lineId, patch) =>
    setItems((prev) => {
      const next = prev.map((i) => {
        if (i.lineId !== lineId) return i;
        const u = { ...i, ...patch };
        return { ...u, lineId: makeLineId(u) };
      });
      // Gabungkan baris yang jadi kembar setelah ganti size/warna
      return next.reduce((acc, i) => {
        const dup = acc.find((x) => x.lineId === i.lineId);
        if (dup) dup.qty = Math.min(MAX_QTY, dup.qty + i.qty);
        else acc.push({ ...i });
        return acc;
      }, []);
    });

  const removeItem = (lineId) =>
    setItems((prev) => prev.filter((i) => i.lineId !== lineId));

  const clearCart = () => setItems([]);

  const count = items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <CartContext.Provider
      value={{ items, addItem, updateItem, removeItem, clearCart, count }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
};
