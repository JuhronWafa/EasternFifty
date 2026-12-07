import { useEffect, useState } from "react";
import { getProduct, getProducts } from "../services/api";

export function useProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getProducts()
      .then((data) => {
        if (!cancelled) setProducts(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { products, loading, error };
}

export function useProduct(id) {
  const [result, setResult] = useState({
    id: null,
    product: null,
    error: "",
    status: null,
  });

  useEffect(() => {
    let cancelled = false;

    getProduct(id)
      .then((data) => {
        if (!cancelled)
          setResult({ id, product: data, error: "", status: 200 });
      })
      .catch((err) => {
        if (!cancelled)
          setResult({
            id,
            product: null,
            error: err.message,
            status: err.status ?? 0,
          });
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Hasil yang tersimpan belum untuk id ini = masih memuat
  const loading = result.id !== id;

  return {
    product: loading ? null : result.product,
    loading,
    error: loading ? "" : result.error,
    status: loading ? null : result.status,
  };
}