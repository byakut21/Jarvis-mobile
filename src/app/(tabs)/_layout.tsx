import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { C } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;
const icon = (name: IconName) => ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: C.bg2, borderTopColor: C.panelBorder },
        tabBarActiveTintColor: C.cyan,
        tabBarInactiveTintColor: C.faint,
        animation: 'shift',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Panel', tabBarIcon: icon('planet-outline') }} />
      <Tabs.Screen name="chat" options={{ title: 'Sohbet', tabBarIcon: icon('chatbubbles-outline') }} />
      <Tabs.Screen name="notes" options={{ title: 'Notlar', tabBarIcon: icon('document-text-outline') }} />
      <Tabs.Screen name="memory" options={{ title: 'Hafıza', tabBarIcon: icon('server-outline') }} />
      <Tabs.Screen name="settings" options={{ title: 'Ayarlar', tabBarIcon: icon('settings-outline') }} />
    </Tabs>
  );
}
