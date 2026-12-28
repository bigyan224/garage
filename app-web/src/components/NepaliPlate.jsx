// Red Nepali private plate (matches mobile NepaliPlate):
// red #B91C1C, white embossed text, inset border, optional screws.
const SIZES = {
  sm: { fontSize: 15, padV: 6, padH: 12, radius: 8, innerRadius: 5, screw: false },
  md: { fontSize: 19, padV: 8, padH: 15, radius: 10, innerRadius: 7, screw: true },
  lg: { fontSize: 26, padV: 12, padH: 20, radius: 12, innerRadius: 9, screw: true },
};

export default function NepaliPlate({ text, size = 'md', style }) {
  const s = SIZES[size] || SIZES.md;
  return (
    <span
      className="np-outer"
      style={{ borderRadius: s.radius, padding: 3, ...style }}
    >
      <span
        className="np-inner"
        style={{
          borderRadius: s.innerRadius,
          padding: `${s.padV}px ${s.padH}px`,
          fontSize: s.fontSize,
        }}
      >
        {s.screw && (
          <>
            <span className="np-screw np-tl" />
            <span className="np-screw np-tr" />
            <span className="np-screw np-bl" />
            <span className="np-screw np-br" />
          </>
        )}
        <span className="np-text">{text}</span>
      </span>
    </span>
  );
}
