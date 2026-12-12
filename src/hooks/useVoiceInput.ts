import { useCallback, useRef, useState } from 'react';
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioStream, type AudioStreamBuffer } from 'expo-audio';
import { appStore } from '@/lib/store';
import { stopSpeaking } from '@/lib/tts';
import { transcribePcm16 } from '@/lib/stt';
import { describeError } from '@/lib/errors';

const TARGET_RATE = 16000;
const MAX_SECONDS = 30;

/** Bas-konuş: mikrofondan 16 kHz mono PCM alır, Whisper ile cihazda metne çevirir. */
export function useVoiceInput(onText: (text: string) => void) {
  const chunks = useRef<Int16Array[]>([]);
  const rate = useRef(TARGET_RATE);
  const total = useRef(0);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onBuffer = useCallback((b: AudioStreamBuffer) => {
    const samples = new Int16Array(b.data);
    rate.current = b.sampleRate;
    const mono = b.channels > 1 ? samples.filter((_, i) => i % b.channels === 0) : samples;
    if (total.current < MAX_SECONDS * b.sampleRate) {
      chunks.current.push(mono);
      total.current += mono.length;
    }
    let sum = 0;
    for (let i = 0; i < mono.length; i += 4) sum += mono[i] * mono[i];
    const rms = Math.sqrt(sum / Math.max(1, mono.length / 4)) / 32768;
    appStore.set({ level: Math.min(1, rms * 6) });
  }, []);

  const { stream } = useAudioStream({ sampleRate: TARGET_RATE, channels: 1, encoding: 'int16', onBuffer });

  const start = useCallback(async () => {
    setError(null);
    stopSpeaking(); // seslendirme ile mikrofon çakışmasın
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError('Mikrofon izni verilmedi. Ayarlardan JARVIS için mikrofon iznini açın.');
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    chunks.current = [];
    total.current = 0;
    await stream.start();
    setRecording(true);
    appStore.set({ status: 'listening' });
  }, [stream]);

  const stop = useCallback(async () => {
    if (!recording) return;
    stream.stop();
    setRecording(false);
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    appStore.set({ status: 'transcribing', level: 0 });
    try {
      const merged = new Int16Array(total.current);
      let o = 0;
      for (const c of chunks.current) {
        merged.set(c, o);
        o += c.length;
      }
      chunks.current = [];
      if (merged.length < rate.current * 0.4) {
        appStore.set({ status: 'idle' });
        setError('Ses algılanmadı. Mikrofon butonuna basılı tutarak konuşun.');
        return;
      }
      const pcm = rate.current === TARGET_RATE ? merged : resample(merged, rate.current, TARGET_RATE);
      const text = await transcribePcm16(pcm.buffer as ArrayBuffer);
      appStore.set({ status: 'idle' });
      if (text) onText(text);
      else setError('Konuşma anlaşılamadı, tekrar deneyin.');
    } catch (e) {
      appStore.set({ status: 'idle' });
      setError(describeError(e));
    }
  }, [recording, stream, onText]);

  return { recording, start, stop, error };
}

function resample(input: Int16Array, from: number, to: number): Int16Array {
  const ratio = from / to;
  const out = new Int16Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio;
    const i0 = Math.floor(x);
    const i1 = Math.min(i0 + 1, input.length - 1);
    out[i] = input[i0] + (input[i1] - input[i0]) * (x - i0);
  }
  return out;
}
