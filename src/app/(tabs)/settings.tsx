import { useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Btn, Card, Row, Screen } from '@/components/ui';
import { DEFAULT_SETTINGS, getSettings, setSetting, type Settings } from '@/lib/db';
import { loadModel, loadedModelId } from '@/lib/llm';
import { speak, ttsReady } from '@/lib/tts';
import { appStore } from '@/lib/store';
import { C, F, R } from '@/theme';

const CTX_OPTIONS = [2048, 4096, 8192];
const SPEEDS = [0.85, 1.0, 1.15, 1.3];

export default function SettingsScreen() {
  const [s, setS] = useState<Settings>(getSettings());
  const [needsReload, setNeedsReload] = useState(false);

  function set<K extends keyof Settings>(k: K, v: Settings[K]) {
    setSetting(k, v);
    setS((p) => ({ ...p, [k]: v }));
    if (k === 'contextLength' || k === 'useGpu') setNeedsReload(!!loadedModelId());
  }

  const toggle = (label: string, k: 'speakReplies' | 'useGpu' | 'showThinking', hint?: string) => (
    <View style={{ gap: 2 }}>
      <View style={styles.switchRow}>
        <Text style={F.body}>{label}</Text>
        <Switch value={s[k]} onValueChange={(v) => set(k, v)} trackColor={{ true: C.blue, false: C.faint }} />
      </View>
      {hint ? <Text style={F.small}>{hint}</Text> : null}
    </View>
  );

  return (
    <Screen>
      <Text style={F.title}>Ayarlar</Text>

      <Card title="Kişisel">
        <Text style={F.small}>Adın (JARVIS sana böyle hitap eder)</Text>
        <TextInput style={styles.input} value={s.userName} onChangeText={(v) => set('userName', v)} placeholder="Ör. Burak" placeholderTextColor={C.faint} />
        <Text style={F.small}>JARVIS'in kişiliği (sistem talimatı)</Text>
        <TextInput style={[styles.input, { minHeight: 100 }]} value={s.systemPrompt} onChangeText={(v) => set('systemPrompt', v)} multiline />
        <Btn small kind="ghost" label="Varsayılana döndür" onPress={() => set('systemPrompt', DEFAULT_SETTINGS.systemPrompt)} />
      </Card>

      <Card title="Ses">
        {toggle('Yanıtları sesli oku', 'speakReplies', 'Kapalıyken yalnızca sesli komutlara sesli yanıt verilir.')}
        <Text style={F.small}>Konuşma hızı</Text>
        <View style={styles.chips}>
          {SPEEDS.map((v) => (
            <Btn key={v} small kind={s.ttsSpeed === v ? 'primary' : 'ghost'} label={`${v}x`} onPress={() => set('ttsSpeed', v)} />
          ))}
        </View>
        <Btn small kind="ghost" label="Sesi dene" disabled={!ttsReady()} onPress={() => speak('Merhaba, ben JARVIS. Size nasıl yardımcı olabilirim?').catch(() => {})} />
      </Card>

      <Card title="Yapay zekâ motoru">
        {toggle('GPU hızlandırma', 'useGpu', 'iPhone\'da Metal, uyumlu Android\'lerde OpenCL kullanılır. Sorun yaşarsanız kapatın.')}
        {toggle('Düşünme modunu göster', 'showThinking', 'Açıkken model yanıt vermeden önce uzun düşünür; daha yavaş ve pil tüketimi yüksektir.')}
        <Text style={F.small}>Bağlam uzunluğu (daha uzun = daha çok bellek)</Text>
        <View style={styles.chips}>
          {CTX_OPTIONS.map((v) => (
            <Btn key={v} small kind={s.contextLength === v ? 'primary' : 'ghost'} label={String(v)} onPress={() => set('contextLength', v)} />
          ))}
        </View>
        {needsReload ? (
          <Btn
            label="Modeli yeni ayarlarla yeniden yükle"
            onPress={() => {
              const id = loadedModelId();
              if (id) loadModel(id, { force: true }).catch((e) => appStore.set({ lastError: e.message }));
              setNeedsReload(false);
            }}
          />
        ) : null}
        <Btn small kind="ghost" label="Model yönetimi" onPress={() => router.push('/models')} />
      </Card>

      <Card title="Gizlilik">
        <Row label="Sohbetler ve hafıza" value="Yalnızca bu cihazda" />
        <Row label="Uzak yapay zekâ sunucusu" value="Kullanılmıyor" />
        <Row label="İnternet kullanımı" value="Yalnızca model indirme" />
      </Card>

      <Card title="Hakkında">
        <Row label="Sürüm" value="0.1.0" />
        <Text style={F.small}>
          Modeller: Qwen3.5 (Apache-2.0), Whisper (MIT), Piper Türkçe dfki sesi (CC BY-NC-SA 4.0 — ticari olmayan kullanım). Tasarım ve arayüz öğeleri bu proje için özgün olarak hazırlanmıştır.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { color: C.text, fontSize: 15, borderWidth: 1, borderColor: C.panelBorder, borderRadius: R.sm, padding: 10 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
