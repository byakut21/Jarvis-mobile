import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { appStore } from '@/lib/store';
import { C } from '@/theme';

const BARS = 28;

/** Mikrofon/konuşma seviyesine göre hareket eden dinamik ses dalgası. */
export function Waveform({ height = 36 }: { height?: number }) {
  const level = appStore.use((s) => s.level);
  const status = appStore.use((s) => s.status);
  const active = status === 'listening' || status === 'speaking';
  const [tick, setTick] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (active) timer.current = setInterval(() => setTick((t) => t + 1), 90);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [active]);

  const base = status === 'speaking' ? 0.35 : level;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height, gap: 3 }}>
      {Array.from({ length: BARS }, (_, i) => {
        const wave = Math.abs(Math.sin(i * 0.55 + tick * 0.6)) * 0.6 + 0.4;
        const center = 1 - Math.abs(i - BARS / 2) / (BARS / 2);
        const h = active ? Math.max(3, height * base * wave * (0.4 + center)) : 3;
        return <View key={i} style={{ width: 3, height: Math.min(height, h), borderRadius: 2, backgroundColor: i % 3 ? C.blue : C.cyan, opacity: active ? 0.9 : 0.3 }} />;
      })}
    </View>
  );
}
