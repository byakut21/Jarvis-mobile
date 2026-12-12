import { Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Calendar from 'expo-calendar';
import * as IntentLauncher from 'expo-intent-launcher';
import { addMemory, addNote, addReminder, addTask, listNotes } from './db';
import { analyzeHardware, formatBytes } from './hardware';

/**
 * Yapay zekâ modeli işletim sisteminde doğrudan komut ÇALIŞTIRAMAZ.
 * Yalnızca aşağıda önceden tanımlanmış araçları önerebilir. Her çağrı:
 *  1. Ad listesine karşı kontrol edilir (bilinmeyen araç reddedilir),
 *  2. Parametreleri doğrulanır (geçersiz/belirsiz değer reddedilir),
 *  3. Hassas işlemse kullanıcı onayı alınır,
 *  4. Platform desteklemiyorsa bu açıkça söylenir.
 */

export interface ToolCall {
  name: string;
  arguments: string;
}

export interface PreparedTool {
  name: string;
  args: Record<string, unknown>;
  /** Kullanıcıya gösterilecek açıklama (onay kartı). */
  summary: string;
  needsConfirm: boolean;
  run: () => Promise<string>;
}

type Validator = (a: Record<string, unknown>) => PreparedTool | string;

const str = (v: unknown, max = 500) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && !isNaN(Number(v)) ? Number(v) : null);

