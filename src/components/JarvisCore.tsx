import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line, RadialGradient, Stop } from 'react-native-svg';
import { appStore, STATUS_LABEL, type JarvisStatus } from '@/lib/store';
import { C } from '@/theme';

const STATUS_COLOR: Record<JarvisStatus, string> = {
  idle: C.blue,
  'loading-model': C.warn,
  listening: C.cyan,
  transcribing: C.cyan,
  thinking: '#7B8CFF',
  speaking: C.ok,
  'no-model': C.faint,
};

/** Ses seviyesine ve duruma tepki veren özgün holografik çekirdek. */
export function JarvisCore({ size = 240 }: { size?: number }) {
  const status = appStore.use((s) => s.status);
  const level = appStore.use((s) => s.level);
  const color = STATUS_COLOR[status];
  const spin = useSharedValue(0);
  const spin2 = useSharedValue(0);
  const pulse = useSharedValue(1);

  const busy = status === 'thinking' || status === 'loading-model' || status === 'transcribing';
  useEffect(() => {
    const dur = busy ? 2200 : 14000;
    spin.value = 0;
    spin2.value = 0;
    spin.value = withRepeat(withTiming(360, { duration: dur, easing: Easing.linear }), -1);
    spin2.value = withRepeat(withTiming(-360, { duration: dur * 1.6, easing: Easing.linear }), -1);
    return () => {
      cancelAnimation(spin);
      cancelAnimation(spin2);
    };
  }, [busy, spin, spin2]);

  useEffect(() => {
    const idlePulse = status === 'idle' ? 0.04 : 0;
    pulse.value = withSpring(1 + level * 0.35 + idlePulse, { damping: 12, stiffness: 180 });
  }, [level, status, pulse]);

  const ringA = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const ringB = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin2.value}deg` }] }));
  const orb = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const r = size / 2;
  const ticks = Array.from({ length: 60 }, (_, i) => i);

  return (
    <View style={{ width: size, height: size + 34, alignItems: 'center' }} accessibilityLabel={`JARVIS durumu: ${STATUS_LABEL[status]}`}>
      <View style={{ width: size, height: size }}>
        <Animated.View style={[StyleSheet.absoluteFill, ringA]}>
          <Svg width={size} height={size}>
            <G opacity={0.85}>
              {ticks.map((i) => {
                const a = (i / 60) * Math.PI * 2;
                const long = i % 5 === 0;
                const r1 = r - 4;
                const r2 = r - (long ? 16 : 9);
                return <Line key={i} x1={r + r1 * Math.cos(a)} y1={r + r1 * Math.sin(a)} x2={r + r2 * Math.cos(a)} y2={r + r2 * Math.sin(a)} stroke={color} strokeWidth={long ? 2 : 1} opacity={long ? 0.9 : 0.4} />;
              })}
            </G>
            <Circle cx={r} cy={r} r={r * 0.78} stroke={color} strokeWidth={2} fill="none" strokeDasharray={`${r * 0.9} ${r * 0.35}`} opacity={0.7} />
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, ringB]}>
          <Svg width={size} height={size}>
            <Circle cx={r} cy={r} r={r * 0.64} stroke={C.cyan} strokeWidth={1.5} fill="none" strokeDasharray={`4 10`} opacity={0.6} />
            <Circle cx={r} cy={r} r={r * 0.56} stroke={color} strokeWidth={3} fill="none" strokeDasharray={`${r * 0.5} ${r * 1.3}`} opacity={0.9} />
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, orb]}>
          <Svg width={size} height={size}>
            <Defs>
              <RadialGradient id="g" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.95} />
                <Stop offset="25%" stopColor={C.cyan} stopOpacity={0.9} />
                <Stop offset="65%" stopColor={color} stopOpacity={0.35} />
                <Stop offset="100%" stopColor={color} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={r} cy={r} r={r * 0.42} fill="url(#g)" />
            <Circle cx={r} cy={r} r={r * 0.22} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1} fill="none" />
          </Svg>
        </Animated.View>
      </View>
      <Text style={[styles.label, { color }]}>{STATUS_LABEL[status].toLocaleUpperCase('tr-TR')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 8, fontSize: 13, fontWeight: '800', letterSpacing: 4 },
});
