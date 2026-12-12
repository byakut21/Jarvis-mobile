import { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { Badge, Btn, Card, Progress, Row, Screen } from '@/components/ui';
import { JarvisCore } from '@/components/JarvisCore';
import { Waveform } from '@/components/Waveform';
import { MicButton } from '@/components/MicButton';
import { useHardware } from '@/hooks/useHardware';
import { appStore } from '@/lib/store';
import { chatStore, sendMessage, stopAll } from '@/lib/chat';
import { downloadStore, isInstalled, startDownload } from '@/lib/downloads';
import { getModel } from '@/lib/catalog';
import { getSettings, setSetting } from '@/lib/db';
import { formatBytes, recommendSttModelId } from '@/lib/hardware';
import { loadModel } from '@/lib/llm';
import { C, F } from '@/theme';

export default function Dashboard() {
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const status = appStore.use((s) => s.status);
  const activeId = appStore.use((s) => s.activeModelId);
  const gpuInfo = appStore.use((s) => s.gpuInfo);
  const loadProgress = appStore.use((s) => s.loadProgress);
  const lastError = appStore.use((s) => s.lastError);
  const dl = downloadStore.use((s) => s.items);
  const messages = chatStore.use((s) => s.messages);
  const busy = chatStore.use((s) => s.busy);
  const { hw, recommended } = useHardware();
  const [online, setOnline] = useState<boolean | null>(null);
  const settings = getSettings();

  useEffect(() => NetInfo.addEventListener((s) => setOnline(!!s.isConnected && s.isInternetReachable !== false)), []);

  const llmId = settings.llmModelId;
  const llmInstalled = !!llmId && isInstalled(llmId);
  const sttInstalled = isInstalled(settings.sttModelId);
  const ttsInstalled = isInstalled(settings.ttsModelId);
  const offlineReady = llmInstalled && sttInstalled && ttsInstalled;
  const lastReply = [...messages].reverse().find((m) => m.role === 'assistant');
  const anyDownloading = Object.values(dl).some((d) => ['resolving', 'downloading', 'verifying', 'extracting'].includes(d.phase));

  async function setupRecommended() {
    if (!recommended || !hw) return;
    const llm = recommended.model.id;
    const stt = recommendSttModelId(hw);
    setSetting('llmModelId', llm);
    setSetting('sttModelId', stt);
    for (const id of [llm, stt, settings.ttsModelId]) if (!isInstalled(id)) startDownload(id);
  }

  const core = (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <JarvisCore size={landscape ? Math.min(220, height * 0.55) : Math.min(260, width * 0.68)} />
      <Waveform />
      {status === 'loading-model' ? <Progress value={loadProgress} color={C.warn} /> : null}
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <MicButton onText={(t) => sendMessage(t, { fromVoice: true })} disabled={!llmInstalled || busy} />
        {busy || status === 'speaking' ? <Btn label="Durdur" kind="danger" small onPress={stopAll} /> : null}
      </View>
    </View>
  );

  const panels = (
    <View style={{ gap: 14, flex: 1 }}>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {offlineReady ? <Badge text="ÇEVRİMDIŞI KULLANIMA HAZIR" color={C.ok} /> : <Badge text="KURULUM GEREKLİ" color={C.warn} />}
        {online === false ? <Badge text="İNTERNET YOK" color={C.dim} /> : null}
        {activeId ? <Badge text={appStore.get().gpu ? 'GPU' : 'CPU'} color={C.cyan} /> : null}
      </View>

      {lastError ? (
        <Card>
          <Text style={[F.body, { color: C.warn }]}>{lastError}</Text>
          <Btn label="Kapat" kind="ghost" small onPress={() => appStore.set({ lastError: null })} />
        </Card>
      ) : null}

      {lastReply?.content ? (
        <Card title="Son yanıt">
          <Text style={F.body} numberOfLines={6}>
            {lastReply.content}
          </Text>
          <Btn label="Sohbete git" kind="ghost" small onPress={() => router.navigate('/chat')} />
        </Card>
      ) : null}

      {!llmInstalled ? (
        <Card title="İlk kurulum">
          {hw ? (
            <>
              <Text style={F.body}>
                Cihazınız analiz edildi: {formatBytes(hw.totalRam)} RAM, {formatBytes(hw.freeStorage)} boş alan, {hw.accelerators.join(', ')}.
              </Text>
              {recommended ? (
                <Text style={F.body}>
                  Önerilen model: <Text style={{ color: C.cyan, fontWeight: '700' }}>{recommended.model.name}</Text> — {recommended.reason}
                </Text>
              ) : null}
              <Text style={F.small}>
                Yapay zekâ modeli, Türkçe ses tanıma ve Türkçe ses modeli indirilecek (toplam ~
                {formatBytes((recommended?.model.approxBytes ?? 0) + (getModel(recommendSttModelId(hw))?.approxBytes ?? 0) + 67e6)}). Wi-Fi önerilir. Sonrasında internet gerekmez.
              </Text>
              <Btn label={anyDownloading ? 'İndiriliyor…' : 'Önerilen kurulumu başlat'} onPress={setupRecommended} disabled={anyDownloading} />
            </>
          ) : (
            <Text style={F.small}>Donanım analiz ediliyor…</Text>
          )}
          <Btn label="Modelleri elle seç" kind="ghost" small onPress={() => router.push('/models')} />
        </Card>
      ) : !activeId && status !== 'loading-model' ? (
        <Card title="Model">
          <Text style={F.body}>{getModel(llmId!)?.name} indirildi ama henüz belleğe yüklenmedi.</Text>
          <Btn label="Modeli yükle" onPress={() => loadModel(llmId!).catch((e) => appStore.set({ lastError: e.message }))} />
        </Card>
      ) : null}

      <Card title="Durum">
        <Row label="Aktif model" value={activeId ? getModel(activeId)?.name ?? activeId : 'Yüklü değil'} />
        <Row label="Hızlandırma" value={gpuInfo || '—'} />
        <Row label="Ses tanıma" value={sttInstalled ? getModel(settings.sttModelId)?.name ?? '' : 'İndirilmedi'} valueColor={sttInstalled ? undefined : C.warn} />
        <Row label="Seslendirme" value={ttsInstalled ? 'Piper Türkçe (dfki)' : 'İndirilmedi'} valueColor={ttsInstalled ? undefined : C.warn} />
        {hw ? <Row label="Bellek" value={`${formatBytes(hw.totalRam)} toplam · ~${formatBytes(hw.usableRam)} kullanılabilir`} /> : null}
      </Card>

      <View style={styles.links}>
        <Btn label="Modeller" kind="ghost" small onPress={() => router.push('/models')} />
        <Btn label="Sistem" kind="ghost" small onPress={() => router.push('/system')} />
        <Btn label="Geçmiş" kind="ghost" small onPress={() => router.push('/history')} />
      </View>
    </View>
  );

  return (
    <Screen>
      <Text style={[F.title, { textAlign: 'center', letterSpacing: 6 }]}>J.A.R.V.I.S</Text>
      {landscape ? (
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {core}
          {panels}
        </View>
      ) : (
        <>
          {core}
          {panels}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', gap: 10, justifyContent: 'center', flexWrap: 'wrap' },
});
