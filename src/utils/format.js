export const formatRupiah = (n) =>
    "Rp " +
Math.round(n)
.toString()
.replace(/\B(?=(\d{3})+(?!\d))/g, ".");