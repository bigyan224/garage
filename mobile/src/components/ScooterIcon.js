import Svg, { Path } from 'react-native-svg';

// Custom step-through scooter glyph (Ionicons has no scooter): small
// front wheel, leg shield curving down to a flat floorboard, stepped
// seat rising to the rear body over the back wheel.
export default function ScooterIcon({ size = 22, color = '#64748B' }) {
  const s = size / 24;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4.2 16.6a2.3 2.3 0 1 0 .1 0z M19.8 16.6a2.3 2.3 0 1 0 .1 0z"
        fill={color}
      />
      <Path
        d="M6.3 15.2 8.9 8.7"
        stroke={color}
        strokeWidth={2 * s}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M8.9 8.7c1.4-.9 3-1.1 4.6-.8"
        stroke={color}
        strokeWidth={2 * s}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M9.4 8.9c0 2.6.5 4.6 1.6 6.1"
        stroke={color}
        strokeWidth={2 * s}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M10.2 15.2h5.6c1.5 0 2.9.6 3.7 1.5"
        stroke={color}
        strokeWidth={2 * s}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M13.4 9.4h3.7c1.3 0 2.4 1 2.7 2.3l.4 2"
        stroke={color}
        strokeWidth={2 * s}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}
