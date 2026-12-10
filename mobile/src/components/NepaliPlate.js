import { StyleSheet, Text, View } from 'react-native';

// A Nepali private number plate: red background, white embossed-style
// lettering, thin inset border and corner screws — like a real bike plate.
const SIZES = {
  sm: { fontSize: 15, padV: 6, padH: 12, radius: 8, innerRadius: 5, screw: false },
  md: { fontSize: 19, padV: 8, padH: 15, radius: 10, innerRadius: 7, screw: true },
  lg: { fontSize: 26, padV: 12, padH: 20, radius: 12, innerRadius: 9, screw: true },
};

function Screw({ style }) {
  return <View style={[styles.screw, style]} />;
}

export default function NepaliPlate({ text, size = 'md', style }) {
  const s = SIZES[size] || SIZES.md;
  return (
    <View
      style={[
        styles.outer,
        { borderRadius: s.radius, padding: 3 },
        style,
      ]}
    >
      <View
        style={[
          styles.inner,
          {
            borderRadius: s.innerRadius,
            paddingVertical: s.padV,
            paddingHorizontal: s.padH,
          },
        ]}
      >
        <Text
          style={[styles.text, { fontSize: s.fontSize }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.55}
        >
          {text}
        </Text>
        {s.screw && (
          <>
            <Screw style={styles.screwTL} />
            <Screw style={styles.screwTR} />
            <Screw style={styles.screwBL} />
            <Screw style={styles.screwBR} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundColor: '#B91C1C',
    borderWidth: 1,
    borderColor: '#E7E5E4',
    alignSelf: 'flex-start',
    flexShrink: 1,
    shadowColor: '#0F172A',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  inner: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: 1.2,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 0,
  },
  screw: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#F5F5F4',
    borderWidth: 0.75,
    borderColor: 'rgba(0,0,0,0.35)',
  },
  screwTL: { top: 3, left: 4 },
  screwTR: { top: 3, right: 4 },
  screwBL: { bottom: 3, left: 4 },
  screwBR: { bottom: 3, right: 4 },
});
