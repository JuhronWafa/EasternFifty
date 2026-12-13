import { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { formatRupiah } from "../utils/format";
import { useProduct } from "../hooks/useProducts";
import { useCart } from "../context/CartContext";

function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { product: item, loading, error: loadError, status } = useProduct(id);

  const [size, setSize] = useState(null);
  const [qty, setQty] = useState(1);
  const [openMaterial, setOpenMaterial] = useState(false);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState({ active: false, x: 50, y: 50 });
  const [added, setAdded] = useState(false);

  const canHover =
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const resetZoom = () => setZoom({ active: false, x: 50, y: 50 });

  const handleMove = (e) => {
    if (!canHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoom({ active: true, x, y });
  };

  if (loading) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-sm text-zinc-500">Memuat produk...</p>
      </main>
    );
  }

  if (!item) {
    const notFound = status === 400 || status === 404;

    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
        <i
          aria-hidden
          className={`${notFound ? "ri-search-line" : "ri-error-warning-line"} text-7xl leading-none text-zinc-300`}
        ></i>
        <h1 className="mt-6 font-anton text-3xl capitalize leading-none md:text-5xl">
          {notFound ? "Product not found" : "Something went wrong"}
        </h1>
        <p
          role="alert"
          className={`mt-3 text-xs md:text-sm ${notFound ? "text-zinc-600" : "text-red-600"}`}
        >
          {loadError || "Let's find something else for you."}
        </p>
        <Link
          to="/shop"
          className="mt-8 bg-black px-8 py-4 text-xs font-medium uppercase text-white transition-colors hover:bg-zinc-800"
        >
          Back to shop
        </Link>
      </main>
    );
  }

  const needsSize = item.sizes?.length > 0;

  const stockBySize = item.stockBySize ?? {};
  const totalStock = item.stock ?? 0;
  // Stok untuk pilihan sekarang; null = ukuran belum dipilih
  const chosenStock = needsSize
    ? size
      ? (stockBySize[size] ?? 0)
      : null
    : (stockBySize["-"] ?? 0);
  const soldOut = chosenStock === null ? totalStock <= 0 : chosenStock <= 0;
  const maxQty = Math.max(1, Math.min(10, chosenStock ?? 10));
  const lowStock = !soldOut && chosenStock !== null && chosenStock <= 5;

  const validate = () => {
    if (needsSize && !size) {
      setError("Pilih ukuran dulu.");
      return false;
    }
    setError("");
    return true;
  };

  const addToCart = () => {
    addItem(item, {
      size: size ?? "-",
      color: item.variant,
      qty,
    });
  };

  const handleAddToCart = () => {
    if (!validate()) return;
    addToCart();
    setAdded(true);
    setTimeout(() => setAdded(false), 3000);
  };

  const handleBuyNow = () => {
    if (!validate()) return;
    addToCart();
    navigate("/cart");
  };

  return (
    <main className="px-6 py-6 md:px-10">
      {/* Breadcrumb */}
      <nav className="text-xs uppercase tracking-widest text-zinc-500">
        <Link to="/shop" className="hover:text-black">
          <i className="ri-arrow-left-up-line ri-lg"></i> Shop
        </Link>
        <span className="mx-2">/</span>
        <span className="text-black">Product Detail</span>
      </nav>
      {/* Breadcrumb */}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[0.7fr_1fr] lg:gap-16">
        {/* Gambar */}
        <div
          className="group relative aspect-4/5 overflow-hidden bg-stone-200 lg:cursor-zoom-in"
          onMouseMove={handleMove}
          onMouseLeave={resetZoom}
          onBlur={resetZoom}
        >
          <img
            src={item.image}
            alt={item.name}
            className="h-full w-full object-contain transition-transform duration-200 ease-out"
            style={{
              transform: zoom.active ? "scale(1.5)" : "scale(1)",
              transformOrigin: `${zoom.x}% ${zoom.y}%`,
            }}
          />
          {item.badge && (
            <span className="absolute left-3 top-3 bg-zinc-100 px-3 py-1.5 text-[10px] uppercase">
              {item.badge}
            </span>
          )}
        </div>
        {/* Gambar */}

        {/* Info */}
        <div>
          <h1 className="font-anton text-3xl uppercase leading-tight md:text-5xl lg:text-6xl">
            {item.name}
          </h1>
          <p className="mt-2 text-xs md:text-sm uppercase text-zinc-600">
            {item.category} in {item.variant}
          </p>
          <p className="mt-6 text-lg md:text-xl lg:text-2xl text-black">
            {formatRupiah(item.price)}
          </p>

          {/* Product Detail */}
          <div className="mt-8">
            <h2 className="text-xs md:text-sm font-semibold uppercase tracking-wide text-black">
              Product details
            </h2>
            <p className="mt-3 text-xs md:text-sm leading-relaxed text-zinc-600">
              {item.description ?? "Everyday staples, matchday mentality."}
            </p>
          </div>
          {/* Product Detail */}

          {/* Material */}
          <div className="mt-6 border-y border-zinc-200">
            <button
              type="button"
              onClick={() => setOpenMaterial(!openMaterial)}
              className="flex w-full items-center justify-between py-4 text-xs md:text-sm font-semibold uppercase"
            >
              Material
              <i
                className={`ri-arrow-down-s-line transition-transform duration-300 ${openMaterial ? "rotate-180" : ""}`}
              ></i>
            </button>

            <div
              aria-hidden={!openMaterial}
              className={`grid transition-all duration-300 ease-in-out ${openMaterial ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="overflow-hidden">
                <p className="pb-4 text-xs md:text-sm text-zinc-600">
                  {item.material ?? "100% cotton. Machine wash cold."}
                </p>
              </div>
            </div>
          </div>
          {/* Material */}

          {/* Variant */}
          <div className="mt-6">
            <div className="flex items-center gap-3">
              <p className="text-xs md:text-sm">
                <span className="font-semibold">Variant : </span>
                <span className="text-zinc-600">{item.variant}</span>
              </p>

              <div className="flex gap-1.5">
                {item.colors?.map((color) => (
                  <span
                    key={color}
                    className="h-3 w-3"
                    style={{ background: color }}
                  ></span>
                ))}
              </div>
            </div>

            <div className="mt-4 w-25 text-center">
              <img
                src={item.image}
                alt={item.variant}
                className="h-25 w-25 object-contain"
              />
              <p className="mt-1 text-[10px] md:text-xs">{item.variant}</p>
            </div>
          </div>
          {/* Variant */}

          {/* Select Size */}
          {needsSize && (
            <div className="mt-6">
              <p className="text-xs md:text-sm font-semibold ">Select Size</p>
              <div className="mt-3 flex gap-2">
                {item.sizes.map((s) => {
                  const out = (stockBySize[s] ?? 0) <= 0;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={out}
                      title={out ? "Out of stock" : undefined}
                      onClick={() => {
                        setSize(s);
                        setError("");
                        setQty((q) =>
                          Math.min(q, Math.max(1, stockBySize[s] ?? 1)),
                        );
                      }}
                      className={`relative h-10 min-w-10 overflow-hidden border px-3 text-[10px] md:text-xs transition-colors font-semibold ${
                        out
                          ? "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400"
                          : size === s
                            ? "border-gray-500 bg-gray-500 text-white"
                            : "border-zinc-300 hover:border-black bg-white"
                      }`}
                    >
                      {s}
                      {out && (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              "linear-gradient(to top left, transparent calc(50% - 1px), #f87171 calc(50% - 1px), #f87171 calc(50% + 1px), transparent calc(50% + 1px))",
                          }}
                        ></span>
                      )}
                    </button>
                  );
                })}
              </div>
              {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
            </div>
          )}
          {/* Select Size */}

          {/* Stock */}
          <div className="mt-6 flex items-center justify-between text-xs md:text-sm">
            <span className="font-semibold">Stock</span>
            <span
              className={`text-[10px] font-semibold md:text-xs ${
                soldOut
                  ? "text-red-600"
                  : lowStock
                    ? "text-yellow-600"
                    : "text-green-600"
              }`}
            >
              {soldOut
                ? "Out of stock"
                : chosenStock === null
                  ? "In Stock"
                  : chosenStock <= 5
                    ? `Only ${chosenStock} left`
                    : "In Stock"}
            </span>
          </div>
          {/* Stock */}

          {/* Quantity */}
          <div className="mt-6">
            <p className="text-xs md:text-sm font-semibold">Quantity</p>
            <div className="mt-3 flex items-center gap-4">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="h-9 w-9 border bg-white border-zinc-300 hover:border-black"
              >
                -
              </button>
              <span className="w-6 text-[10px] md:text-xs text-center font-semibold">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                className="h-9 w-9 border bg-white border-zinc-300 hover:border-black"
              >
                +
              </button>
            </div>
          </div>
          {/* Quantity */}

          {/* Tombol */}
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={soldOut}
              className="flex items-center justify-between bg-gray-500 px-5 py-4 text-[10px] md:text-xs font-semibold uppercase text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {soldOut ? "Out of stock" : "Add to cart"}{" "}
              <i className="ri-arrow-right-line ri-lg"></i>
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={soldOut}
              className="border bg-white border-zinc-300 px-5 py-4 text-[10px] md:text-xs font-semibold uppercase transition-colors hover:border-black/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Buy now
            </button>
          </div>
          {added && (
            <p className="mt-3 text-xs text-green-600">
              Ditambahkan ke keranjang.{" "}
              <Link to="/cart">
                Lihat keranjang <i className="ri-arrow-right-up-line ri-lg"></i>
              </Link>
            </p>
          )}
          {/* Tombol */}
        </div>
        {/* Info */}
      </div>
    </main>
  );
}

export default ProductDetail;
