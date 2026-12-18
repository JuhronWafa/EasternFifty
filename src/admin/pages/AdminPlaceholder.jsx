import AdminPageHeader from "../AdminPageHeader";

// Halaman sementara untuk menu yang belum dikerjakan.
const AdminPlaceholder = ({
  section,
  title,
  subtitle,
  note = "This page is coming soon.",
}) => (
  <>
    <AdminPageHeader section={section} title={title} subtitle={subtitle} />
    <div className="mt-8 border border-zinc-200 bg-stone-50 p-8 text-center">
      <i
        aria-hidden
        className="ri-tools-line text-5xl leading-none text-zinc-300"
      ></i>
      <p className="mt-4 text-xs text-zinc-600 md:text-sm">{note}</p>
    </div>
  </>
);

export default AdminPlaceholder;
