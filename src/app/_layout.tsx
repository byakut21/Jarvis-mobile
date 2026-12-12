import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getDb, getModelState, getSettings } from '@/lib/db';
import { reattachDownloads } from '@/lib/downloads';
import { ensureDirs } from '@/lib/paths';
import { loadModel } from '@/lib/llm';
import { appStore } from '@/lib/store';
import { C } from '@/theme';

export default function RootLayout() {
  useEffect(() => {
    (async () => {
      getDb();
      await ensureDirs().catch(() => {});
      await reattachDownloads();
      const s = getSettings();
      if (s.llmModelId && getModelState(s.llmModelId)) {
        loadModel(s.llmModelId).catch((e) => appStore.set({ lastError: e instanceof Error ? e.message : String(e) }));
      }
    })();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: C.bg2 },
            headerTintColor: C.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: C.bg },
            animation: 'fade_from_bottom',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="models" options={{ title: 'Model Yönetimi' }} />
          <Stack.Screen name="system" options={{ title: 'Sistem Bilgileri' }} />
          <Stack.Screen name="history" options={{ title: 'Konuşma Geçmişi' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
