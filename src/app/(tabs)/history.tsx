import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert,
  ScrollView, Image, TextInput,
} from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteExpense, ExpenseCategory, ExpenseWithDetails, getExpenses, getUnsafePesticideExpenses } from '../../db/database';
import { CARD_SHADOW, CATEGORY_META, COLORS } from '../../constants/theme';
import { formatCurrency, formatDateVN, formatNumber } from '../../utils/format';
import { daysUntilSafe, getQuarantineStatus } from '../../utils/quarantine';

const FILTERS: { key: ExpenseCategory | 'all'; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'fertilizer', label: 'Phân bón' },
  { key: 'pesticide', label: 'Thuốc' },
  { key: 'labor', label: 'Nhân công' },
  { key: 'other', label: 'Khác' },
];

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ExpenseWithDetails[]>([]);
  const [unsafe, setUnsafe] = useState<ExpenseWithDetails[]>([]);
  const [category, setCategory] = useState<ExpenseCategory | 'all'>('all');
  const [showUnsafeOnly, setShowUnsafeOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPhoto, setExpandedPhoto] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [data, unsafeData] = await Promise.all([
      getExpenses({ category }),
      getUnsafePesticideExpenses(),
    ]);
    setItems(data);
    setUnsafe(unsafeData as ExpenseWithDetails[]);
  }, [category]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const handleDelete = (item: ExpenseWithDetails) => {
    Alert.alert('Xóa ghi chép', `"${item.item_name}" (${formatCurrency(item.total_cost)}) ở ${item.plot_name}?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: async () => { await deleteExpense(item.id); loadData(); } },
    ]);
  };

  const baseItems = showUnsafeOnly ? unsafe : items;
  const q = searchQuery.trim().toLowerCase();
  const displayItems = q
    ? baseItems.filter((i) =>
        [i.item_name, i.plot_name, i.plot_location, i.supplier, i.worker_name, i.note]
          .some((f) => f && f.toLowerCase().includes(q))
      )
    : baseItems;
  const totalFiltered = displayItems.reduce((sum, i) => sum + i.total_cost, 0);

  return (
    <View style={styles.container}>
      {unsafe.length > 0 && !showUnsafeOnly && (
        <TouchableOpacity style={styles.warningBanner} onPress={() => setShowUnsafeOnly(true)}>
          <Ionicons name="warning" size={16} color="#FFF" />
          <Text style={styles.warningText}>
            {unsafe.length} lần phun thuốc chưa hết cách ly — Bấm để lọc xem
          </Text>
          <Ionicons name="chevron-forward" size={16} color="#FFF" />
        </TouchableOpacity>
      )}

      <View style={styles.topBar}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm tên phân, thuốc, đại lý, thửa ruộng..."
            placeholderTextColor={COLORS.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={17} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {showUnsafeOnly ? (
            <TouchableOpacity style={[styles.chip, styles.chipDanger]} onPress={() => setShowUnsafeOnly(false)}>
              <Text style={styles.chipTextActive}>⚠ Đang lọc cách ly ({unsafe.length}) • Bấm để xem tất cả</Text>
            </TouchableOpacity>
          ) : (
            FILTERS.map((f) => {
              const active = category === f.key;
              return (
                <TouchableOpacity key={f.key} style={[styles.chip, active && styles.chipActive]} onPress={() => setCategory(f.key)}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>{displayItems.length} mục</Text>
          <Text style={styles.totalValue}>Tổng: {formatCurrency(totalFiltered)}</Text>
        </View>
      </View>

      <FlatList
        data={displayItems}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.listContent, { paddingBottom: 90 + insets.bottom }]}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>Chưa có nhật ký nào</Text>
            <TouchableOpacity style={styles.addBtn} onPress={() => router.push('/add-expense')}>
              <Text style={styles.addBtnText}>+ Ghi chi phí mới</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => {
          const meta = CATEGORY_META[item.category];
          const qStatus = item.safe_harvest_date ? getQuarantineStatus(item.safe_harvest_date) : 'none';
          const daysLeft = item.safe_harvest_date ? daysUntilSafe(item.safe_harvest_date) : -999;

          return (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.75}
              onPress={() => router.push(`/add-expense?expenseId=${item.id}`)}
            >
              <View style={styles.cardRow}>
                {/* Icon badge gọn bên trái */}
                <View style={[styles.iconBox, { backgroundColor: meta.bg }]}>
                  <Ionicons name={meta.icon} size={19} color={meta.color} />
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.itemName} numberOfLines={1}>{item.item_name}</Text>
                    <Text style={styles.amountText}>{formatCurrency(item.total_cost)}</Text>
                  </View>

                  <Text style={styles.metaLine} numberOfLines={1}>
                    {item.plot_name} • {formatDateVN(item.date)}
                    {item.supplier ? ` • ${item.supplier}` : ''}
                  </Text>

                  <Text style={styles.detailLine}>
                    {formatNumber(item.quantity)} {item.unit} × {formatCurrency(item.unit_price)}
                    {item.worker_name ? ` • Thợ: ${item.worker_name}` : ''}
                  </Text>

                  {item.stock_bought !== null && (
                    <View style={styles.stockPill}>
                      <Text style={styles.stockPillText}>
                        Kho: Mua {formatNumber(item.stock_bought)} • Còn{' '}
                        <Text style={{ fontWeight: '800', color: (item.stock_remaining ?? 0) > 0 ? COLORS.primaryDark : COLORS.danger }}>
                          {formatNumber(item.stock_remaining ?? 0)} {item.stock_unit || item.unit}
                        </Text>
                      </Text>
                    </View>
                  )}

                  {qStatus !== 'none' && (
                    <View
                      style={[
                        styles.qPill,
                        {
                          backgroundColor:
                            qStatus === 'danger' ? COLORS.dangerLight : qStatus === 'warning' ? COLORS.warningLight : COLORS.primarySoft,
                        },
                      ]}
                    >
                      <Ionicons
                        name={qStatus === 'safe' ? 'checkmark-circle' : 'warning'}
                        size={12}
                        color={qStatus === 'danger' ? COLORS.danger : qStatus === 'warning' ? COLORS.warning : COLORS.primary}
                      />
                      <Text
                        style={[
                          styles.qPillText,
                          { color: qStatus === 'danger' ? COLORS.danger : qStatus === 'warning' ? COLORS.warning : COLORS.primary },
                        ]}
                      >
                        {qStatus === 'safe'
                          ? `An toàn từ ${formatDateVN(item.safe_harvest_date)}`
                          : `Cách ly còn ${daysLeft} ngày (${formatDateVN(item.safe_harvest_date)})`}
                      </Text>
                    </View>
                  )}

                  {item.note ? <Text style={styles.noteText} numberOfLines={2}>{item.note}</Text> : null}

                  <View style={styles.bottomActions}>
                    {item.photo_uri ? (
                      <TouchableOpacity style={styles.photoTag} onPress={() => setExpandedPhoto(item.photo_uri)}>
                        <Image source={{ uri: item.photo_uri }} style={styles.miniThumb} />
                        <Text style={styles.photoTagText}>Xem ảnh</Text>
                      </TouchableOpacity>
                    ) : <View />}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                      <TouchableOpacity
                        onPress={() => router.push(`/add-expense?expenseId=${item.id}`)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          backgroundColor: COLORS.primaryLight,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 6,
                        }}
                      >
                        <Ionicons name="pencil-outline" size={14} color={COLORS.primaryDark} />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.primaryDark }}>Sửa</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {expandedPhoto ? (
        <TouchableOpacity style={styles.photoOverlay} onPress={() => setExpandedPhoto(null)} activeOpacity={1}>
          <Image source={{ uri: expandedPhoto }} style={styles.fullPhoto} resizeMode="contain" />
          <View style={styles.closePill}>
            <Ionicons name="close" size={20} color="#FFF" />
            <Text style={{ color: '#FFF', fontWeight: '700' }}>Đóng</Text>
          </View>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity style={[styles.fab, { bottom: 20 + insets.bottom }]} onPress={() => router.push('/add-expense')}>
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  warningBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.danger, paddingHorizontal: 14, paddingVertical: 9,
  },
  warningText: { color: '#FFF', fontWeight: '700', fontSize: 12, flex: 1 },
  topBar: {
    backgroundColor: COLORS.surface, paddingHorizontal: 14, paddingTop: 10,
    paddingBottom: 9, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.background, borderRadius: 10,
    paddingHorizontal: 11, height: 40, marginBottom: 9,
    borderWidth: 1, borderColor: COLORS.border,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.text, paddingVertical: 0 },
  chip: {
    paddingHorizontal: 13, paddingVertical: 6, borderRadius: 18,
    backgroundColor: COLORS.background, marginRight: 8,
  },
  chipActive: { backgroundColor: COLORS.primary },
  chipDanger: { backgroundColor: COLORS.danger },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  chipTextActive: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, alignItems: 'center' },
  totalLabel: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  totalValue: { fontSize: 13, fontWeight: '800', color: COLORS.primaryDark },
  listContent: { padding: 12, paddingBottom: 90 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 14, padding: 12,
    marginBottom: 9, borderWidth: 1, borderColor: COLORS.border, ...CARD_SHADOW,
  },
  cardRow: { flexDirection: 'row', gap: 11 },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemName: { fontSize: 15, fontWeight: '800', color: COLORS.text, flex: 1 },
  amountText: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  metaLine: { fontSize: 12, color: COLORS.primary, fontWeight: '600', marginTop: 2 },
  detailLine: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  stockPill: {
    alignSelf: 'flex-start', backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginTop: 5,
  },
  stockPillText: { fontSize: 11, color: COLORS.primaryDark, fontWeight: '600' },
  qPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 5,
  },
  qPillText: { fontSize: 11, fontWeight: '700' },
  noteText: { fontSize: 12, color: COLORS.textMuted, fontStyle: 'italic', marginTop: 4 },
  bottomActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  photoTag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.background, paddingRight: 8, borderRadius: 6 },
  miniThumb: { width: 24, height: 24, borderRadius: 5 },
  photoTagText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  emptyBox: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { fontSize: 15, color: COLORS.textMuted, marginTop: 10 },
  addBtn: { marginTop: 14, backgroundColor: COLORS.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  addBtnText: { color: '#FFF', fontWeight: '700' },
  fab: {
    position: 'absolute', right: 18, bottom: 20, width: 54, height: 54,
    borderRadius: 27, backgroundColor: COLORS.primary, alignItems: 'center',
    justifyContent: 'center', elevation: 5,
  },
  photoOverlay: {
    ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center', alignItems: 'center', zIndex: 999,
  },
  fullPhoto: { width: '100%', height: '80%' },
  closePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 18, paddingVertical: 9, borderRadius: 20,
  },
});
