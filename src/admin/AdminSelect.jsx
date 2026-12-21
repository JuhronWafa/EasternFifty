// Dropdown bergaya admin. options = [{ value, label }]
const AdminSelect = ({ label, value, onChange, options }) => (
  <div className="relative">
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10.5 w-full appearance-none border border-zinc-300 bg-white pl-3 pr-9 text-xs text-black outline-none transition-colors focus:border-black md:text-sm"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
    <i
      aria-hidden
      className="ri-arrow-down-s-line pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-base leading-none text-zinc-500"
    ></i>
  </div>
);

export default AdminSelect;
