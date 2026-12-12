import { AppState, Platform } from 'react-native';
import { initLlama, releaseAllLlama, type LlamaContext } from 'llama.rn';
import * as Battery from 'expo-battery';
import { getModel } from './catalog';
import { getModelState, getSettings, recordLoadResult } from './db';
import { analyzeHardware, estimateRuntimeBytes, formatBytes } from './hardware';
import { appStore } from './store';
import { describeError } from './errors';

let ctx: LlamaContext | null = null;
let loadedId: string | null = null;
let loading: Promise<void> | null = null;
let generating = false;

export const STOP_WORDS = ['<|im_end|>', '<|endoftext|>', '</s>', '<|eot_id|>'];

export function isLoaded() {
  return !!ctx;
}
export function loadedModelId() {
  return loadedId;
}
export function isGenerating() {
  return generating;
}

/**
 * Modeli telefonun donanımında yükler. Uygun GPU (Metal / OpenCL) varsa
 * katmanlar GPU'ya aktarılır, yoksa CPU kullanılır.
 */
export async function loadModel(id: string, opts: { force?: boolean } = {}): Promise<void> {
  if (loading) await loading;
  if (ctx && loadedId === id && !opts.force) return;
  loading = (async () => {
    const m = getModel(id);
    const st = getModelState(id);
    if (!m || !st) throw new Error('Model indirilmemiş. Model Yönetimi ekranından indirin.');
    const s = getSettings();

    // Bellek ön kontrolü
    const hw = await analyzeHardware();
    const need = estimateRuntimeBytes(m, s.contextLength, st.bytes);
    if (need > hw.usableRam * 1.1) {
      throw new Error(
        `Bellek yetersiz: bu model yaklaşık ${formatBytes(need)} gerektiriyor, cihazınızda güvenle kullanılabilecek bellek ${formatBytes(hw.usableRam)}. Daha küçük bir model seçin veya bağlam uzunluğunu azaltın.`,
      );
    }

    await unloadModel();
    appStore.set({ status: 'loading-model', loadProgress: 0, lastError: null });
    try {
      // Mobil SoC'lerde performans çekirdeği sayısı genelde 4'tür.
      const threads = hw.totalRam <= 4 * 1024 ** 3 ? 3 : 4;
      const c = await initLlama(
        {
          model: `file://${st.path}`,
          n_ctx: s.contextLength,
          n_batch: 512,
          n_threads: threads,
          n_gpu_layers: s.useGpu ? 99 : 0,
          use_mlock: false,
          use_mmap: true,
          flash_attn_type: 'auto',
          cache_type_k: 'q8_0',
          cache_type_v: 'q8_0',
        },
        (p) => appStore.set({ loadProgress: p / 100 }),
      );
      ctx = c;
      loadedId = id;
      recordLoadResult(id, true, null);
      appStore.set({
        status: 'idle',
        activeModelId: id,
        loadProgress: 1,
        gpu: c.gpu,
        gpuInfo: c.gpu ? `GPU hızlandırma açık (${Platform.OS === 'ios' ? 'Metal' : 'OpenCL'})` : `CPU ile çalışıyor${c.reasonNoGPU ? ` — ${c.reasonNoGPU}` : ''}`,
      });
    } catch (e) {
      const msg = describeError(e);
      recordLoadResult(id, false, msg);
      appStore.set({ status: 'no-model', lastError: msg, activeModelId: null });
      throw new Error(msg);
    }
  })();
  try {
    await loading;
  } finally {
    loading = null;
  }
}

export async function unloadModel() {
  if (generating) await stopGeneration();
  if (ctx) {
    try {
      await ctx.release();
    } catch {
      await releaseAllLlama().catch(() => {});
    }
  }
  ctx = null;
  loadedId = null;
  appStore.set({ activeModelId: null, status: 'no-model', gpu: false });
}

export interface ChatMsg {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GenResult {
  content: string;
  toolCalls: Array<{ name: string; arguments: string }>;
  tokensPerSecond: number;
  stopped: boolean;
}

/** Pil / güç durumuna göre üretim sınırını ayarlar (aşırı yükü önlemek için). */
async function generationBudget(): Promise<number> {
  try {
    const p = await Battery.getPowerStateAsync();
    const charging = p.batteryState === Battery.BatteryState.CHARGING || p.batteryState === Battery.BatteryState.FULL;
    if (p.lowPowerMode || (!charging && p.batteryLevel >= 0 && p.batteryLevel < 0.15)) return 256;
  } catch {
    /* yok say */
  }
  return 768;
}

export async function generate(
  messages: ChatMsg[],
  onText: (text: string) => void,
  tools?: object[],
): Promise<GenResult> {
  if (!ctx) throw new Error('Model yüklü değil.');
  if (generating) throw new Error('Zaten bir yanıt üretiliyor.');
  generating = true;
  const s = getSettings();
  try {
    const res = await ctx.completion(
      {
        messages,
        n_predict: await generationBudget(),
        temperature: 0.7,
        top_p: 0.8,
        top_k: 20,
        min_p: 0,
        penalty_repeat: 1.05,
        stop: STOP_WORDS,
        jinja: true,
        // Qwen3.5 varsayılan olarak uzun "düşünme" metni üretir; mobilde kapatıyoruz.
        enable_thinking: s.showThinking,
        reasoning_format: 'auto',
        ...(tools && tools.length ? { tools, tool_choice: 'auto' } : {}),
      },
      (data) => {
        // `content`, düşünme ve araç çağrısı kısımlarından arındırılmış metindir.
        if (typeof data.content === 'string') onText(stripThink(data.content));
        else if (data.accumulated_text) onText(stripThink(data.accumulated_text));
      },
    );
    return {
      content: stripThink(res.content ?? res.text ?? ''),
      toolCalls: (res.tool_calls ?? []).map((t) => ({ name: t.function.name, arguments: t.function.arguments })),
      tokensPerSecond: res.timings?.predicted_per_second ?? 0,
      stopped: !!res.stopped_word || !!res.interrupted,
    };
  } finally {
    generating = false;
  }
}

/** Ayrıştırılmamış <think> bloklarını arayüzden gizler. */
export function stripThink(t: string): string {
  return t
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/<think>[\s\S]*$/g, '')
    .replace(/<tool_call>[\s\S]*?(<\/tool_call>|$)/g, '')
    .trimStart();
}

export async function stopGeneration() {
  if (ctx && generating) await ctx.stopCompletion().catch(() => {});
}

/** Bellek uyarısında modeli serbest bırak; arka planda üretimi durdur. */
AppState.addEventListener('memoryWarning', () => {
  if (ctx) {
    unloadModel().then(() =>
      appStore.set({ lastError: 'Sistem bellek uyarısı verdi; model bellekten çıkarıldı. Daha küçük bir model önerilir.' }),
    );
  }
});
AppState.addEventListener('change', (state) => {
  if (state === 'background') stopGeneration();
});
