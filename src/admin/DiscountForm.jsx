import { useState } from "react";
import * as adminApi from "../services/adminApi";
import { fmtDate } from "./orderStatus";

const labelCls =
  "text-[10px] font-medium uppercase tracking-wide text-zinc-500";
const fieldCls =
  "mt-2 w-full border border-zinc-300 bg-white px-3 py-2.5 text-xs text-black outline-none transition-colors placeholder:text-zinc-400 focus:border-black disabled:bg-zinc-100 disabled:text-zinc-500 md:text-sm";

// ISO jadi "YYYY-MM-DD" untuk kolom tanggal
const toDateInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// id = "new" untuk kode baru. item = kode yang diedit (dari daftar).
const DiscountForm = ({ id, item, onBack, onSaved }) => {
  const isNew = id === "new";
  const [code, setCode] = useState(item?.code ?? "");
  const [percent, setPercent] = useState(item ? String(item.percent) : "");
  const [active, setActive] = useState(item?.active ?? true);
  const [expires, setExpires] = useState(toDateInput(item?.expiresAt));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (isNew && !/^[A-Z0-9]{3,20}$/.test(code)) {
      er.code = "Use 3 to 20 letters or numbers.";
    }
    const n = Number(percent);
    if (!/^\d{1,3}$/.test(percent) || n < 1 || n > 100) {
      er.percent = "Enter a whole number from 1 to 100.";
    }
    setErrors(er);
    const first = Object.keys(er)[0];
    if (first) {
      document.getElementById(`df-${first}`)?.focus();
      return;
    }

    setSaving(true);
    setFormError("");
    setSaved(false);
    try {
      if (isNew) {
        const created = await adminApi.createDiscount({
          code,
          percent: n,
          active,
          expiresAt: expires || null,
        });
        onSaved(created, true);
      } else {
        const updated = await adminApi.updateDiscount(id, {
          percent: n,
          active,
          expiresAt: expires || null,
        });
        setSaved(true);
        onSaved(updated, false);
      }
    } catch (err) {
      const msg =
        err.status === 0
          ? "Cannot reach the server. Please try again later."
          : err.message;
      if (err.status === 409) setErrors({ code: msg });
      else setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-zinc-200 bg-stone-50 p-5 md:p-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1 text-[10px] font-medium uppercase hover:opacity-60 md:text-xs xl:hidden"
      >
        <i
          aria-hidden
          className="ri-arrow-left-up-line text-sm leading-none"
        ></i>
        Back to discounts
      </button>

      <h2 className="font-anton text-2xl uppercase leading-none">
        {isNew ? "Add new code" : "Edit code"}
      </h2>

      {!isNew && item && (
        <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
          Used in {item.usedCount} {item.usedCount === 1 ? "order" : "orders"} ·
          created {fmtDate(item.createdAt)}
        </p>
      )}

      <form onSubmit={submit} noValidate className="mt-5 grid gap-4">
        <div>
          <label htmlFor="df-code" className={labelCls}>
            Code
          </label>
          <input
            id="df-code"
            value={code}
            disabled={!isNew || saving}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
              setErrors((er) => ({ ...er, code: undefined }));
              setFormError("");
            }}
            maxLength={20}
            placeholder="e.g. EASTERN15"
            autoComplete="off"
            className={`${fieldCls} uppercase placeholder:normal-case`}
          />
          {errors.code ? (
            <p
              role="alert"
              className="mt-1 text-[10px] text-red-600 md:text-xs"
            >
              {errors.code}
            </p>
          ) : (
            <p className="mt-1 text-[10px] text-zinc-500">
              {isNew
                ? "Letters and numbers only. The code cannot be changed later."
                : "The code cannot be changed. Add a new code instead."}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="df-percent" className={labelCls}>
            Discount (%)
          </label>
          <input
            id="df-percent"
            inputMode="numeric"
            value={percent}
            disabled={saving}
            onChange={(e) => {
              setPercent(e.target.value.replace(/\D/g, "").slice(0, 3));
              setErrors((er) => ({ ...er, percent: undefined }));
              setSaved(false);
              setFormError("");
            }}
            placeholder="10"
            className={fieldCls}
          />
          {errors.percent ? (
            <p
              role="alert"
              className="mt-1 text-[10px] text-red-600 md:text-xs"
            >
              {errors.percent}
            </p>
          ) : (
            !isNew && (
              <p className="mt-1 text-[10px] text-zinc-500">
                Changes only apply to new orders.
              </p>
            )
          )}
        </div>

        <div>
          <label htmlFor="df-expires" className={labelCls}>
            Expires on
          </label>
          <input
            id="df-expires"
            type="date"
            value={expires}
            disabled={saving}
            onChange={(e) => {
              setExpires(e.target.value);
              setSaved(false);
              setFormError("");
            }}
            className={fieldCls}
          />
          <p className="mt-1 text-[10px] text-zinc-500">
            Optional. The code works until the end of this day. Leave empty for
            no expiry.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-zinc-200 pt-4">
          <div>
            <p className="text-xs font-medium">Active</p>
            <p className="mt-0.5 text-[10px] text-zinc-500">
              Turn off to stop customers from using this code.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label="Active"
            disabled={saving}
            onClick={() => {
              setActive((a) => !a);
              setSaved(false);
            }}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${active ? "bg-gray-500" : "bg-zinc-300"}`}
          >
            <span
              aria-hidden
              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${active ? "translate-x-5" : "translate-x-0"}`}
            ></span>
          </button>
        </div>

        {formError && (
          <p role="alert" className="text-[10px] text-red-600 md:text-xs">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="bg-gray-500 px-6 py-3.5 text-[10px] font-medium uppercase text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 md:text-xs"
          >
            {saving ? "Saving..." : isNew ? "Save code" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={onBack}
            disabled={saving}
            className="border border-zinc-300 bg-white px-6 py-3.5 text-[10px] font-medium uppercase transition-colors hover:bg-zinc-200 disabled:opacity-50 md:text-xs"
          >
            {isNew ? "Cancel" : "Close"}
          </button>
          {saved && (
            <p role="status" className="text-[10px] text-green-600 md:text-xs">
              Changes saved.
            </p>
          )}
        </div>
      </form>
    </div>
  );
};

export default DiscountForm;
