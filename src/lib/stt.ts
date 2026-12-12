import { initWhisper, type WhisperContext } from 'whisper.rn/index';
import { getModelState, getSettings } from './db';
import { describeError } from './errors';

let ctx: WhisperContext | null = null;
let ctxModel: string | null = null;

export function sttReady(): boolean {
  return !!getModelState(getSettings().sttModelId);
}

async function ensure(): Promise<WhisperContext> {
  const id = getSettings().sttModelId;
  if (ctx && ctxModel === id) return ctx;
  const st = getModelState(id);
  if (!st) throw new Error('Ses tanıma modeli indirilmemiş. Model Yönetimi ekranından Whisper modelini indirin.');
  if (ctx) await ctx.release().catch(() => {});
  ctx = await initWhisper({ filePath: st.path, useGpu: true });
  ctxModel = id;
  return ctx;
}

/** 16 kHz, mono, 16-bit PCM veriyi Türkçe metne çevirir (tamamen cihazda). */
export async function transcribePcm16(pcm: ArrayBuffer): Promise<string> {
  try {
    const c = await ensure();
    const { promise } = c.transcribeData(pcm, { language: 'tr', maxThreads: 4, translate: false });
    const r = await promise;
    return (r.result ?? '').replace(/\[(.*?)\]|\((.*?)\)/g, '').trim();
  } catch (e) {
    throw new Error(describeError(e));
  }
}

export async function releaseStt() {
  if (ctx) await ctx.release().catch(() => {});
  ctx = null;
  ctxModel = null;
}
