/**
 * Model kataloğu.
 *
 * LLM ve Whisper dosyalarının boyutu ve SHA-256 değeri uygulama içinde sabit
 * yazılmaz: indirmeden hemen önce Hugging Face API'sinden (repo ağacı) gerçek
 * değerler okunur ve indirme sonrası doğrulama bu değerlere göre yapılır.
 * `approxBytes` yalnızca internet yokken gösterilen tahmini boyuttur.
 *
 * Türkçe ses arşivinin boyutu/SHA-256'sı 2026-12-13 tarihinde indirilerek
 * doğrulandı ve aşağıya sabitlendi.
 */

export type ModelKind = 'llm' | 'stt' | 'tts';

export interface HfSource {
  type: 'hf';
  repo: string;
  /** Repo ağacında aranan dosya adı (tam eşleşme). */
  file: string;
  /** Tam ad bulunamazsa kullanılacak desen (ör. farklı adlandırma). */
  fallbackPattern?: RegExp;
}

export interface FixedSource {
  type: 'fixed';
  url: string;
  bytes: number;
  sha256: string;
  /** Arşiv ise açıldıktan sonra oluşan klasör adı. */
  archiveDir?: string;
}

export interface CatalogModel {
  id: string;
  kind: ModelKind;
  name: string;
  family: string;
  params?: string;
  quant?: string;
  approxBytes: number;
  source: HfSource | FixedSource;
  license: string;
  licenseUrl: string;
  note?: string;
  /** LLM için: 1000 bağlam token'ı başına KV önbellek tahmini (MB). */
  kvMbPer1k?: number;
  /** LLM için önerilen bağlam uzunluğu. */
  defaultCtx?: number;
}

export const LLM_MODELS: CatalogModel[] = [
  {
    id: 'qwen3.5-0.8b-q4km',
    kind: 'llm',
    name: 'Qwen3.5 0.8B',
    family: 'Qwen3.5',
    params: '0.8B',
    quant: 'Q4_K_M',
    approxBytes: 533e6,
    source: {
      type: 'hf',
      repo: 'unsloth/Qwen3.5-0.8B-GGUF',
      file: 'Qwen3.5-0.8B-Q4_K_M.gguf',
      fallbackPattern: /Q4_K_M\.gguf$/i,
    },
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/Qwen/Qwen3.5-0.8B',
    kvMbPer1k: 12,
    defaultCtx: 4096,
    note: 'En hafif seçenek. 3-4 GB RAM\'li telefonlar için.',
  },
  {
    id: 'qwen3.5-2b-q4km',
    kind: 'llm',
    name: 'Qwen3.5 2B',
    family: 'Qwen3.5',
    params: '2B',
    quant: 'Q4_K_M',
    approxBytes: 1.28e9,
    source: {
      type: 'hf',
      repo: 'unsloth/Qwen3.5-2B-GGUF',
      file: 'Qwen3.5-2B-Q4_K_M.gguf',
      fallbackPattern: /Q4_K_M\.gguf$/i,
    },
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/Qwen/Qwen3.5-2B',
    kvMbPer1k: 24,
    defaultCtx: 4096,
    note: 'Dengeli seçenek. 6 GB ve üzeri RAM önerilir.',
  },
  {
    id: 'qwen3.5-4b-q4km',
    kind: 'llm',
    name: 'Qwen3.5 4B',
    family: 'Qwen3.5',
    params: '4B',
    quant: 'Q4_K_M',
    approxBytes: 3.01e9,
    source: {
      type: 'hf',
      repo: 'bartowski/Qwen_Qwen3.5-4B-GGUF',
      file: 'Qwen_Qwen3.5-4B-Q4_K_M.gguf',
      fallbackPattern: /Q4_K_M\.gguf$/i,
    },
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/Qwen/Qwen3.5-4B',
    kvMbPer1k: 32,
    defaultCtx: 4096,
    note: 'En iyi Türkçe kalite. 8 GB ve üzeri RAM gerekir.',
  },
];

export const STT_MODELS: CatalogModel[] = [
  {
    id: 'whisper-base-q5_1',
    kind: 'stt',
    name: 'Whisper Base (çok dilli)',
    family: 'Whisper',
    params: '74M',
    quant: 'Q5_1',
    approxBytes: 60e6,
    source: { type: 'hf', repo: 'ggerganov/whisper.cpp', file: 'ggml-base-q5_1.bin' },
    license: 'MIT',
    licenseUrl: 'https://github.com/openai/whisper/blob/main/LICENSE',
    note: 'Hızlı, düşük donanımlı cihazlar için.',
  },
  {
    id: 'whisper-small-q5_1',
    kind: 'stt',
    name: 'Whisper Small (çok dilli)',
    family: 'Whisper',
    params: '244M',
    quant: 'Q5_1',
    approxBytes: 190e6,
    source: { type: 'hf', repo: 'ggerganov/whisper.cpp', file: 'ggml-small-q5_1.bin' },
    license: 'MIT',
    licenseUrl: 'https://github.com/openai/whisper/blob/main/LICENSE',
    note: 'Türkçede daha doğru. 6 GB+ RAM önerilir.',
  },
];

export const TTS_MODELS: CatalogModel[] = [
  {
    id: 'piper-tr-dfki-medium',
    kind: 'tts',
    name: 'Piper Türkçe — dfki (orta kalite)',
    family: 'Piper / VITS',
    approxBytes: 67201221,
    source: {
      type: 'fixed',
      url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-tr_TR-dfki-medium.tar.bz2',
      bytes: 67201221,
      sha256: 'b63babaefcdd63202c7079aba25b72a2013825ad5895e2aeff03d1ae5a5b3bbf',
      archiveDir: 'vits-piper-tr_TR-dfki-medium',
    },
    license: 'CC BY-NC-SA 4.0 (veri seti) — yalnızca ticari olmayan kullanım',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    note:
      'Rhasspy Piper\'daki tek güncel Türkçe ses. "fahrettin" ve "fettah" sesleri sahiplerinin isteğiyle kaldırıldığı için kullanılmıyor.',
  },
];

export const ALL_MODELS = [...LLM_MODELS, ...STT_MODELS, ...TTS_MODELS];

export function getModel(id: string): CatalogModel | undefined {
  return ALL_MODELS.find((m) => m.id === id);
}
