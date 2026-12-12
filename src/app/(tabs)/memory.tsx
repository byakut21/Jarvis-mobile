import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Btn, Card, Row, Screen } from '@/components/ui';
import { addMemory, deleteMemory, getSettings, listConversations, listMemories, setSetting, updateMemory, wipeAllMemory, type Memory } from '@/lib/db';
import { newConversation } from '@/lib/chat';
import { C, F, R } from '@/theme';

export default function MemoryScreen() {
  const [items, setItems] = useState<Memory[]>([]);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [enabled, setEnabled] = useState(getSettings().memoryEnabled);
  const [convCount, setConvCount] = useState(0);

  const reload = useCallback(() => {
    setItems(listMemories());
    setConvCount(listConversations().length);
  }, []);
  useFocusEffect(reload);

  const save = () => {
    const t = text.trim();
    if (!t) return;
    if (editing) updateMemory(editing, t);
    else addMemory(t);
    setText('');
    setEditing(null);
    reload();
  };

  return (
    <Screen>
      <Text style={F.title}>Kalıcı hafıza</Text>
      <Text style={F.small}>
        JARVIS yalnızca burada gördüğün bilgileri hatırlar. Her şey bu telefonda saklanır, hiçbir sunucuya gönderilmez. Her mesajda tüm geçmiş yerine yalnızca konuyla ilgili kayıtlar modele eklenir.
      </Text>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={F.body}>Hafızayı sohbette kullan</Text>
          <Switch
            value={enabled}
            onValueChange={(v) => {
              setEnabled(v);
              setSetting('memoryEnabled', v);
            }}
            trackColor={{ true: C.blue, false: C.faint }}
          />
        </View>
        <Row label="Kayıtlı bilgi" value={String(items.length)} />
        <Row label="Kayıtlı sohbet" value={String(convCount)} />
      </Card>

      <Card title={editing ? 'Bilgiyi düzenle' : 'Yeni bilgi ekle'}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Ör. Kahvemi şekersiz içerim."
          placeholderTextColor={C.faint}
          multiline
          maxLength={500}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label={editing ? 'Kaydet' : 'Ekle'} onPress={save} disabled={!text.trim()} />
          {editing ? <Btn kind="ghost" label="Vazgeç" onPress={() => { setEditing(null); setText(''); }} /> : null}
        </View>
      </Card>

      {items.map((m) => (
        <Card key={m.id}>
          <Text style={F.body}>{m.content}</Text>
          <Text style={F.small}>{new Date(m.updated_at).toLocaleDateString('tr-TR')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn small kind="ghost" label="Düzenle" onPress={() => { setEditing(m.id); setText(m.content); }} />
            <Btn
              small
              kind="danger"
              label="Sil"
              onPress={() => {
                deleteMemory(m.id);
                reload();
              }}
            />
          </View>
        </Card>
      ))}

      <Btn
        kind="danger"
        label="Tüm hafızayı ve sohbetleri sil"
        onPress={() =>
          Alert.alert('Her şeyi sil', 'Kayıtlı tüm bilgiler ve sohbet geçmişi kalıcı olarak silinecek. Notlar ve görevler korunur. Emin misin?', [
            { text: 'Vazgeç', style: 'cancel' },
            {
              text: 'Hepsini sil',
              style: 'destructive',
              onPress: () => {
                wipeAllMemory();
                newConversation();
                reload();
              },
            },
          ])
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { color: C.text, fontSize: 15, borderWidth: 1, borderColor: C.panelBorder, borderRadius: R.sm, padding: 10, minHeight: 60 },
});
