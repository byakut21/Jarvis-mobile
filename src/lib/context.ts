import { getMessages, getSettings, listMemories, searchMessages, type Message } from './db';
import type { ChatMsg } from './llm';

/**
 * Modele gönderilecek bağlamı seçer. Konuşmanın tamamı yerine:
 *  - sistem talimatı + güncel tarih/saat,
 *  - kullanıcının kaydettiği hafıza kayıtlarından ilgili olanlar,
 *  - eski sohbetlerden anahtar kelimeyle eşleşen birkaç mesaj,
 *  - mevcut sohbetin bütçeye sığan son mesajları
 * eklenir. Türkçede 1 token ≈ 3.5 karakter kabul edilir.
 */
const CHARS_PER_TOKEN = 3.5;

const STOP = new Set(
  've veya ile ama fakat için gibi bir bu şu o ne neden nasıl mi mı mu mü de da ki ben sen biz siz onlar bana sana beni seni çok daha en olan olarak var yok evet hayır lütfen şimdi bugün yarın'.split(' '),
);

export function keywords(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLocaleLowerCase('tr-TR')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !STOP.has(w))
        .map((w) => w.slice(0, 6)), // basit kök: Türkçe ekleri kırp
    ),
  ).slice(0, 8);
}

export function buildContext(conversationId: number, userText: string, nCtx: number): ChatMsg[] {
  const s = getSettings();
  const budgetChars = Math.floor(nCtx * 0.55 * CHARS_PER_TOKEN); // kalan kısım yanıt + araç tanımları için
  const kw = keywords(userText);
  const now = new Date();

  let system = s.systemPrompt.trim();
  system += `\n\nŞu anki tarih ve saat: ${now.toLocaleString('tr-TR', { dateStyle: 'full', timeStyle: 'short' })} (ISO: ${toLocalIso(now)}).`;
  if (s.userName) system += `\nKullanıcının adı: ${s.userName}.`;
  system +=
    '\nTelefonda işlem gerektiğinde yalnızca sana verilen araçları kullan. Araç yoksa yapamayacağını açıkça söyle; yapmış gibi davranma.';

  if (s.memoryEnabled) {
    const mems = listMemories();
    const scored = mems
      .map((m) => ({ m, score: kw.reduce((a, k) => a + (m.content.toLocaleLowerCase('tr-TR').includes(k) ? 1 : 0), 0) }))
      .sort((a, b) => b.score - a.score || b.m.updated_at - a.m.updated_at);
    const picked: string[] = [];
    let used = 0;
    for (const { m } of scored) {
      if (used + m.content.length > 1500) break;
      picked.push(`- ${m.content}`);
      used += m.content.length;
    }
    if (picked.length) system += `\n\nKullanıcı hakkında kaydedilmiş bilgiler (kullanıcı kontrolünde):\n${picked.join('\n')}`;

    const past = searchMessages(kw, conversationId, 4);
    if (past.length) {
      system += `\n\nEski sohbetlerden ilgili notlar:\n${past.map((p) => `- (${p.role === 'user' ? 'kullanıcı' : 'JARVIS'}) ${p.content.slice(0, 200)}`).join('\n')}`;
    }
  }

  const history = getMessages(conversationId).filter((m) => m.role === 'user' || m.role === 'assistant');
  const out: ChatMsg[] = [];
  let used = system.length;
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i] as Message;
    if (used + m.content.length > budgetChars) break;
    out.unshift({ role: m.role as 'user' | 'assistant', content: m.content });
    used += m.content.length;
  }
  return [{ role: 'system', content: system }, ...out];
}

function toLocalIso(d: Date) {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${sign}${pad(off / 60)}:${pad(off % 60)}`;
}
