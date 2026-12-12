import {
  addMessage,
  createConversation,
  getMessages,
  getSettings,
  renameConversation,
  updateMessage,
  type Message,
} from './db';
import { buildContext } from './context';
import { generate, isLoaded, loadModel, stopGeneration } from './llm';
import { appStore, createStore } from './store';
import { prepareTool, toolSchemas, type PreparedTool } from './tools';
import { speak, stopSpeaking, ttsReady } from './tts';
import { describeError } from './errors';

export interface UiMessage {
  id: number;
  role: Message['role'];
  content: string;
  streaming?: boolean;
}

export const chatStore = createStore({
  conversationId: null as number | null,
  messages: [] as UiMessage[],
  busy: false,
  pending: null as (PreparedTool & { messageId: number }) | null,
  tokensPerSecond: 0,
});

export function openConversation(id: number) {
  chatStore.set({ conversationId: id, messages: getMessages(id).filter((m) => m.role !== 'system'), pending: null });
}

export function newConversation() {
  stopSpeaking();
  chatStore.set({ conversationId: null, messages: [], pending: null });
}

function pushMsg(m: UiMessage) {
  chatStore.set((s) => ({ messages: [...s.messages, m] }));
}
function setMsg(id: number, content: string, streaming = false) {
  chatStore.set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, content, streaming } : m)) }));
}

export async function sendMessage(text: string, opts: { fromVoice?: boolean } = {}) {
  const t = text.trim();
  if (!t || chatStore.get().busy) return;
  stopSpeaking();
  const settings = getSettings();

  let convId = chatStore.get().conversationId;
  if (!convId) {
    convId = createConversation(t.slice(0, 40));
    chatStore.set({ conversationId: convId });
  }
  const userId = addMessage(convId, 'user', t);
  pushMsg({ id: userId, role: 'user', content: t });

  chatStore.set({ busy: true, pending: null });
  const asstId = addMessage(convId, 'assistant', '');
  pushMsg({ id: asstId, role: 'assistant', content: '', streaming: true });

  try {
    if (!isLoaded()) {
      const id = settings.llmModelId;
      if (!id) throw new Error('Henüz bir yapay zekâ modeli seçilmedi. Model Yönetimi ekranından bir model indirip etkinleştirin.');
      await loadModel(id);
    }
    appStore.set({ status: 'thinking' });
    const ctxMsgs = buildContext(convId, t, settings.contextLength).slice(0, -1); // son boş asistan mesajını çıkar
    let last = 0;
    const res = await generate(
      ctxMsgs,
      (partial) => {
        const n = Date.now();
        if (n - last > 50) {
          last = n;
          setMsg(asstId, partial, true);
        }
      },
      toolSchemas(),
    );
    chatStore.set({ tokensPerSecond: res.tokensPerSecond });

    let reply = res.content.trim();
    const toolOutputs: string[] = [];
    for (const call of res.toolCalls.slice(0, 3)) {
      const prepared = prepareTool(call);
      if (typeof prepared === 'string') {
        toolOutputs.push(prepared);
      } else if (prepared.needsConfirm) {
        chatStore.set({ pending: { ...prepared, messageId: asstId } });
        toolOutputs.push(`Onayını bekliyorum: ${prepared.summary}`);
        break;
      } else {
        try {
          toolOutputs.push(await prepared.run());
        } catch (e) {
          toolOutputs.push(`İşlem yapılamadı: ${describeError(e)}`);
        }
      }
    }
    if (toolOutputs.length) reply = [reply, ...toolOutputs].filter(Boolean).join('\n\n');
    if (!reply) reply = res.stopped ? '(Yanıt durduruldu.)' : 'Bir yanıt oluşturamadım, lütfen farklı şekilde sorar mısın?';

    updateMessage(asstId, reply);
    setMsg(asstId, reply, false);
    appStore.set({ status: 'idle' });

    if (getMessages(convId).length <= 2) renameConversation(convId, t.slice(0, 40));
    if ((settings.speakReplies || opts.fromVoice) && ttsReady() && !chatStore.get().pending) {
      speak(reply).catch((e) => appStore.set({ lastError: describeError(e) }));
    }
  } catch (e) {
    const msg = describeError(e);
    updateMessage(asstId, `⚠️ ${msg}`);
    setMsg(asstId, `⚠️ ${msg}`, false);
    appStore.set({ status: isLoaded() ? 'idle' : 'no-model', lastError: msg });
  } finally {
    chatStore.set({ busy: false });
  }
}

export async function confirmPending(approve: boolean) {
  const p = chatStore.get().pending;
  const convId = chatStore.get().conversationId;
  if (!p || !convId) return;
  chatStore.set({ pending: null });
  let out: string;
  if (!approve) out = 'Tamam, işlemi iptal ettim.';
  else {
    try {
      out = await p.run();
    } catch (e) {
      out = `İşlem yapılamadı: ${describeError(e)}`;
    }
  }
  const id = addMessage(convId, 'assistant', out);
  pushMsg({ id, role: 'assistant', content: out });
}

export async function stopAll() {
  await stopGeneration();
  stopSpeaking();
}
