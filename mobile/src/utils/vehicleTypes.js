// Single source of truth for vehicle types: label, Ionicon, and a very
// light tint used only to differentiate the selected switch/filter.
// Tints stay near-white (blue/green/rose at ~6% on white surfaces).
export const VEHICLE_TYPES = [
  { value: 'motorcycle', label: 'Motorcycle', icon: 'bicycle', tint: '#EFF6FF', tintBorder: '#BFDBFE' },
  { value: 'scooter', label: 'Scooter', icon: 'speedometer-outline', tint: '#F0FDF4', tintBorder: '#BBF7D0' },
  { value: 'car', label: 'Car', icon: 'car-sport-outline', tint: '#FFF1F2', tintBorder: '#FECDD3' },
];

export function vehicleTypeMeta(type) {
  return VEHICLE_TYPES.find((t) => t.value === type) || VEHICLE_TYPES[0];
}
