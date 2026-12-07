import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '../constants/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.primaryDark },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '700', fontSize: 17 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: COLORS.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add-plot" options={{ title: 'Thêm thửa ruộng mới', presentation: 'modal' }} />
        <Stack.Screen name="add-expense" options={{ title: 'Ghi chi phí ruộng', presentation: 'modal' }} />
        <Stack.Screen name="plot/[id]" options={{ title: 'Chi tiết thửa ruộng' }} />
      </Stack>
    </>
  );
}
