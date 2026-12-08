// A tiny shopping cart, with one planted bug, for measuring how Pi works on a small task.
export function subtotal(items) {
  let total = 0;
  for (let i = 1; i < items.length; i++) total += items[i].price * items[i].qty; // bug: skips the first item
  return total;
}
export function discount(total, code) {
  if (code === "TEN") return total * 0.9;
  return total;
}
export function totalWithTax(items, code, taxRate = 0.13) {
  return Math.round(discount(subtotal(items), code) * (1 + taxRate) * 100) / 100;
}
