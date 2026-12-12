import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { Btn, Card, Screen } from '@/components/ui';
import {
  addNote, addTask, deleteNote, deleteReminder, deleteTask, listNotes, listReminders, listTasks, setTaskDone, updateNote,
  type Note, type Reminder, type Task,
} from '@/lib/db';
import { C, F, R } from '@/theme';

type Tab = 'notes' | 'tasks' | 'reminders';

export default function NotesScreen() {
  const [tab, setTab] = useState<Tab>('notes');
  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState<number | null>(null);

  const reload = useCallback(() => {
    setNotes(listNotes());
    setTasks(listTasks());
    setReminders(listReminders());
  }, []);
  useFocusEffect(reload);

  const save = () => {
    const t = title.trim();
    if (!t) return;
    if (tab === 'notes') {
      if (editing) updateNote(editing, t, body);
      else addNote(t, body);
    } else if (tab === 'tasks') addTask(t);
    setTitle('');
    setBody('');
    setEditing(null);
    reload();
  };

  const confirmDelete = (what: string, fn: () => void) =>
    Alert.alert('Sil', `${what} silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { fn(); reload(); } },
    ]);

  return (
    <Screen>
      <Text style={F.title}>Notlar ve görevler</Text>
      <View style={styles.tabs}>
        {(['notes', 'tasks', 'reminders'] as Tab[]).map((t) => (
          <Pressable key={t} onPress={() => { setTab(t); setEditing(null); setTitle(''); setBody(''); }} style={[styles.tab, tab === t && styles.tabOn]}>
            <Text style={{ color: tab === t ? C.cyan : C.dim, fontWeight: '700' }}>{t === 'notes' ? 'Notlar' : t === 'tasks' ? 'Görevler' : 'Hatırlatıcılar'}</Text>
          </Pressable>
        ))}
      </View>

      {tab !== 'reminders' ? (
        <Card title={editing ? 'Notu düzenle' : tab === 'notes' ? 'Yeni not' : 'Yeni görev'}>
          <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Başlık" placeholderTextColor={C.faint} />
          {tab === 'notes' ? (
            <TextInput style={[styles.input, { minHeight: 80 }]} value={body} onChangeText={setBody} placeholder="İçerik" placeholderTextColor={C.faint} multiline />
          ) : null}
          <Btn label={editing ? 'Kaydet' : 'Ekle'} onPress={save} disabled={!title.trim()} />
        </Card>
      ) : (
        <Text style={F.small}>Hatırlatıcıları sohbette JARVIS'e söyleyerek oluşturabilirsin: “15 dakika sonra çamaşırları hatırlat”.</Text>
      )}

      {tab === 'notes' &&
        notes.map((n) => (
          <Card key={n.id}>
            <Text style={[F.body, { fontWeight: '700' }]}>{n.title}</Text>
            {n.body ? <Text style={F.body}>{n.body}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn small kind="ghost" label="Düzenle" onPress={() => { setEditing(n.id); setTitle(n.title); setBody(n.body); }} />
              <Btn small kind="danger" label="Sil" onPress={() => confirmDelete('Not', () => deleteNote(n.id))} />
            </View>
          </Card>
        ))}

      {tab === 'tasks' &&
        tasks.map((t) => (
          <Card key={t.id}>
            <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} onPress={() => { setTaskDone(t.id, !t.done); reload(); }}>
              <Ionicons name={t.done ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={t.done ? C.ok : C.dim} />
              <View style={{ flex: 1 }}>
                <Text style={[F.body, t.done ? { textDecorationLine: 'line-through', color: C.dim } : null]}>{t.title}</Text>
                {t.due_at ? <Text style={F.small}>{new Date(t.due_at).toLocaleString('tr-TR')}</Text> : null}
              </View>
              <Btn small kind="danger" label="Sil" onPress={() => confirmDelete('Görev', () => deleteTask(t.id))} />
            </Pressable>
          </Card>
        ))}

      {tab === 'reminders' &&
        reminders.map((r) => (
          <Card key={r.id}>
            <Text style={[F.body, { fontWeight: '700' }]}>{r.title}</Text>
            <Text style={[F.small, r.fire_at < Date.now() ? { color: C.faint } : null]}>
              {new Date(r.fire_at).toLocaleString('tr-TR')}
              {r.fire_at < Date.now() ? ' · geçti' : ''}
            </Text>
            <Btn
              small
              kind="danger"
              label="Sil"
              onPress={() =>
                confirmDelete('Hatırlatıcı', () => {
                  if (r.notification_id) Notifications.cancelScheduledNotificationAsync(r.notification_id).catch(() => {});
                  deleteReminder(r.id);
                })
              }
            />
          </Card>
        ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: R.sm, borderWidth: 1, borderColor: C.panelBorder },
  tabOn: { borderColor: C.cyan, backgroundColor: 'rgba(92,225,255,0.08)' },
  input: { color: C.text, fontSize: 15, borderWidth: 1, borderColor: C.panelBorder, borderRadius: R.sm, padding: 10 },
});
