import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { sttReady } from '@/lib/stt';
import { C } from '@/theme';

/** Basılı tut: konuş; bırak: metne çevir. */
export function MicButton({ onText, size = 72, disabled }: { onText: (t: string) => void; size?: number; disabled?: boolean }) {
  const { recording, start, stop, error } = useVoiceInput(onText);
  const ready = sttReady();
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Konuşmayı bitir' : 'Basılı tutarak konuş'}
        disabled={disabled || !ready}
        onPressIn={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          start();
        }}
        onPressOut={() => stop()}
        style={[
          styles.btn,
          { width: size, height: size, borderRadius: size / 2 },
          recording && { backgroundColor: 'rgba(92,225,255,0.25)', borderColor: C.cyan, transform: [{ scale: 1.08 }] },
          (disabled || !ready) && { opacity: 0.4 },
        ]}
      >
        <Ionicons name={recording ? 'radio' : 'mic'} size={size * 0.42} color={recording ? C.cyan : C.text} />
      </Pressable>
      {!ready ? (
        <Text style={styles.hint}>Sesli komut için Whisper modelini indirin.</Text>
      ) : error ? (
        <Text style={[styles.hint, { color: C.warn }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { borderWidth: 2, borderColor: C.blue, backgroundColor: 'rgba(46,155,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  hint: { color: C.dim, fontSize: 12, textAlign: 'center', maxWidth: 260 },
});
