import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Expense, getExpenses, getPlotSummaries, PlotSummary } from '../../db/database';
import { CARD_SHADOW, COLORS } from '../../constants/theme';
import { formatCurrency } from '../../utils/format';
import { exportExpensesCSV } from '../../utils/export';

export default function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const [plots, setPlots] = useState<PlotSummary[]>([]);
  const [expenses, setExpenses] = useState<(Expense & { plot_name: string })[]>([]);
  const [exporting, setExporting] = useState(false);

  const loadData = useCallback(async () => {
    const [p, e] = await Promise.all([getPlotSummaries(), getExpenses()]);
    setPlots(p);
    setExpenses(e);
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const totalFert = plots.reduce((s, p) => s + p.fertilizer_cost, 0);
  const totalPest = plots.reduce((s, p) => s + p.pesticide_cost, 0);
  const totalLabor = plots.reduce((s, p) => s + p.labor_cost, 0);
  const totalOther = plots.reduce((s, p) => s + p.other_cost, 0);
  const totalCost = totalFert + totalPest + totalLabor + totalOther;
  const totalRev = plots.reduce((s, p) => s + p.total_revenue, 0);
  const totalProfit = totalRev - totalCost;

  const workerTotals = expenses
    .filter((e) => e.category === 'labor' && e.worker_name.trim() !== '')
    .reduce<Record<string, { cost: number; count: number }>>((acc, e) => {
      const name = e.worker_name.trim();
      if (!acc[name]) acc[name] = { cost: 0, count: 0 };
      acc[name].cost += e.total_cost;
      acc[name].count += 1;
      return acc;
    }, {});
  const workerList = Object.entries(workerTotals).sort((a, b) => b[1].cost - a[1].cost);

  const handleExport = async () => {
    try {
      setExporting(true);
      await exportExpensesCSV();
    } catch (err) {
      Alert.alert('Lỗi xuất file', err instanceof Error ? err.message : 'Không thể xuất file CSV.');
    } finally {
      setExporting(false);
    }
  };

  const costRows = [
    { label: 'Phân bón', val: totalFert, color: COLORS.fertilizer },
    { label: 'Thuốc BVTV', val: totalPest, color: COLORS.pesticide },
    { label: 'Nhân công', val: totalLabor, color: COLORS.labor },
    { label: 'Chi phí khác', val: totalOther, color: COLORS.other },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}>
      <TouchableOpacity
        style={[styles.exportBtn, exporting && { opacity: 0.6 }]}
        onPress={handleExport}
        disabled={exporting}
      >
        <Ionicons name="share-outline" size={19} color="#FFF" />
        <Text style={styles.exportBtnText}>
          {exporting ? 'Đang tạo file...' : 'Xuất Excel (CSV) & Chia sẻ'}
        </Text>
      </TouchableOpacity>

      {/* Cơ cấu chi phí kèm thanh phần trăm */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Cơ cấu chi phí</Text>
        {costRows.map((r) => {
          const pct = totalCost > 0 ? Math.round((r.val / totalCost) * 100) : 0;
          return (
            <View key={r.label} style={styles.barItem}>
              <View style={styles.barHeader}>
                <Text style={styles.label}>{r.label} ({pct}%)</Text>
                <Text style={[styles.val, { color: r.color }]}>{formatCurrency(r.val)}</Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: r.color }]} />
              </View>
            </View>
          );
        })}

        <View style={styles.summaryGrid}>
          <View style={styles.summaryBox}>
            <Text style={styles.sumLbl}>Tổng chi</Text>
            <Text style={[styles.sumVal, { color: COLORS.danger }]}>{formatCurrency(totalCost)}</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.sumLbl}>Doanh thu</Text>
            <Text style={[styles.sumVal, { color: COLORS.primary }]}>{formatCurrency(totalRev)}</Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.sumLbl}>Lợi nhuận</Text>
            <Text style={[styles.sumVal, { color: totalProfit >= 0 ? COLORS.primaryDark : COLORS.danger }]}>
              {totalProfit >= 0 ? '+' : ''}{formatCurrency(totalProfit)}
            </Text>
          </View>
        </View>
      </View>

      {/* So sánh từng thửa ruộng */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Lời / Lỗ từng thửa ruộng</Text>
        {plots.length === 0 ? (
          <Text style={styles.emptyText}>Chưa có dữ liệu thửa ruộng.</Text>
        ) : (
          plots.map((p, idx) => (
            <View key={p.id} style={[styles.plotRow, idx === plots.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.plotName}>{p.name}</Text>
                <Text style={styles.plotLoc}>{p.location}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.plotCost}>Chi: {formatCurrency(p.total_cost)}</Text>
                <Text style={[styles.plotProfit, { color: p.profit >= 0 ? COLORS.primary : COLORS.danger }]}>
                  {p.profit >= 0 ? 'Lời +' : 'Lỗ '}
                  {formatCurrency(p.profit)}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Thống kê tiền công theo tên thợ */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Tiền công theo người làm</Text>
        {workerList.length === 0 ? (
          <Text style={styles.emptyText}>
            Khi ghi nhân công, điền tên thợ để tổng hợp tiền công từng người tại đây.
          </Text>
        ) : (
          workerList.map(([name, info]) => (
            <View key={name} style={styles.workerRow}>
              <Text style={styles.label}>{name} ({info.count} lần)</Text>
              <Text style={[styles.val, { color: COLORS.labor }]}>{formatCurrency(info.cost)}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, paddingBottom: 32 },
  exportBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primaryDark, paddingVertical: 13, borderRadius: 12, marginBottom: 12, ...CARD_SHADOW,
  },
  exportBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 16, padding: 14,
    marginBottom: 12, borderWidth: 1, borderColor: COLORS.border, ...CARD_SHADOW,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 12 },
  barItem: { marginBottom: 10 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  label: { fontSize: 13, color: COLORS.textMuted, fontWeight: '600' },
  val: { fontSize: 13, fontWeight: '800' },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: COLORS.background, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  summaryGrid: {
    flexDirection: 'row', marginTop: 10, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: COLORS.border, gap: 6,
  },
  summaryBox: { flex: 1 },
  sumLbl: { fontSize: 11, color: COLORS.textMuted },
  sumVal: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  plotRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  plotName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  plotLoc: { fontSize: 12, color: COLORS.textMuted, marginTop: 1 },
  plotCost: { fontSize: 12, color: COLORS.textMuted },
  plotProfit: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  workerRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  emptyText: { fontSize: 13, color: COLORS.textMuted, lineHeight: 19 },
});
