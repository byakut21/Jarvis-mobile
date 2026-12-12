import { DocumentDirectoryPath, exists, mkdir } from '@dr.pogodin/react-native-fs';
import type { CatalogModel } from './catalog';

export const MODELS_DIR = `${DocumentDirectoryPath}/models`;
export const TMP_DIR = `${DocumentDirectoryPath}/models/.partial`;
export const AUDIO_DIR = `${DocumentDirectoryPath}/audio`;

export async function ensureDirs() {
  for (const d of [MODELS_DIR, TMP_DIR, AUDIO_DIR]) {
    if (!(await exists(d))) await mkdir(d);
  }
}

/** Modelin kalıcı yolu (LLM/STT: dosya, TTS: klasör). */
export function modelPath(m: CatalogModel): string {
  if (m.kind === 'tts' && m.source.type === 'fixed' && m.source.archiveDir) {
    return `${MODELS_DIR}/${m.source.archiveDir}`;
  }
  const file = m.source.type === 'hf' ? m.source.file : m.source.url.split('/').pop()!;
  return `${MODELS_DIR}/${file}`;
}

export function partialPath(m: CatalogModel): string {
  const file = m.source.type === 'hf' ? m.source.file : m.source.url.split('/').pop()!;
  return `${TMP_DIR}/${file}`;
}
