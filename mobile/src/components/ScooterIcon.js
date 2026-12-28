import Svg, { Circle, Path } from 'react-native-svg';

// Step-through scooter silhouette in a 24x24 box:
//  - front fork from handlebar down to the small front wheel
//  - curved leg shield sweeping back into a flat floorboard
//  - raised rear body + stepped seat over the back wheel
// Stroke-based so it reads at 15-24px like the Ionicons set.
export default function ScooterIcon({ size = 22, color = '#64748B' }) {
  const w = Math.max(1.4, size * 0.09);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {/* wheels */}
      <Circle cx="5.2" cy="17.4" r="2.1" fill="none" stroke={color} strokeWidth={w} />
      <Circle cx="19" cy="17.4" r="2.1" fill="none" stroke={color} strokeWidth={w} />
      {/* front fork */}
      <Path d="M6.4 15.6 9.8 7.4" stroke={color} strokeWidth={w} strokeLinecap="round" fill="none" />
      {/* handlebar */}
      <Path d="M8.2 6.6h2.4" stroke={color} strokeWidth={w} strokeLinecap="round" fill="none" />
      {/* leg shield curving down to the floorboard */}
      <Path
        d="M9.4 7.6c.5 3 .4 5.6-.4 7.9h6.2"
        stroke={color}
        strokeWidth={w}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* floorboard to rear wheel */}
      <Path d="M15.2 15.5h1.7c.6 0 1.2.3 1.6.8" stroke={color} strokeWidth={w} strokeLinecap="round" fill="none" />
      {/* stepped seat + rear body */}
      <Path
        d="M12.6 10.2h4.1c1.2 0 2.2.9 2.4 2.1l.5 3.2"
        stroke={color}
        strokeWidth={w}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path d="M13.2 13h4.4" stroke={color} strokeWidth={w} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
