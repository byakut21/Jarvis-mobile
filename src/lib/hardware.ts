import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import * as Device from 'expo-device';
import * as Battery from 'expo-battery';
import { getFSInfo } from '@dr.pogodin/react-native-fs';
import { getBackendDevicesInfo } from 'llama.rn';
import { LLM_MODELS, type CatalogModel } from './catalog';
import { getModelState } from './db';

export interface HardwareInfo {
  os: string;
  osVersion: string;
  model: string;
  manufacturer: string;
  abis: string[];
  is64bit: boolean;
  totalRam: number;
  /** Uygulamanın güvenle kullanabileceği tahmini bellek. */
  usableRam: number;
  appUsedRam: number;
  lowRamDevice: boolean;
  totalStorage: number;
  freeStorage: number;
  accelerators: string[];
  gpuName: string | null;
  battery: { level: number; charging: boolean; lowPower: boolean } | null;
  isEmulator: boolean;
}

/**
 * Cihazın erişilebilir donanım bilgisini toplar.
 *
 * Not: Android ve iOS, bir uygulamaya "sistemde şu an boş RAM" değerini
 * güvenilir biçimde vermez. Bu yüzden kullanılabilir bellek; toplam RAM,
 * işletim sistemi payı ve düşük RAM bayrağı üzerinden ihtiyatlı tahmin edilir
 * ve gerçek yükleme sonuçlarıyla (başarılı/başarısız) düzeltilir.
 */
export async function analyzeHardware(): Promise<HardwareInfo> {
  const [totalRam, appUsedRam, lowRam, fs, abis, emulator] = await Promise.all([
    DeviceInfo.getTotalMemory().catch(() => Device.totalMemory ?? 0),
    DeviceInfo.getUsedMemory().catch(() => 0),
    Promise.resolve(Platform.OS === 'android' ? safe(() => DeviceInfo.isLowRamDevice(), false) : false),
    getFSInfo().catch(() => null),
    DeviceInfo.supportedAbis().catch((): string[] => []),
    DeviceInfo.isEmulator().catch(() => false),
  ]);

  let accelerators: string[] = ['CPU'];
  let gpuName: string | null = null;
  try {
    const devices = await getBackendDevicesInfo();
    const extra = devices.filter((d) => d.type !== 'cpu' && d.backend !== 'CPU');
    if (extra.length) {
      accelerators = ['CPU', ...extra.map((d) => `${d.backend} (${d.deviceName})`)];
      gpuName = extra[0].deviceName;
    }
  } catch {
    /* native modül yoksa yalnızca CPU */
  }

  let battery: HardwareInfo['battery'] = null;
  try {
    const p = await Battery.getPowerStateAsync();
    battery = {
      level: p.batteryLevel,
      charging: p.batteryState === Battery.BatteryState.CHARGING || p.batteryState === Battery.BatteryState.FULL,
      lowPower: p.lowPowerMode,
    };
  } catch {
    battery = null;
  }

  return {
    os: Platform.OS === 'ios' ? 'iOS' : 'Android',
    osVersion: String(Device.osVersion ?? Platform.Version),
    model: Device.modelName ?? DeviceInfo.getModel(),
    manufacturer: Device.manufacturer ?? '',
    abis,
    is64bit: abis.some((a: string) => a.includes('64')) || Platform.OS === 'ios',
    totalRam,
    usableRam: estimateUsableRam(totalRam, lowRam),
    appUsedRam,
    lowRamDevice: lowRam,
    totalStorage: fs?.totalSpace ?? 0,
    freeStorage: fs?.freeSpace ?? 0,
    accelerators,
    gpuName,
    battery,
    isEmulator: emulator,
  };
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function estimateUsableRam(total: number, lowRam: boolean): number {
  const GB = 1024 ** 3;
  if (Platform.OS === 'ios') {
    // increased-memory-limit yetkisiyle uygulama RAM'in yaklaşık %60'ını kullanabilir.
    return total * 0.6;
  }
  // Android: sistem + arka plan uygulamaları için ~1.5-2.5 GB pay bırak.
  const reserve = total <= 4 * GB ? 1.6 * GB : total <= 8 * GB ? 2.2 * GB : 2.8 * GB;
  return Math.max(0, (total - reserve) * (lowRam ? 0.7 : 0.9));
}

/** Modelin çalışma belleği ihtiyacı (bayt): dosya + KV önbellek + hesaplama tamponu. */
export function estimateRuntimeBytes(m: CatalogModel, ctx: number, fileBytes?: number): number {
  const MB = 1024 ** 2;
  const file = fileBytes ?? m.approxBytes;
  const kv = ((m.kvMbPer1k ?? 32) * ctx) / 1000 * MB;
  const compute = 250 * MB;
  return file + kv + compute;
}

export type Fit = 'good' | 'tight' | 'no' | 'failed';

export interface ModelFit {
  model: CatalogModel;
  fit: Fit;
  needBytes: number;
  reason: string;
}

export function evaluateModels(hw: HardwareInfo, ctx: number): ModelFit[] {
  return LLM_MODELS.map((m) => {
    const st = getModelState(m.id);
    const need = estimateRuntimeBytes(m, ctx, st?.bytes);
    const storageNeed = st ? 0 : (m.approxBytes * 1.05);
    if (st?.last_load_ok === 0) {
      return { model: m, fit: 'failed' as Fit, needBytes: need, reason: `Bu cihazda yükleme başarısız oldu: ${st.last_load_error ?? 'bilinmeyen hata'}` };
    }
    if (!hw.is64bit) return { model: m, fit: 'no' as Fit, needBytes: need, reason: '64-bit işlemci gerekli.' };
    if (storageNeed > hw.freeStorage) return { model: m, fit: 'no' as Fit, needBytes: need, reason: 'Depolama alanı yetersiz.' };
    if (need > hw.usableRam) return { model: m, fit: 'no' as Fit, needBytes: need, reason: 'Kullanılabilir bellek yetersiz.' };
    if (need > hw.usableRam * 0.8) return { model: m, fit: 'tight' as Fit, needBytes: need, reason: 'Çalışır ama bellek sınırda; diğer uygulamaları kapatın.' };
    return { model: m, fit: 'good' as Fit, needBytes: need, reason: st?.last_load_ok === 1 ? 'Bu cihazda başarıyla yüklendi.' : 'Cihazınız için uygun.' };
  });
}

/** En büyük "uygun" modeli, yoksa en büyük "sınırda" modeli, o da yoksa en küçüğünü önerir. */
export function recommendModel(fits: ModelFit[]): ModelFit {
  const good = fits.filter((f) => f.fit === 'good');
  if (good.length) return good[good.length - 1];
  const tight = fits.filter((f) => f.fit === 'tight');
  if (tight.length) return tight[0];
  return fits[0];
}

export function recommendSttModelId(hw: HardwareInfo): string {
  return hw.totalRam >= 6 * 1024 ** 3 ? 'whisper-small-q5_1' : 'whisper-base-q5_1';
}

export function formatBytes(b: number): string {
  if (!b) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = b;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${u[i]}`;
}
