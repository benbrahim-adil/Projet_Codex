export function formatDh(amount: number) {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${safe.toLocaleString("fr-FR")} DH`;
}

