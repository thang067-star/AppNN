import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl,
} from 'react-native';
import { Link, useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getLocations, getPlotSummaries, PlotSummary } from '../../db/database';
import { CARD_SHADOW, COLORS } from '../../constants/theme';
import { formatCurrency, formatNumber } from '../../utils/format';
import { openGoogleMapsDirections } from '../../utils/location';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [plots, setPlots] = useState<PlotSummary[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string>('Tất cả');
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const [locs, data] = await Promise.all([
      getLocations(),
      getPlotSummaries(selectedLocation),
    ]);
    setLocations(['Tất cả', ...locs]);
    setPlots(data);
  }, [selectedLocation]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const totalCost = plots.reduce((sum, p) => sum + p.total_cost, 0);
  const totalRevenue = plots.reduce((sum, p) => sum + p.total_revenue, 0);
  const totalProfit = totalRevenue - totalCost;
  const totalUnsafe = plots.reduce((sum, p) => sum + (p.unsafe_pesticide_count ?? 0), 0);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 30 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
      >
        {/* Hero Card tổng quan */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <Text style={styles.heroSubtitle}>
              {selectedLocation === 'Tất cả' ? 'Tất cả khu vực' : `Khu vực: ${selectedLocation}`} • {plots.length} thửa
            </Text>
            {totalUnsafe > 0 && (
              <TouchableOpacity style={styles.heroAlertPill} onPress={() => router.push('/(tabs)/history')}>
                <Ionicons name="warning" size={12} color="#FEF3C7" />
                <Text style={styles.heroAlertText}>{totalUnsafe} cách ly</Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.heroLabel}>Lợi nhuận ước tính</Text>
          <Text style={styles.heroProfit}>
            {totalProfit >= 0 ? '+' : ''}{formatCurrency(totalProfit)}
          </Text>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLbl}>Tổng chi phí</Text>
              <Text style={styles.heroStatVal}>{formatCurrency(totalCost)}</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatLbl}>Doanh thu</Text>
              <Text style={styles.heroStatVal}>{formatCurrency(totalRevenue)}</Text>
            </View>
          </View>
        </View>

        {/* Thanh hành động nhanh */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.primaryActionBtn} onPress={() => router.push('/add-expense')}>
            <Ionicons name="add-circle" size={19} color="#FFF" />
            <Text style={styles.primaryActionText}>Ghi phân / thuốc / công</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryActionBtn} onPress={() => router.push('/add-plot')}>
            <Ionicons name="add" size={19} color={COLORS.primary} />
            <Text style={styles.secondaryActionText}>Thêm thửa</Text>
          </TouchableOpacity>
        </View>

        {/* Bộ lọc theo khu vực */}
        {locations.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
            {locations.map((loc) => {
              const active = loc === selectedLocation;
              return (
                <TouchableOpacity
                  key={loc}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setSelectedLocation(loc)}
                >
                  <Ionicons
                    name="location-sharp"
                    size={13}
                    color={active ? '#FFFFFF' : COLORS.primary}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>{loc}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <Text style={styles.sectionHeader}>Danh sách thửa ruộng</Text>

        {plots.length === 0 ? (
          <View style={styles.emptyBox}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="leaf" size={34} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có thửa ruộng nào</Text>
            <Text style={styles.emptyDesc}>
              Tạo thửa ruộng theo từng khu vực để theo dõi sát sao phân bón, thuốc BVTV, nhân công và lời lỗ.
            </Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/add-plot')}>
              <Text style={styles.emptyBtnText}>+ Tạo thửa ruộng đầu tiên</Text>
            </TouchableOpacity>
          </View>
        ) : (
          plots.map((plot) => {
            const sum = plot.total_cost || 1;
            const fertPct = (plot.fertilizer_cost / sum) * 100;
            const pestPct = (plot.pesticide_cost / sum) * 100;
            const laborPct = (plot.labor_cost / sum) * 100;

            return (
              <Link key={plot.id} href={`/plot/${plot.id}`} asChild>
                <TouchableOpacity style={styles.plotCard} activeOpacity={0.75}>
                  <View style={styles.plotTopRow}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.plotTitleLine}>
                        <Text style={styles.plotName} numberOfLines={1}>{plot.name}</Text>
                        <View style={styles.cropPill}>
                          <Text style={styles.cropPillText}>{plot.crop_type}</Text>
                        </View>
                      </View>
                      <Text style={styles.plotSub} numberOfLines={1}>
                        {plot.location} • {formatNumber(plot.area_value)} {plot.area_unit}
                        {plot.active_season_name ? ` • ${plot.active_season_name}` : ''}
                      </Text>
                    </View>

                    <View style={styles.plotActions}>
                      {plot.latitude && plot.longitude ? (
                        <TouchableOpacity
                          style={styles.gpsIconBtn}
                          onPress={() => openGoogleMapsDirections(plot.latitude!, plot.longitude!, plot.name)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="navigate" size={16} color={COLORS.primary} />
                        </TouchableOpacity>
                      ) : null}
                      <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                    </View>
                  </View>

                  {(plot.unsafe_pesticide_count ?? 0) > 0 && (
                    <View style={styles.unsafePill}>
                      <Ionicons name="warning" size={12} color={COLORS.danger} />
                      <Text style={styles.unsafePillText}>
                        {plot.unsafe_pesticide_count} lần phun chưa hết cách ly
                      </Text>
                    </View>
                  )}

                  {/* Thanh tỷ lệ chi phí gọn */}
                  {plot.total_cost > 0 && (
                    <View style={styles.barTrack}>
                      {fertPct > 0 && <View style={[styles.barSeg, { width: `${fertPct}%`, backgroundColor: COLORS.fertilizer }]} />}
                      {pestPct > 0 && <View style={[styles.barSeg, { width: `${pestPct}%`, backgroundColor: COLORS.pesticide }]} />}
                      {laborPct > 0 && <View style={[styles.barSeg, { width: `${laborPct}%`, backgroundColor: COLORS.labor }]} />}
                    </View>
                  )}

                  {/* 3 nhóm chi phí dạng inline gọn */}
                  <View style={styles.inlineCosts}>
                    <View style={styles.inlineCostItem}>
                      <View style={[styles.dot, { backgroundColor: COLORS.fertilizer }]} />
                      <View>
                        <Text style={styles.inlineLbl}>Phân bón</Text>
                        <Text style={styles.inlineVal}>{formatCurrency(plot.fertilizer_cost)}</Text>
                      </View>
                    </View>
                    <View style={styles.inlineCostItem}>
                      <View style={[styles.dot, { backgroundColor: COLORS.pesticide }]} />
                      <View>
                        <Text style={styles.inlineLbl}>Thuốc</Text>
                        <Text style={styles.inlineVal}>{formatCurrency(plot.pesticide_cost)}</Text>
                      </View>
                    </View>
                    <View style={styles.inlineCostItem}>
                      <View style={[styles.dot, { backgroundColor: COLORS.labor }]} />
                      <View>
                        <Text style={styles.inlineLbl}>Nhân công</Text>
                        <Text style={styles.inlineVal}>{formatCurrency(plot.labor_cost)}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.plotFooter}>
                    <Text style={styles.footerText}>
                      Tổng chi: <Text style={styles.footerBold}>{formatCurrency(plot.total_cost)}</Text>
                    </Text>
                    <View style={[styles.profitPill, { backgroundColor: plot.profit >= 0 ? COLORS.primarySoft : COLORS.dangerLight }]}>
                      <Text style={[styles.profitPillText, { color: plot.profit >= 0 ? COLORS.primary : COLORS.danger }]}>
                        {plot.profit >= 0 ? 'Lời +' : 'Lỗ '}
                        {formatCurrency(plot.profit)}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </Link>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 14, paddingBottom: 30 },

  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    ...CARD_SHADOW,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  heroSubtitle: { fontSize: 12, color: '#BBF7D0', fontWeight: '600' },
  heroAlertPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(220, 38, 38, 0.85)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12,
  },
  heroAlertText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  heroLabel: { fontSize: 12, color: '#DCFCE7' },
  heroProfit: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', marginTop: 2, marginBottom: 12 },
  heroStatsRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12,
  },
  heroStatItem: { flex: 1 },
  heroStatDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: 12 },
  heroStatLbl: { fontSize: 11, color: '#DCFCE7' },
  heroStatVal: { fontSize: 15, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },

  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  primaryActionBtn: {
    flex: 1.4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: COLORS.primary, paddingVertical: 12, borderRadius: 12, ...CARD_SHADOW,
  },
  primaryActionText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  secondaryActionBtn: {
    flex: 0.75, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.primary,
    paddingVertical: 12, borderRadius: 12,
  },
  secondaryActionText: { color: COLORS.primary, fontWeight: '700', fontSize: 14 },

  filterScroll: { marginBottom: 12 },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6, marginRight: 8,
  },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  filterTextActive: { color: '#FFFFFF' },

  sectionHeader: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 10 },

  emptyBox: {
    backgroundColor: COLORS.surface, borderRadius: 16, padding: 24,
    alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, ...CARD_SHADOW,
  },
  emptyIconWrap: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  emptyDesc: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  emptyBtn: {
    marginTop: 16, backgroundColor: COLORS.primary,
    paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12,
  },
  emptyBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },

  plotCard: {
    backgroundColor: COLORS.surface, borderRadius: 16, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: COLORS.border, ...CARD_SHADOW,
  },
  plotTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  plotTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  plotName: { fontSize: 16, fontWeight: '800', color: COLORS.text, flexShrink: 1 },
  cropPill: { backgroundColor: COLORS.primaryLight, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  cropPillText: { fontSize: 11, fontWeight: '700', color: COLORS.primaryDark },
  plotSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 3 },
  plotActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gpsIconBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },

  unsafePill: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    backgroundColor: COLORS.dangerLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 8,
  },
  unsafePillText: { fontSize: 11, fontWeight: '700', color: COLORS.danger },

  barTrack: {
    flexDirection: 'row', height: 5, borderRadius: 3, backgroundColor: COLORS.background,
    overflow: 'hidden', marginTop: 10,
  },
  barSeg: { height: '100%' },

  inlineCosts: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  inlineCostItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  inlineLbl: { fontSize: 11, color: COLORS.textMuted },
  inlineVal: { fontSize: 12, fontWeight: '700', color: COLORS.text },

  plotFooter: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderTopWidth: 1, borderTopColor: COLORS.border, marginTop: 10, paddingTop: 9,
  },
  footerText: { fontSize: 13, color: COLORS.textMuted },
  footerBold: { fontWeight: '800', color: COLORS.text },
  profitPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  profitPillText: { fontSize: 12, fontWeight: '800' },
});
