// Rs 12,500 — Indian/Nepali lakh grouping (en-IN), as used in Nepal.
export function formatNPR(amount) {
  const n = Number(amount) || 0;
  return `Rs ${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function vehicleTypeLabel(type) {
  if (type === 'scooter') return 'Scooter';
  if (type === 'car') return 'Car';
  return 'Motorcycle';
}
