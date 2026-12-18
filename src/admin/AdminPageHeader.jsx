// Judul halaman admin: breadcrumb kecil, judul Anton, subjudul, dan aksi di kanan.
const AdminPageHeader = ({ section, title, subtitle, children }) => (
  <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
    <div>
      <p className="text-[10px] font-medium uppercase tracking-widest text-zinc-500 md:text-xs">
        Admin / {section}
      </p>
      <h1 className="mt-3 font-anton text-3xl uppercase leading-none md:text-5xl lg:text-6xl">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-3 text-xs text-zinc-600 md:text-sm">{subtitle}</p>
      )}
    </div>
    {children && (
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    )}
  </div>
);

export default AdminPageHeader;
