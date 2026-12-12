import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Btn, Card, Screen } from '@/components/ui';
import { deleteConversation, listConversations } from '@/lib/db';
import { chatStore, newConversation, openConversation } from '@/lib/chat';
import { C, F } from '@/theme';

export default function HistoryScreen() {
  const [list, setList] = useState(listConversations());
  const current = chatStore.use((s) => s.conversationId);

  return (
    <Screen edges={['bottom']}>
      <Btn
        label="Yeni sohbet başlat"
        onPress={() => {
          newConversation();
          router.navigate('/chat');
        }}
      />
      {list.length === 0 ? <Text style={[F.body, { color: C.dim }]}>Henüz kayıtlı sohbet yok.</Text> : null}
      {list.map((c) => (
        <Pressable
          key={c.id}
          onPress={() => {
            openConversation(c.id);
            router.navigate('/chat');
          }}
        >
          <Card style={c.id === current ? { borderColor: C.cyan } : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[F.body, { fontWeight: '700' }]} numberOfLines={1}>
                  {c.title}
                </Text>
                <Text style={F.small}>{new Date(c.updated_at).toLocaleString('tr-TR')}</Text>
              </View>
              <Btn
                small
                kind="danger"
                label="Sil"
                onPress={() =>
                  Alert.alert('Sohbeti sil', 'Bu sohbet kalıcı olarak silinsin mi?', [
                    { text: 'Vazgeç', style: 'cancel' },
                    {
                      text: 'Sil',
                      style: 'destructive',
                      onPress: () => {
                        deleteConversation(c.id);
                        if (current === c.id) newConversation();
                        setList(listConversations());
                      },
                    },
                  ])
                }
              />
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
