import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Btn, Card, Screen } from '@/components/ui';
import { MicButton } from '@/components/MicButton';
import { Waveform } from '@/components/Waveform';
import { chatStore, confirmPending, newConversation, sendMessage, stopAll, type UiMessage } from '@/lib/chat';
import { appStore, STATUS_LABEL } from '@/lib/store';
import { speak, ttsReady } from '@/lib/tts';
import { C, F, R } from '@/theme';

export default function ChatScreen() {
  const messages = chatStore.use((s) => s.messages);
  const busy = chatStore.use((s) => s.busy);
  const pending = chatStore.use((s) => s.pending);
  const tps = chatStore.use((s) => s.tokensPerSecond);
  const status = appStore.use((s) => s.status);
  const [text, setText] = useState('');
  const list = useRef<FlatList<UiMessage>>(null);

  useEffect(() => {
    const t = setTimeout(() => list.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(t);
  }, [messages]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    sendMessage(t);
  };

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <View>
            <Text style={F.title}>Sohbet</Text>
            <Text style={F.small}>
              {STATUS_LABEL[status]}
              {tps > 0 ? ` · ${tps.toFixed(1)} token/sn` : ''}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Geçmiş" kind="ghost" small onPress={() => router.push('/history')} />
            <Btn label="Yeni" small onPress={newConversation} disabled={busy} />
          </View>
        </View>

        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 14, gap: 10, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[F.body, { color: C.dim, textAlign: 'center' }]}>
                JARVIS'e yazarak veya mikrofona basılı tutarak konuşabilirsin.{'\n\n'}Örnek: “Yarın 9'da toplantıyı hatırlat”, “Alışveriş listesi notu oluştur”, “Pil durumu nedir?”
              </Text>
            </View>
          }
          renderItem={({ item }) => <Bubble m={item} />}
        />

        {pending ? (
          <Card title="Onay gerekiyor" style={{ marginHorizontal: 14, marginBottom: 8 }}>
            <Text style={F.body}>{pending.summary}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Btn label="Onayla" onPress={() => confirmPending(true)} />
              </View>
              <View style={{ flex: 1 }}>
                <Btn label="İptal" kind="ghost" onPress={() => confirmPending(false)} />
              </View>
            </View>
          </Card>
        ) : null}

        {status === 'listening' || status === 'speaking' ? <Waveform height={28} /> : null}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="Mesajını yaz…"
            placeholderTextColor={C.faint}
            multiline
            maxLength={4000}
            editable={!busy}
          />
          {busy || status === 'speaking' ? (
            <Pressable accessibilityLabel="Durdur" onPress={stopAll} style={[styles.iconBtn, { borderColor: C.bad }]}>
              <Ionicons name="stop" size={22} color={C.bad} />
            </Pressable>
          ) : text.trim() ? (
            <Pressable accessibilityLabel="Gönder" onPress={send} style={styles.iconBtn}>
              <Ionicons name="arrow-up" size={22} color={C.text} />
            </Pressable>
          ) : (
            <MicButton size={46} onText={(t) => sendMessage(t, { fromVoice: true })} />
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Bubble({ m }: { m: UiMessage }) {
  const mine = m.role === 'user';
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
      <Text style={[F.body, mine && { color: '#F4FAFF' }]} selectable>
        {m.content || (m.streaming ? '…' : '')}
      </Text>
      {!mine && !m.streaming && m.content && ttsReady() ? (
        <Pressable accessibilityLabel="Sesli oku" onPress={() => speak(m.content).catch(() => {})} style={{ alignSelf: 'flex-end', marginTop: 4 }}>
          <Ionicons name="volume-medium-outline" size={18} color={C.dim} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 },
  empty: { flex: 1, justifyContent: 'center', padding: 24 },
  bubble: { maxWidth: '86%', padding: 12, borderRadius: R.md, borderWidth: 1 },
  mine: { alignSelf: 'flex-end', backgroundColor: 'rgba(46,155,255,0.22)', borderColor: 'rgba(46,155,255,0.45)' },
  theirs: { alignSelf: 'flex-start', backgroundColor: C.panel, borderColor: C.panelBorder },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: C.panelBorder },
  input: { flex: 1, color: C.text, fontSize: 16, maxHeight: 140, minHeight: 46, paddingHorizontal: 14, paddingVertical: 12, borderRadius: R.md, borderWidth: 1, borderColor: C.panelBorder, backgroundColor: 'rgba(255,255,255,0.03)' },
  iconBtn: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: C.blue, alignItems: 'center', justifyContent: 'center' },
});
