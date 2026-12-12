import { Text } from 'react-native';
import { Btn, Card, Progress, Row, Screen } from '@/components/ui';
import { useHardware } from '@/hooks/useHardware';
import { appStore } from '@/lib/store';
import { formatBytes } from '@/lib/hardware';
import { C, F } from '@/theme';

export default function SystemScreen() {
  const { hw, refresh, error } = useHardware();
  const gpuInfo = appStore.use((s) => s.gpuInfo);
  if (!hw) {
    return (
      <Screen edges={['bottom']}>
        <Text style={F.body}>{error ?? 'Donanım analiz ediliyor…'}</Text>
      </Screen>
    );
  }
  const usedStorage = hw.totalStorage - hw.freeStorage;
  return (
    <Screen edges={['bottom']}>
      <Card title="Cihaz">
        <Row label="Model" value={`${hw.manufacturer} ${hw.model}`.trim()} />
        <Row label="İşletim sistemi" value={`${hw.os} ${hw.osVersion}`} />
        <Row label="İşlemci mimarisi" value={hw.abis.join(', ') || (hw.os === 'iOS' ? 'arm64' : '—')} />
        {hw.isEmulator ? <Row label="Not" value="Emülatör — performans gerçek cihazı yansıtmaz" valueColor={C.warn} /> : null}
      </Card>
      <Card title="Bellek">
        <Row label="Toplam RAM" value={formatBytes(hw.totalRam)} />
        <Row label="Yapay zekâ için kullanılabilir (tahmini)" value={formatBytes(hw.usableRam)} />
        <Row label="JARVIS'in kullandığı" value={formatBytes(hw.appUsedRam)} />
        {hw.lowRamDevice ? <Row label="Uyarı" value="Sistem bu cihazı düşük RAM'li olarak işaretliyor" valueColor={C.warn} /> : null}
        <Progress value={hw.totalRam ? hw.appUsedRam / hw.totalRam : 0} />
      </Card>
      <Card title="Depolama">
        <Row label="Toplam" value={formatBytes(hw.totalStorage)} />
        <Row label="Boş" value={formatBytes(hw.freeStorage)} />
        <Progress value={hw.totalStorage ? usedStorage / hw.totalStorage : 0} color={hw.freeStorage < 2e9 ? C.warn : C.blue} />
      </Card>
      <Card title="Hızlandırma">
        <Row label="Kullanılabilir" value={hw.accelerators.join(', ')} />
        <Row label="Aktif model" value={gpuInfo || 'Model yüklü değil'} />
      </Card>
      <Card title="Pil">
        {hw.battery && hw.battery.level >= 0 ? (
          <>
            <Row label="Seviye" value={`%${Math.round(hw.battery.level * 100)}`} />
            <Row label="Şarj" value={hw.battery.charging ? 'Şarj oluyor' : 'Şarjda değil'} />
            <Row label="Güç tasarrufu" value={hw.battery.lowPower ? 'Açık — yanıtlar kısaltılır' : 'Kapalı'} />
          </>
        ) : (
          <Text style={F.small}>Pil bilgisi bu cihazda okunamıyor.</Text>
        )}
      </Card>
      <Text style={F.small}>
        Android ve iOS, uygulamalara anlık boş RAM bilgisini güvenilir biçimde vermez. "Kullanılabilir" değer toplam RAM ve sistem payına göre tahmin edilir; bir model bu cihazda yüklenemezse bu sonuç kaydedilir ve öneriler buna göre güncellenir.
      </Text>
      <Btn label="Yeniden analiz et" kind="ghost" onPress={refresh} />
    </Screen>
  );
}
