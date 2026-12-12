import {
  createDownloadTask,
  getExistingDownloadTasks,
  completeHandler,
  type DownloadTask,
} from '@kesha-antonov/react-native-background-downloader';
import { exists, hash, moveFile, stat, unlink } from '@dr.pogodin/react-native-fs';
import { extractArchive } from 'react-native-sherpa-onnx/extraction';
import { getModel, type CatalogModel } from './catalog';
import { deleteModelState, getModelState, saveModelState } from './db';
import { ensureDirs, modelPath, partialPath, MODELS_DIR } from './paths';
import { createStore } from './store';
import { describeError } from './errors';

export type DlPhase = 'idle' | 'resolving' | 'downloading' | 'paused' | 'verifying' | 'extracting' | 'done' | 'error';

export interface DlState {
  phase: DlPhase;
  received: number;
  total: number;
  error?: string;
}

export const downloadStore = createStore<{ items: Record<string, DlState> }>({ items: {} });

function patch(id: string, s: Partial<DlState>) {
  downloadStore.set((st) => ({
    items: { ...st.items, [id]: { ...(st.items[id] ?? { phase: 'idle', received: 0, total: 0 }), ...s } },
  }));
}

const tasks = new Map<string, DownloadTask>();

interface ResolvedFile {
  url: string;
  bytes: number;
  sha256: string | null;
}

/** Gerçek indirme bağlantısını, boyutu ve SHA-256'yı kaynaktan doğrular. */
export async function resolveSource(m: CatalogModel): Promise<ResolvedFile> {
  if (m.source.type === 'fixed') {
    return { url: m.source.url, bytes: m.source.bytes, sha256: m.source.sha256 };
  }
  const { repo, file, fallbackPattern } = m.source;
  const res = await fetch(`https://huggingface.co/api/models/${repo}/tree/main`);
  if (!res.ok) throw new Error(`Model kaynağına ulaşılamadı (HTTP ${res.status}).`);
  const tree = (await res.json()) as Array<{ type: string; path: string; size: number; lfs?: { oid: string; size: number } }>;
  let entry = tree.find((e) => e.type === 'file' && e.path === file);
  if (!entry && fallbackPattern) {
    entry = tree.find((e) => e.type === 'file' && fallbackPattern.test(e.path) && !/mmproj/i.test(e.path));
  }
  if (!entry) throw new Error(`Kaynakta model dosyası bulunamadı: ${repo}/${file}`);
  return {
    url: `https://huggingface.co/${repo}/resolve/main/${encodeURIComponent(entry.path)}`,
    bytes: entry.lfs?.size ?? entry.size,
    sha256: entry.lfs?.oid ?? null,
  };
}

export async function startDownload(id: string) {
  const m = getModel(id);
  if (!m) return;
  try {
    await ensureDirs();
    patch(id, { phase: 'resolving', error: undefined });
    const src = await resolveSource(m);
    patch(id, { total: src.bytes });

    const existing = tasks.get(id);
    if (existing) {
      await existing.resume();
      patch(id, { phase: 'downloading' });
      return;
    }

    const task = createDownloadTask({
      id,
      url: src.url,
      destination: partialPath(m),
      metadata: { sha256: src.sha256, bytes: src.bytes },
      notificationTitle: `${m.name} indiriliyor`,
    });
    attach(task, m, src);
    tasks.set(id, task);
    task.start();
    patch(id, { phase: 'downloading', received: 0 });
  } catch (e) {
    patch(id, { phase: 'error', error: describeError(e) });
  }
}

function attach(task: DownloadTask, m: CatalogModel, src: ResolvedFile) {
  task
    .begin(({ expectedBytes }) => patch(m.id, { total: expectedBytes || src.bytes }))
    .progress(({ bytesDownloaded, bytesTotal }) => patch(m.id, { phase: 'downloading', received: bytesDownloaded, total: bytesTotal || src.bytes }))
    .done(async () => {
      tasks.delete(m.id);
      completeHandler(m.id);
      await finalize(m, src);
    })
    .error(({ error }) => {
      tasks.delete(m.id);
      patch(m.id, { phase: 'error', error: `İndirme hatası: ${error}. İnternet bağlantınızı kontrol edip yeniden deneyin.` });
    });
}

/** Uygulama yeniden açıldığında yarım kalan arka plan indirmelerine yeniden bağlanır. */
export async function reattachDownloads() {
  try {
    const existing = await getExistingDownloadTasks();
    for (const t of existing) {
      const m = getModel(t.id);
      if (!m) continue;
      const meta = (t.metadata ?? {}) as { sha256?: string | null; bytes?: number };
      const src: ResolvedFile = { url: t.downloadParams?.url ?? '', bytes: meta.bytes ?? t.bytesTotal, sha256: meta.sha256 ?? null };
      attach(t, m, src);
      tasks.set(t.id, t);
      patch(t.id, { phase: t.state === 'PAUSED' ? 'paused' : 'downloading', received: t.bytesDownloaded, total: t.bytesTotal || src.bytes });
    }
  } catch {
    /* önemli değil */
  }
}

export async function pauseDownload(id: string) {
  const t = tasks.get(id);
  if (t) {
    await t.pause();
    patch(id, { phase: 'paused' });
  }
}

export async function cancelDownload(id: string) {
  const t = tasks.get(id);
  const m = getModel(id);
  if (t) await t.stop();
  tasks.delete(id);
  if (m && (await exists(partialPath(m)))) await unlink(partialPath(m));
  patch(id, { phase: 'idle', received: 0 });
}

async function finalize(m: CatalogModel, src: ResolvedFile) {
  const tmp = partialPath(m);
  try {
    patch(m.id, { phase: 'verifying' });
    const st = await stat(tmp);
    if (src.bytes && Number(st.size) !== src.bytes) {
      throw new Error(`Dosya boyutu beklenenden farklı (${st.size} / ${src.bytes}). Dosya bozulmuş olabilir.`);
    }
    let sha: string | null = null;
    if (src.sha256) {
      sha = (await hash(tmp, 'sha256')).toLowerCase();
      if (sha !== src.sha256.toLowerCase()) throw new Error('Bütünlük doğrulaması (SHA-256) başarısız. Dosya silindi, lütfen yeniden indirin.');
    }

    const dest = modelPath(m);
    if (m.kind === 'tts') {
      patch(m.id, { phase: 'extracting' });
      const r = await extractArchive({ modelId: m.id, archivePath: tmp, format: 'tar.bz2', fileSize: Number(st.size) }, MODELS_DIR, {
        force: true,
      });
      if (!r.success) throw new Error('Ses modeli arşivi açılamadı.');
      await unlink(tmp);
      if (!(await exists(dest))) throw new Error('Ses modeli klasörü bulunamadı.');
    } else {
      if (await exists(dest)) await unlink(dest);
      await moveFile(tmp, dest);
    }
    saveModelState({ model_id: m.id, path: dest, bytes: Number(st.size), sha256: sha, verified: src.sha256 ? 1 : 0 });
    patch(m.id, { phase: 'done', received: Number(st.size), total: Number(st.size) });
  } catch (e) {
    if (await exists(tmp)) await unlink(tmp).catch(() => {});
    patch(m.id, { phase: 'error', error: describeError(e) });
  }
}

export async function deleteModel(id: string) {
  const m = getModel(id);
  const st = getModelState(id);
  if (!m) return;
  const p = st?.path ?? modelPath(m);
  if (await exists(p)) await unlink(p);
  deleteModelState(id);
  patch(id, { phase: 'idle', received: 0 });
}

export function isInstalled(id: string): boolean {
  return !!getModelState(id);
}
