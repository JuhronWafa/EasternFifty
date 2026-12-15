import { useEffect, useState } from "react";
import * as api from "../services/api";

const KEY = "ef-discount";

const read = () => {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    return d && typeof d.code === "string" && Number.isFinite(d.percent)
      ? { code: d.code, percent: d.percent }
      : null;
  } catch {
    return null;
  }
};

const write = (d) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // abaikan
  }
};

export const clearDiscount = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // abaikan
  }
};

// Kode diskon yang sudah di-Apply: tahan refresh, dan diperiksa ulang ke server
export function useDiscount() {
  const [applied, setApplied] = useState(read);

  useEffect(() => {
    const saved = read();
    if (!saved) return;
    let cancelled = false;

    api
      .validateDiscount(saved.code)
      .then((fresh) => {
        // Lewati kalau sementara itu kodenya dilepas atau diganti
        if (cancelled || read()?.code !== saved.code) return;
        write(fresh);
        setApplied(fresh);
      })
      .catch((err) => {
        // Hanya hapus kalau server bilang kodenya tidak valid.
        // Gangguan jaringan atau batas permintaan tidak menghapus apa pun.
        if (cancelled || err.status !== 404) return;
        clearDiscount();
        setApplied(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const apply = (found) => {
    write(found);
    setApplied(found);
  };

  const remove = () => {
    clearDiscount();
    setApplied(null);
  };

  return { applied, apply, remove };
}