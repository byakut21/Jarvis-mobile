import { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { Badge, Btn, Card, Progress, Row, Screen } from '@/components/ui';
import { useHardware } from '@/hooks/useHardware';
import { LLM_MODELS, STT_MODELS, TTS_MODELS, type CatalogModel } from '@/lib/catalog';
import { cancelDownload, deleteModel, downloadStore, isInstalled, pauseDownload, startDownload } from '@/lib/downloads';
import { getModelState, getSettings, setSetting } from '@/lib/db';
import { estimateRuntimeBytes, formatBytes, type Fit } from '@/lib/hardware';
import { loadModel, loadedModelId, unloadModel } from '@/lib/llm';
import { releaseStt } from '@/lib/stt';
import { appStore } from '@/lib/store';
import { C, F } from '@/theme';

const FIT_LABEL: Record<Fit, [string, string]> = {
  good: ['UYUMLU', C.ok],
  tight: ['SINIRDA', C.warn],
  no: ['UYGUN DEĞİL', C.bad],
  failed: ['YÜKLENEMEDİ', C.bad],
};

export default function ModelsScreen() {
  const { fits, recommended, refresh } = useHardware();
  const items = downloadStore.use((s) => s.items);
  const activeId = appStore.use((s) => s.activeModelId);
  const [, force] = useState(0);
  const s = getSettings();

  const card = (m: CatalogModel) => {
    const st = items[m.id];
    const installed = isInstalled(m.id);
    const ms = getModelState(m.id);
    const fit = fits.find((f) => f.model.id === m.id);
    const selected = m.kind === 'llm' ? s.llmModelId === m.id : m.kind === 'stt' ? s.sttModelId === m.id : s.ttsModelId === m.id;
    const active = m.kind === 'llm' && activeId === m.id;
    const busy = st && ['resolving', 'downloading', 'verifying', 'extracting'].includes(st.phase);

    const activate = async () => {
      if (m.kind === 'llm') {
        setSetting('llmModelId', m.id);
        force((x) => x + 1);
        try {
          await loadModel(m.id, { force: true });
        } catch (e) {
          Alert.alert('Model yüklenemedi', e instanceof Error ? e.message : String(e));
        }
        refresh();
      } else if (m.kind === 'stt') {
        setSetting('sttModelId', m.id);
        await releaseStt();
        force((x) => x + 1);
      }
    };

    const remove = () =>
      Alert.alert('Modeli sil', `${m.name} cihazdan silinsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            if (loadedModelId() === m.id) await unloadModel();
            if (m.kind === 'stt') await releaseStt();
            await deleteModel(m.id);
            refresh();
          },
        },
      ]);

    return (
      <Card key={m.id}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <Text style={[F.body, { fontWeight: '700', flex: 1 }]}>{m.name}</Text>
          {fit ? <Badge text={FIT_LABEL[fit.fit][0]} color={FIT_LABEL[fit.fit][1]} /> : null}
        </View>
        {recommended?.model.id === m.id ? <Badge text="ÖNERİLEN" color={C.cyan} /> : null}
        {m.params ? <Row label="Parametre" value={`${m.params}${m.quant ? ` · ${m.quant}` : ''}`} /> : null}
        <Row label="İndirme boyutu" value={ms ? formatBytes(ms.bytes) : `~${formatBytes(st?.total || m.approxBytes)}`} />
        {m.kind === 'llm' ? <Row label="Tahmini bellek" value={`~${formatBytes(estimateRuntimeBytes(m, s.contextLength, ms?.bytes))} (${s.contextLength} bağlam)`} /> : null}
        {fit ? <Text style={F.small}>{fit.reason}</Text> : null}
        {m.note ? <Text style={F.small}>{m.note}</Text> : null}
        <Text style={[F.small, { color: C.faint }]} onPress={() => Linking.openURL(m.licenseUrl)}>
          Lisans: {m.license} ↗
        </Text>
        <Row
          label="Durum"
          value={
            active
              ? 'Etkin (bellekte)'
              : installed
                ? `İndirildi${ms?.verified ? ' · SHA-256 doğrulandı' : ''}${selected ? ' · seçili' : ''}`
                : st?.phase === 'resolving'
                  ? 'Bağlantı doğrulanıyor…'
                  : st?.phase === 'downloading'
                    ? `İndiriliyor %${st.total ? Math.floor((st.received / st.total) * 100) : 0}`
                    : st?.phase === 'paused'
                      ? 'Duraklatıldı'
                      : st?.phase === 'verifying'
                        ? 'Bütünlük doğrulanıyor…'
                        : st?.phase === 'extracting'
                          ? 'Arşiv açılıyor…'
                          : st?.phase === 'error'
                            ? 'Hata'
                            : 'İndirilmedi'
          }
          valueColor={active ? C.ok : st?.phase === 'error' ? C.bad : undefined}
        />
        {st && (st.phase === 'downloading' || st.phase === 'paused') ? (
          <>
            <Progress value={st.total ? st.received / st.total : 0} />
            <Text style={F.small}>
              {formatBytes(st.received)} / {formatBytes(st.total)}
            </Text>
          </>
        ) : null}
        {st?.phase === 'error' && st.error ? <Text style={[F.small, { color: C.bad }]}>{st.error}</Text> : null}

        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {!installed && !busy && st?.phase !== 'paused' ? <Btn small label={st?.phase === 'error' ? 'Yeniden dene' : 'İndir'} onPress={() => startDownload(m.id)} /> : null}
          {st?.phase === 'downloading' ? <Btn small kind="ghost" label="Duraklat" onPress={() => pauseDownload(m.id)} /> : null}
          {st?.phase === 'paused' ? <Btn small label="Devam et" onPress={() => startDownload(m.id)} /> : null}
          {busy || st?.phase === 'paused' ? <Btn small kind="danger" label="İptal" onPress={() => cancelDownload(m.id)} /> : null}
          {installed && m.kind !== 'tts' && !active && !(m.kind === 'stt' && selected) ? (
            <Btn small label={m.kind === 'llm' ? 'Etkinleştir' : 'Kullan'} onPress={activate} loading={m.kind === 'llm' && appStore.get().status === 'loading-model' && s.llmModelId === m.id} />
          ) : null}
          {active ? <Btn small kind="ghost" label="Bellekten çıkar" onPress={() => unloadModel()} /> : null}
          {installed ? <Btn small kind="danger" label="Sil" onPress={remove} /> : null}
        </View>
      </Card>
    );
  };

  return (
    <Screen edges={['bottom']}>
      <Text style={F.h2}>Yapay zekâ modeli (Qwen3.5)</Text>
      {LLM_MODELS.map(card)}
      <Text style={F.h2}>Ses tanıma (Whisper)</Text>
      {STT_MODELS.map(card)}
      <Text style={F.h2}>Türkçe seslendirme (Piper)</Text>
      {TTS_MODELS.map(card)}
      <Text style={F.small}>
        Modeller Hugging Face ve sherpa-onnx GitHub sürümlerinden indirilir. İndirme öncesi gerçek dosya boyutu ve SHA-256 değeri kaynaktan okunur, indirme sonrası doğrulanır. İndirilen modeller internet olmadan çalışır.
      </Text>
    </Screen>
  );
}