function parseWhen(a: Record<string, unknown>): Date | null {
  const mins = num(a.minutes_from_now);
  if (mins !== null && mins > 0 && mins <= 60 * 24 * 365) return new Date(Date.now() + mins * 60000);
  const iso = str(a.datetime);
  if (iso) {
    const d = new Date(iso);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

const fmtDate = (d: Date) =>
  d.toLocaleString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

const ANDROID_APPS: Record<string, string> = {
  whatsapp: 'com.whatsapp',
  youtube: 'com.google.android.youtube',
  spotify: 'com.spotify.music',
  haritalar: 'com.google.android.apps.maps',
  maps: 'com.google.android.apps.maps',
  kamera: 'android.media.action.STILL_IMAGE_CAMERA',
  chrome: 'com.android.chrome',
  gmail: 'com.google.android.gm',
  instagram: 'com.instagram.android',
  telegram: 'org.telegram.messenger',
};
const IOS_APPS: Record<string, string> = {
  whatsapp: 'whatsapp://',
  youtube: 'youtube://',
  spotify: 'spotify://',
  haritalar: 'maps://',
  maps: 'maps://',
};

async function ensureNotifPermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

async function scheduleNotification(title: string, when: Date): Promise<string> {
  if (!(await ensureNotifPermission())) throw new Error('Bildirim izni verilmedi.');
  return Notifications.scheduleNotificationAsync({
    content: { title: 'JARVIS hatırlatıcı', body: title, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
  });
}

const TOOLS: Record<string, { description: string; parameters: object; validate: Validator }> = {
  create_note: {
    description: 'Kullanıcı için uygulama içinde yeni bir not oluşturur.',
    parameters: {
      type: 'object',
      properties: { title: { type: 'string', description: 'Not başlığı' }, body: { type: 'string', description: 'Not içeriği' } },
      required: ['title'],
    },
    validate: (a) => {
      const title = str(a.title, 120);
      if (!title) return 'Not başlığı belirsiz.';
      const body = str(a.body, 4000) ?? '';
      return { name: 'create_note', args: a, summary: `Not oluştur: “${title}”`, needsConfirm: false, run: async () => { addNote(title, body); return `Not kaydedildi: “${title}”.`; } };
    },
  },
  list_notes: {
    description: 'Kullanıcının kayıtlı notlarını listeler. İsteğe bağlı arama ifadesi alır.',
    parameters: { type: 'object', properties: { query: { type: 'string' } } },
    validate: (a) => {
      const q = str(a.query)?.toLocaleLowerCase('tr-TR');
      return {
        name: 'list_notes', args: a, summary: 'Notları göster', needsConfirm: false,
        run: async () => {
          const notes = listNotes().filter((n) => !q || `${n.title} ${n.body}`.toLocaleLowerCase('tr-TR').includes(q)).slice(0, 10);
          return notes.length ? `Notların:\n${notes.map((n) => `• ${n.title}${n.body ? ` — ${n.body.slice(0, 80)}` : ''}`).join('\n')}` : 'Kayıtlı not bulunamadı.';
        },
      };
    },
  },
  create_task: {
    description: 'Görev listesine yeni bir görev ekler.',
    parameters: { type: 'object', properties: { title: { type: 'string' }, datetime: { type: 'string', description: 'İsteğe bağlı son tarih, ISO 8601' } }, required: ['title'] },
    validate: (a) => {
      const title = str(a.title, 200);
      if (!title) return 'Görev başlığı belirsiz.';
      const due = parseWhen(a);
      return { name: 'create_task', args: a, summary: `Görev ekle: “${title}”${due ? ` (${fmtDate(due)})` : ''}`, needsConfirm: false, run: async () => { addTask(title, due?.getTime() ?? null); return `Görev eklendi: “${title}”.`; } };
    },
  },
  create_reminder: {
    description: 'Belirtilen zamanda yerel bildirimle hatırlatır. datetime (ISO 8601, yerel saat) veya minutes_from_now verin.',
    parameters: {
      type: 'object',
      properties: { title: { type: 'string' }, datetime: { type: 'string' }, minutes_from_now: { type: 'number' } },
      required: ['title'],
    },
    validate: (a) => {
      const title = str(a.title, 200);
      const when = parseWhen(a);
      if (!title) return 'Hatırlatıcı metni belirsiz.';
      if (!when) return 'Hatırlatıcı zamanı anlaşılamadı. Lütfen tarih ve saati açıkça söyleyin.';
      if (when.getTime() < Date.now() + 5000) return 'Hatırlatıcı zamanı geçmişte kalıyor.';
      return {
        name: 'create_reminder', args: a, summary: `Hatırlatıcı: “${title}” — ${fmtDate(when)}`, needsConfirm: false,
        run: async () => {
          const nid = await scheduleNotification(title, when);
          addReminder(title, when.getTime(), nid);
          return `Hatırlatıcı kuruldu: “${title}”, ${fmtDate(when)}.`;
        },
      };
    },
  },
  set_alarm: {
    description: 'Telefonun saat uygulamasında alarm kurar (saat 0-23, dakika 0-59).',
    parameters: { type: 'object', properties: { hour: { type: 'number' }, minute: { type: 'number' }, label: { type: 'string' } }, required: ['hour', 'minute'] },
    validate: (a) => {
      const h = num(a.hour);
      const m = num(a.minute) ?? 0;
      if (h === null || h < 0 || h > 23 || m < 0 || m > 59) return 'Alarm saati geçersiz.';
      const label = str(a.label, 80) ?? 'JARVIS alarmı';
      const hh = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      if (Platform.OS === 'ios') {
        // iOS, üçüncü taraf uygulamaların Saat uygulamasına alarm kurmasına izin vermez.
        const when = new Date();
        when.setHours(h, m, 0, 0);
        if (when.getTime() <= Date.now()) when.setDate(when.getDate() + 1);
        return {
          name: 'set_alarm', args: a, needsConfirm: true,
          summary: `iOS, Saat uygulamasına alarm kurulmasına izin vermiyor. Bunun yerine ${hh} için bildirimli hatırlatıcı kurulsun mu?`,
          run: async () => {
            const nid = await scheduleNotification(label, when);
            addReminder(label, when.getTime(), nid);
            return `iOS'ta gerçek alarm kurulamadığı için ${fmtDate(when)} için bildirimli hatırlatıcı kurdum. Telefon sessizdeyse ses çıkmayabilir.`;
          },
        };
      }
      return {
        name: 'set_alarm', args: a, needsConfirm: true, summary: `Saat uygulamasında ${hh} için alarm kur (“${label}”)`,
        run: async () => {
          await IntentLauncher.startActivityAsync('android.intent.action.SET_ALARM', {
            extra: { 'android.intent.extra.alarm.HOUR': h, 'android.intent.extra.alarm.MINUTES': m, 'android.intent.extra.alarm.MESSAGE': label, 'android.intent.extra.alarm.SKIP_UI': true },
          });
          return `Alarm ${hh} için saat uygulamasına iletildi.`;
        },
      };
    },
  },
  set_timer: {
    description: 'Saniye cinsinden zamanlayıcı kurar.',
    parameters: { type: 'object', properties: { seconds: { type: 'number' }, label: { type: 'string' } }, required: ['seconds'] },
    validate: (a) => {
      const sec = num(a.seconds);
      if (sec === null || sec < 1 || sec > 86400) return 'Zamanlayıcı süresi geçersiz.';
      const label = str(a.label, 80) ?? 'Zamanlayıcı bitti';
      const human = sec >= 60 ? `${Math.round(sec / 60)} dakika` : `${sec} saniye`;
      if (Platform.OS === 'android') {
        return {
          name: 'set_timer', args: a, needsConfirm: false, summary: `${human} zamanlayıcı`,
          run: async () => {
            await IntentLauncher.startActivityAsync('android.intent.action.SET_TIMER', {
              extra: { 'android.intent.extra.alarm.LENGTH': Math.round(sec), 'android.intent.extra.alarm.MESSAGE': label, 'android.intent.extra.alarm.SKIP_UI': true },
            });
            return `${human} zamanlayıcı saat uygulamasında başlatıldı.`;
          },
        };
      }
      return {
        name: 'set_timer', args: a, needsConfirm: false, summary: `${human} sonra bildirim`,
        run: async () => {
          const when = new Date(Date.now() + sec * 1000);
          const nid = await scheduleNotification(label, when);
          addReminder(label, when.getTime(), nid);
          return `${human} sonra bildirim göndereceğim (iOS'ta Saat uygulamasının zamanlayıcısına erişilemiyor).`;
        },
      };
    },
  },
  calendar_add_event: {
    description: 'Cihaz takvimine etkinlik ekler. start ve end ISO 8601 yerel saat.',
    parameters: { type: 'object', properties: { title: { type: 'string' }, start: { type: 'string' }, end: { type: 'string' }, location: { type: 'string' } }, required: ['title', 'start'] },
    validate: (a) => {
      const title = str(a.title, 200);
      const start = str(a.start) ? new Date(String(a.start)) : null;
      if (!title || !start || isNaN(start.getTime())) return 'Etkinlik adı veya başlangıç zamanı belirsiz.';
      const endRaw = str(a.end) ? new Date(String(a.end)) : null;
      const end = endRaw && !isNaN(endRaw.getTime()) && endRaw > start ? endRaw : new Date(start.getTime() + 60 * 60000);
      return {
        name: 'calendar_add_event', args: a, needsConfirm: true, summary: `Takvime ekle: “${title}” — ${fmtDate(start)}`,
        run: async () => {
          const perm = await Calendar.requestCalendarPermissions();
          if (!perm.granted) throw new Error('Takvim izni verilmedi.');
          const cal = await pickWritableCalendar();
          await cal.createEvent({ title, startDate: start, endDate: end, location: str(a.location) ?? undefined });
          return `Takvime eklendi: “${title}”, ${fmtDate(start)}.`;
        },
      };
    },
  },
  calendar_list_events: {
    description: 'Önümüzdeki günlerdeki takvim etkinliklerini listeler.',
    parameters: { type: 'object', properties: { days: { type: 'number', description: '1-30 arası' } } },
    validate: (a) => {
      const days = Math.min(30, Math.max(1, num(a.days) ?? 1));
      return {
        name: 'calendar_list_events', args: a, needsConfirm: false, summary: `Önümüzdeki ${days} günün etkinlikleri`,
        run: async () => {
          const perm = await Calendar.requestCalendarPermissions();
          if (!perm.granted) throw new Error('Takvim izni verilmedi.');
          const cals = await Calendar.getCalendars();
          const from = new Date();
          const to = new Date(Date.now() + days * 86400000);
          const ev = await Calendar.listEvents(cals, from, to);
          if (!ev.length) return `Önümüzdeki ${days} gün için takvimde etkinlik yok.`;
          return ev
            .sort((x, y) => new Date(x.startDate).getTime() - new Date(y.startDate).getTime())
            .slice(0, 15)
            .map((e) => `• ${fmtDate(new Date(e.startDate))} — ${e.title}`)
            .join('\n');
        },
      };
    },
  },
  open_app: {
    description: `Desteklenen bir uygulamayı açar. app: ${Object.keys(ANDROID_APPS).join(', ')}`,
    parameters: { type: 'object', properties: { app: { type: 'string' } }, required: ['app'] },
    validate: (a) => {
      const app = str(a.app, 40)?.toLocaleLowerCase('tr-TR');
      if (!app) return 'Hangi uygulamanın açılacağı belirsiz.';
      if (Platform.OS === 'android') {
        const target = ANDROID_APPS[app];
        if (!target) return `“${app}” desteklenen uygulamalar listesinde yok.`;
        return {
          name: 'open_app', args: a, needsConfirm: true, summary: `“${app}” uygulamasını aç`,
          run: async () => {
            if (target.includes('.action.')) await IntentLauncher.startActivityAsync(target);
            else IntentLauncher.openApplication(target);
            return `${app} açılıyor.`;
          },
        };
      }
      const url = IOS_APPS[app];
      if (!url) return `“${app}” iOS'ta desteklenen uygulamalar listesinde yok.`;
      return {
        name: 'open_app', args: a, needsConfirm: true, summary: `“${app}” uygulamasını aç`,
        run: async () => {
          if (!(await Linking.canOpenURL(url))) return `${app} bu cihazda yüklü görünmüyor.`;
          await Linking.openURL(url);
          return `${app} açılıyor.`;
        },
      };
    },
  },
  device_status: {
    description: 'Pil, depolama ve bellek durumunu gösterir.',
    parameters: { type: 'object', properties: {} },
    validate: (a) => ({
      name: 'device_status', args: a, needsConfirm: false, summary: 'Cihaz durumu',
      run: async () => {
        const hw = await analyzeHardware();
        const bat = hw.battery && hw.battery.level >= 0 ? `%${Math.round(hw.battery.level * 100)}${hw.battery.charging ? ' (şarj oluyor)' : ''}` : 'bilinmiyor';
        return `Pil: ${bat}\nBoş depolama: ${formatBytes(hw.freeStorage)} / ${formatBytes(hw.totalStorage)}\nRAM: ${formatBytes(hw.totalRam)}\nHızlandırma: ${hw.accelerators.join(', ')}`;
      },
    }),
  },
  remember: {
    description: 'Kullanıcı açıkça "hatırla/kaydet" dediğinde bir bilgiyi kalıcı hafızaya kaydeder.',
    parameters: { type: 'object', properties: { content: { type: 'string' } }, required: ['content'] },
    validate: (a) => {
      const content = str(a.content, 500);
      if (!content) return 'Kaydedilecek bilgi belirsiz.';
      return { name: 'remember', args: a, needsConfirm: true, summary: `Hafızaya kaydet: “${content}”`, run: async () => { addMemory(content); return 'Hafızama kaydettim. Hafıza ekranından düzenleyebilir veya silebilirsin.'; } };
    },
  },
};

async function pickWritableCalendar() {
  if (Platform.OS === 'ios') return Calendar.getDefaultCalendarSync();
  const cals = await Calendar.getCalendars();
  const writable = cals.filter((c) => c.allowsModifications);
  const primary = writable.find((c) => c.isPrimary) ?? writable[0];
  if (!primary) throw new Error('Yazılabilir bir takvim bulunamadı. Telefonunuza bir Google hesabı veya takvim ekleyin.');
  return primary;
}

/** llama.rn'e verilecek OpenAI uyumlu araç tanımları. */
export function toolSchemas(): object[] {
  return Object.entries(TOOLS).map(([name, t]) => ({ type: 'function', function: { name, description: t.description, parameters: t.parameters } }));
}

/** Modelin önerdiği çağrıyı doğrular. Geçersizse kullanıcıya açıklama metni döner. */
export function prepareTool(call: ToolCall): PreparedTool | string {
  const def = TOOLS[call.name];
  if (!def) return `Bilinmeyen bir işlem istendi (“${call.name}”); güvenlik nedeniyle reddedildi.`;
  let args: Record<string, unknown>;
  try {
    const parsed = JSON.parse(call.arguments || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    args = parsed;
  } catch {
    return 'İşlem parametreleri anlaşılamadı; işlem yapılmadı.';
  }
  return def.validate(args);
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});
