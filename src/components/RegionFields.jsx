import { useEffect, useState } from "react";
import { getDistricts, getProvinces, getRegencies } from "../services/api";

// Fungsi di luar komponen supaya identitasnya tetap (tidak memicu efek berulang)
const fetchProvinces = () => getProvinces();
const fetchRegencies = (provinceId) => getRegencies(provinceId);
const fetchDistricts = (regencyId) => getDistricts(regencyId);

// Memuat daftar untuk satu tingkat. Hasil dikunci ke `key` supaya daftar
// milik pilihan sebelumnya tidak sempat terlihat saat pilihan induk berubah.
function useList(key, fetcher, retry) {
  const [state, setState] = useState({ key: null, list: [], error: "" });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;

    fetcher(key)
      .then((list) => {
        if (!cancelled) setState({ key, list, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setState({ key, list: [], error: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, [key, fetcher, retry]);

  const ready = Boolean(key) && state.key === key;
  return {
    list: ready ? state.list : [],
    loading: Boolean(key) && !ready,
    error: ready ? state.error : "",
  };
}

export const SelectField = ({
  id,
  label,
  value,
  onChange,
  disabled,
  error,
  placeholder,
  options,
  labelCls,
  fieldCls,
}) => (
  <div>
    <label htmlFor={id} className={labelCls}>
      {label}
    </label>
    <div className="relative mt-2">
      <select
        id={id}
        name={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${fieldCls} appearance-none pr-10 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-400 ${error ? "border-red-600" : ""}`}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      <i
        aria-hidden
        className="ri-arrow-down-s-line pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-lg leading-none text-zinc-500"
      ></i>
    </div>
    {error && (
      <p
        id={`${id}-error`}
        role="alert"
        className="mt-1 text-[10px] md:text-xs text-red-600"
      >
        {error}
      </p>
    )}
  </div>
);

// Dropdown berjenjang: provinsi -> kota/kabupaten -> kecamatan, plus kode pos.
// Dipakai di grid dua kolom milik form induk (mengembalikan empat sel grid).
//
// value    : { districtId, postal }
// onChange : (patch) => ... ; patch bisa berisi
//            districtId, province, city, district, postal
// errors   : { province, city, districtId, postal }
const RegionFields = ({ value, onChange, errors = {}, labelCls, fieldCls }) => {
  // Hilangkan mt-2 dari kelas input, karena jarak diatur di komponen ini
  const field = fieldCls.replace(/\bmt-2\b\s*/, "").trim();

  const [provinceId, setProvinceId] = useState(() =>
    value.districtId ? value.districtId.split(".")[0] : "",
  );
  const [regencyId, setRegencyId] = useState(() =>
    value.districtId ? value.districtId.split(".").slice(0, 2).join(".") : "",
  );
  const [retry, setRetry] = useState(0);

  const provinces = useList("all", fetchProvinces, retry);
  const regencies = useList(provinceId, fetchRegencies, retry);
  const districts = useList(regencyId, fetchDistricts, retry);

  const loadError = provinces.error || regencies.error || districts.error;
  const selected = districts.list.find((d) => d.id === value.districtId);
  const postalCodes = selected?.postalCodes ?? [];

  const pickProvince = (e) => {
    const id = e.target.value;
    setProvinceId(id);
    setRegencyId("");
    onChange({
      province: provinces.list.find((p) => p.id === id)?.name ?? "",
      city: "",
      district: "",
      districtId: "",
      postal: "",
    });
  };

  const pickRegency = (e) => {
    const id = e.target.value;
    setRegencyId(id);
    onChange({
      city: regencies.list.find((r) => r.id === id)?.name ?? "",
      district: "",
      districtId: "",
      postal: "",
    });
  };

  const pickDistrict = (e) => {
    const d = districts.list.find((x) => x.id === e.target.value);
    onChange({
      districtId: d?.id ?? "",
      district: d?.name ?? "",
      // Kode pos yang paling umum di kecamatan itu; pembeli boleh mengubahnya
      postal: d?.postalCodes[0] ?? "",
    });
  };

  return (
    <>
      <SelectField
        id="province"
        label="Province"
        value={provinceId}
        onChange={pickProvince}
        disabled={provinces.loading}
        error={errors.province}
        placeholder={provinces.loading ? "Loading..." : "Select province"}
        options={provinces.list}
        labelCls={labelCls}
        fieldCls={field}
      />
      <SelectField
        id="city"
        label="City / Regency"
        value={regencyId}
        onChange={pickRegency}
        disabled={!provinceId || regencies.loading}
        error={errors.city}
        placeholder={regencies.loading ? "Loading..." : "Select city / regency"}
        options={regencies.list}
        labelCls={labelCls}
        fieldCls={field}
      />
      <SelectField
        id="districtId"
        label="District"
        value={value.districtId || ""}
        onChange={pickDistrict}
        disabled={!regencyId || districts.loading}
        error={errors.districtId}
        placeholder={districts.loading ? "Loading..." : "Select district"}
        options={districts.list}
        labelCls={labelCls}
        fieldCls={field}
      />

      <div>
        <label htmlFor="postal" className={labelCls}>
          Postal code
        </label>
        <input
          id="postal"
          name="postal"
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          placeholder="64294"
          value={value.postal}
          onChange={(e) =>
            onChange({ postal: e.target.value.replace(/\D/g, "").slice(0, 5) })
          }
          aria-invalid={!!errors.postal}
          aria-describedby={errors.postal ? "postal-error" : undefined}
          className={`${field} mt-2 ${errors.postal ? "border-red-600" : ""}`}
        />
        {errors.postal && (
          <p
            id="postal-error"
            role="alert"
            className="mt-1 text-[10px] md:text-xs text-red-600"
          >
            {errors.postal}
          </p>
        )}
        {postalCodes.length > 1 && (
          <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
            Several postal codes in this district:{" "}
            {postalCodes.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChange({ postal: code })}
                className={`mr-2 underline-offset-4 hover:underline ${value.postal === code ? "font-semibold text-black" : ""}`}
              >
                {code}
              </button>
            ))}
          </p>
        )}
      </div>

      {loadError && (
        <p
          role="alert"
          className="text-[10px] text-red-600 sm:col-span-2 md:text-xs"
        >
          Could not load the region list.{" "}
          <button
            type="button"
            onClick={() => setRetry((n) => n + 1)}
            className="font-medium uppercase underline-offset-4 hover:underline"
          >
            Try again
          </button>
        </p>
      )}
    </>
  );
};

export default RegionFields;
