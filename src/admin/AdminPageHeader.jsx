import { Link } from "react-router-dom";

// Judul halaman admin: breadcrumb, judul Anton, subjudul, dan aksi di kanan.
const AdminPageHeader = ({ section, title, subtitle, children }) => (
  <>
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {/* Breadcrumb */}
        <nav className="text-xs uppercase tracking-widest text-zinc-500">
          <Link to="/admin" className="hover:text-black">
            <i className="ri-arrow-left-up-line ri-lg"></i> Admin
          </Link>
          <span className="mx-2">/</span>
          <span className="text-black">{section}</span>
        </nav>

        {/* Header */}
        <h1 className="mt-4 font-anton text-3xl uppercase leading-none md:text-5xl lg:text-6xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 text-xs text-zinc-600 md:text-sm">{subtitle}</p>
        )}
      </div>
      {children && (
        <div className="flex shrink-0 flex-wrap items-center gap-3 md:flex-nowrap">
          {children}
        </div>
      )}
    </div>

    <hr className="mt-6 border-zinc-300" />
  </>
);

export default AdminPageHeader;
