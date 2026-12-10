import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useProducts } from "../hooks/useProducts";
import ProductCard from "../components/ProductCard";

// const SIZES = ["S", "M", "L", "XL"];

const SORTS = [
  { value: "featured", label: "Featured" },
  { value: "low", label: "low to high" },
  { value: "high", label: "high to low" },
];

const toNumber = (price) => Number(String(price).replace(/[^0-9.]/g, ""));

function Shop() {
  const [category, setCategory] = useState("All Items");
  const [sort, setSort] = useState("featured");

  const { products, loading, error } = useProducts();

  const categories = useMemo(
    () => [
      "All Items",
      ...new Set(products.map((p) => p.category).filter(Boolean)),
    ],
    [products],
  );

    if (loading) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-sm text-zinc-500">Memuat produk...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
        <i
          aria-hidden
          className="ri-error-warning-line text-7xl leading-none text-zinc-300"
        ></i>
        <h1 className="mt-6 font-anton text-3xl capitalize leading-none md:text-5xl">
          Something went wrong
        </h1>
        <p role="alert" className="mt-3 text-xs text-red-600 md:text-sm">
          {error}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-8 bg-black px-8 py-4 text-xs font-medium uppercase text-white transition-colors hover:bg-zinc-800"
        >
          Try again
        </button>
      </main>
    );
  }

  const filtered = products.filter(
    (p) => category === "All Items" || p.category === category,
  );

  const sorted = [...filtered].sort((a, b) => {
    if (sort === "low") return toNumber(a.price) - toNumber(b.price);
    if (sort === "high") return toNumber(b.price) - toNumber(a.price);
    return 0;
  });

  return (
    <main className="px-6 py-6 md:px-10">
      {/* Breadcrumb */}
      <nav className="text-xs uppercase tracking-widest text-zinc-500">
        <Link to="/" className="hover:text-black">
          <i className="ri-arrow-left-up-line ri-lg"></i> Home
        </Link>
        <span className="mx-2">/</span>
        <span className="text-black">Shop</span>
      </nav>
      {/* Breadcrumb */}

      {/* Header */}
      <h1 className="mt-4 font-anton text-3xl uppercase leading-none md:text-5xl lg:text-6xl">
        The Eastern Archive.
      </h1>
      <p className="mt-2 text-xs md:text-sm text-zinc-600">
        Crafted from the eastern tip of Kediri. Everyday streetwear made to
        outlast trends.
      </p>
      {/* Header */}

      <hr className="mt-6 border-zinc-300" />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[200px_1fr] lg:gap-8">
        {/* Sidebar Filter */}
        <aside className="space-y-6">
          <div>
            <p className="text-[10px] font-medium uppercase text-zinc-500">
              Filter by
            </p>
            <ul className="mt-3 flex gap-2 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-visible">
              {categories.map((cat) => (
                <li key={cat} className="shrink-0">
                                    <button
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-current={category === cat ? "true" : undefined}
                    className={`flex w-full items-center justify-between whitespace-nowrap px-3 py-2 md:px-4 md:py-3 text-left text-xs transition-colors capitalize ${category === cat ? "bg-gray-500 text-white" : "hover:bg-zinc-200"}`}
                  >
                    {cat}
                    {category === cat && (
                      <i
                        aria-hidden
                        className="ri-arrow-right-up-line ri-lg hidden lg:inline"
                      ></i>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {/* Sidebar Filter */}
        </aside>

        {/* Card */}
        <div>
          <div className="flex font-medium items-center justify-between text-[10px] uppercase text-zinc-500">
            <p>{sorted.length} pieces</p>
            <label className="flex items-center gap-2">
              Sort:
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="bg-transparent uppercase text-black outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {sorted.map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
          </div>
        </div>
        {/* Card */}
      </div>

      {sorted.length === 0 ? (
        <p className="py-20 text-center text-sm text-zinc-500">
          tidak ada Produk yang cocok dengan filter ini.
        </p>
      ) : (
        <p className="mt-16 text-center text-[10px] uppercase font-medium text-zinc-500">
          You've seen all {sorted.length} pieces. Make them yours.
        </p>
      )}
    </main>
  );
}

export default Shop;
