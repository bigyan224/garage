// Mirror of mobile/src/utils/vehicleTypes.js (keep in sync).
// Tints stay near-white so types are distinguishable at a glance.
export const VEHICLE_TYPES = [
  { value: 'motorcycle', label: 'Motorcycle', iconGlyph: '🏍', tint: '#EFF6FF', tintBorder: '#BFDBFE' },
  { value: 'scooter', label: 'Scooter', iconGlyph: '🛵', tint: '#F0FDF4', tintBorder: '#BBF7D0' },
  { value: 'car', label: 'Car', iconGlyph: '🚗', tint: '#FFF1F2', tintBorder: '#FECDD3' },
];

export function vehicleTypeMeta(type) {
  return VEHICLE_TYPES.find((t) => t.value === type) || VEHICLE_TYPES[0];
}
