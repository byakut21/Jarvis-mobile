import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { createTTS, saveAudioToFile, type TtsEngine } from 'react-native-sherpa-onnx/tts';
import { unlink } from '@dr.pogodin/react-native-fs';
import { getModelState, getSettings } from './db';
import { AUDIO_DIR, ensureDirs } from './paths';
import { appStore } from './store';

/**
 * Yerel Türkçe seslendirme: Piper (VITS) modeli sherpa-onnx ile cihazda çalışır.
 * Metin cümlelere bölünür; bir cümle çalınırken sonraki üretilir.
 */
let engine: TtsEngine | null = null;
let engineModel: string | null = null;
let player: AudioPlayer | null = null;
let session = 0;

export function ttsReady(): boolean {
  return !!getModelState(getSettings().ttsModelId);
}

async function ensure(): Promise<TtsEngine> {
  const id = getSettings().ttsModelId;
  if (engine && engineModel === id) return engine;
  const st = getModelState(id);
  if (!st) throw new Error('Türkçe ses modeli indirilmemiş.');
  if (engine) await engine.destroy().catch(() => {});
  engine = await createTTS({ modelPath: { type: 'file', path: st.path }, modelType: 'vits', numThreads: 2 });
  engineModel = id;
  return engine;
}

export function splitSentences(text: string): string[] {
  const clean = text
    .replace(/```[\s\S]*?```/g, ' kod bloğu ')
    .replace(/[*_#>`]/g, '')
    .replace(/https?:\/\/\S+/g, 'bağlantı')
    .replace(/\s+/g, ' ')
    .trim();
  const parts = clean.match(/[^.!?…\n]+[.!?…]*/g) ?? [];
  const out: string[] = [];
  for (const p of parts) {
    const t = p.trim();
    if (!t) continue;
    if (out.length && out[out.length - 1].length < 40) out[out.length - 1] += ' ' + t;
    else out.push(t);
  }
  return out;
}

function playFile(path: string, my: number): Promise<void> {
  return new Promise((resolve) => {
    if (my !== session) return resolve();
    player?.remove();
    const p = createAudioPlayer({ uri: `file://${path}` });
    player = p;
    const sub = p.addListener('playbackStatusUpdate', (st) => {
      if (st.didJustFinish || my !== session) {
        sub.remove();
        resolve();
      }
    });
    p.play();
  });
}

export async function speak(text: string): Promise<void> {
  const my = ++session;
  const sentences = splitSentences(text);
  if (!sentences.length) return;
  await ensureDirs();
  const tts = await ensure();
  await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, interruptionMode: 'duckOthers', shouldPlayInBackground: false, shouldRouteThroughEarpiece: false });
  appStore.set({ status: 'speaking' });
  const speed = getSettings().ttsSpeed;
  try {
    let next = gen(tts, sentences[0], 0, speed);
    for (let i = 0; i < sentences.length; i++) {
      if (my !== session) break;
      const file = await next;
      if (i + 1 < sentences.length) next = gen(tts, sentences[i + 1], i + 1, speed);
      if (my !== session) break;
      await playFile(file, my);
      unlink(file).catch(() => {});
    }
  } finally {
    if (my === session) {
      appStore.set({ status: 'idle', level: 0 });
      player?.remove();
      player = null;
    }
  }
}

async function gen(tts: TtsEngine, sentence: string, i: number, speed: number): Promise<string> {
  const audio = await tts.generateSpeech(sentence, { sid: 0, speed });
  const path = `${AUDIO_DIR}/tts_${Date.now()}_${i}.wav`;
  await saveAudioToFile(audio, path);
  return path;
}

/** Seslendirmeyi hemen durdurur (ör. mikrofon açılırken çakışmayı önlemek için). */
export function stopSpeaking() {
  session++;
  try {
    player?.pause();
    player?.remove();
  } catch {
    /* yok say */
  }
  player = null;
  if (appStore.get().status === 'speaking') appStore.set({ status: 'idle', level: 0 });
}

export async function releaseTts() {
  stopSpeaking();
  if (engine) await engine.destroy().catch(() => {});
  engine = null;
  engineModel = null;
}
