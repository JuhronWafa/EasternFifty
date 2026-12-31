import { useState } from "react";
import * as api from "../services/api";

const btn =
  "w-full px-5 py-4 text-center text-[10px] font-medium uppercase transition-colors disabled:opacity-50 md:text-xs";

// Tombol batal untuk pesanan yang belum dibayar, konfirmasi di dalam kotak
const CancelOrder = ({ number, onCancelled }) => {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const cancel = async () => {
    setBusy(true);
    setError("");
    try {
      onCancelled(await api.cancelMyOrder(number));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 p-6 bg-zinc-200 md:p-8">
      <p className="text-xs font-semibold uppercase">
        {confirming ? "Cancel this order?" : "Need to cancel?"}
      </p>
      <p className="mt-2 text-[10px] text-zinc-500 md:text-xs">
        {confirming
          ? "If you have already paid, don't cancel. Contact us instead."
          : "Only possible before your payment is confirmed."}
      </p>

      {confirming ? (
        <div className="mt-4 grid gap-3">
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              setError("");
            }}
            disabled={busy}
            className={`${btn} bg-black text-white hover:bg-zinc-800`}
          >
            Keep order
          </button>
          <button
            type="button"
            onClick={cancel}
            disabled={busy}
            className={`${btn} border border-zinc-300 text-red-600 bg-white hover:bg-red-600 hover:text-white`}
          >
            {busy ? "Cancelling..." : "Yes, cancel order"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`${btn} mt-4 border border-zinc-300 bg-white text-red-600 hover:bg-red-600 hover:text-white`}
        >
          Cancel order
        </button>
      )}

      {error && (
        <p role="alert" className="mt-3 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
};

export default CancelOrder;