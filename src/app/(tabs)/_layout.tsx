import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { TopTabBar } from '../../components/TopTabBar';
import { COLORS } from '../../constants/theme';

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <TopTabBar {...props} />}
      screenOptions={{
        tabBarPosition: 'top',
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Ruộng đồng',
          headerTitle: 'Sổ Tay Ruộng Đồng',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={size - 1} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Nhật ký',
          headerTitle: 'Nhật Ký & Cách Ly',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={size - 1} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="stock-debt"
        options={{
          title: 'Kho & Nợ',
          headerTitle: 'Kho Vật Tư & Công Nợ',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'cube' : 'cube-outline'} size={size - 1} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Báo cáo',
          headerTitle: 'Báo Cáo & Xuất File',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'pie-chart' : 'pie-chart-outline'} size={size - 1} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
