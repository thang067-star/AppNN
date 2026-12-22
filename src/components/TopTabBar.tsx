import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { COLORS } from '../constants/theme';

export function TopTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const focusedRoute = state.routes[state.index];
  const focusedOptions = focusedRoute ? descriptors[focusedRoute.key]?.options : undefined;
  const headerTitle =
    typeof focusedOptions?.headerTitle === 'string'
      ? focusedOptions.headerTitle
      : focusedOptions?.title ?? 'Sổ Tay Ruộng Đồng';

  const activeTint = focusedOptions?.tabBarActiveTintColor ?? COLORS.primary;
  const inactiveTint = focusedOptions?.tabBarInactiveTintColor ?? COLORS.textMuted;

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
            paddingLeft: Math.max(16, insets.left),
            paddingRight: Math.max(16, insets.right),
          },
        ]}
      >
        <Text style={styles.headerTitle} numberOfLines={1}>
          {headerTitle}
        </Text>
      </View>

      <View
        style={[
          styles.tabBar,
          {
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
        accessibilityRole="tablist"
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          if (options.hidden) {
            return null;
          }

          const isFocused = state.index === index;
          const color = isFocused
            ? options.tabBarActiveTintColor ?? activeTint
            : options.tabBarInactiveTintColor ?? inactiveTint;
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              android_ripple={{ color: COLORS.primaryLight }}
              style={[styles.tabItem, isFocused && styles.tabItemActive]}
            >
              {options.tabBarIcon?.({ focused: isFocused, color, size: 21 })}
              <Text
                style={[styles.tabLabel, { color }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {label}
              </Text>
              {isFocused && (
                <View style={[styles.indicator, { backgroundColor: color }]} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: COLORS.surface,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 4,
    zIndex: 10,
  },
  header: {
    backgroundColor: COLORS.primaryDark,
    paddingBottom: 10,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    paddingBottom: 9,
    gap: 3,
    position: 'relative',
  },
  tabItemActive: {
    backgroundColor: COLORS.primarySoft,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  indicator: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 0,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
});
