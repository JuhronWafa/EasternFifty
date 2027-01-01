import { useEffect, useState } from "react";
import { WHATSAPP_NUMBER } from "../data/payment";
import { request } from "../services/api";

let pending; // diambil sekali saja per kunjungan

// Nomor WhatsApp toko. Kalau server gagal, pakai nomor di payment.js
export function useWhatsapp() {
  const [number, setNumber] = useState(WHATSAPP_NUMBER);

  useEffect(() => {
    let ignore = false;
    pending ??= request("/store").catch(() => {
      pending = undefined;
      return null;
    });
    pending.then((store) => {
      if (!ignore && store?.whatsappNumber) setNumber(store.whatsappNumber);
    });
    return () => {
      ignore = true;
    };
  }, []);

  return number;
}