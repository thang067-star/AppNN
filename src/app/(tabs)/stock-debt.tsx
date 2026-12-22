import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert,
  ScrollView, Modal, TextInput,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addDebt, deleteDebt, deleteStockItem, Debt, ExpenseCategory,
  getDebts, getStockItems, payDebt, StockItem, updateDebt, updateStockItem, upsertStockItem,
} from '../../db/database';
import { CARD_SHADOW, CATEGORY_META, COLORS } from '../../constants/theme';
import { formatCurrency, formatNumber, todayISO } from '../../utils/format';

type Tab = 'stock' | 'debt';

export default function StockDebtScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('stock');
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);

  const [stockModal, setStockModal] = useState(false);
  const [editingStockId, setEditingStockId] = useState<number | null>(null);
  const [sCategory, setSCategory] = useState<ExpenseCategory>('fertilizer');
  const [sName, setSName] = useState('');
  const [sUnit, setSUnit] = useState('kg');
  const [sQty, setSQty] = useState('');
  const [sPrice, setSPrice] = useState('');
  const [sSupplier, setSSupplier] = useState('');
  const [sNote, setSNote] = useState('');

  const [debtModal, setDebtModal] = useState(false);
  const [editingDebtId, setEditingDebtId] = useState<number | null>(null);
  const [dPerson, setDPerson] = useState('');
  const [dType, setDType] = useState<'owe' | 'owed'>('owe');
  const [dAmount, setDAmount] = useState('');
  const [dPaid, setDPaid] = useState('0');
  const [dDesc, setDDesc] = useState('');
  const [dNote, setDNote] = useState('');

  const [payModal, setPayModal] = useState<Debt | null>(null);
  const [payAmount, setPayAmount] = useState('');

  const loadData = useCallback(async () => {
    const [s, d] = await Promise.all([getStockItems(), getDebts()]);
    setStockItems(s);
    setDebts(d);
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const openAddStock = () => {
    setEditingStockId(null);
    setSCategory('fertilizer'); setSName(''); setSUnit('kg'); setSQty(''); setSPrice(''); setSSupplier(''); setSNote('');
    setStockModal(true);
  };

  const openEditStock = (item: StockItem) => {
    setEditingStockId(item.id);
    setSCategory(item.category);
    setSName(item.name);
    setSUnit(item.unit);
    setSQty(String(item.current_qty));
    setSPrice(item.last_price > 0 ? String(Math.round(item.last_price)) : '');
    setSSupplier(item.supplier);
    setSNote(item.note);
    setStockModal(true);
  };

  const handleAddStock = async () => {
    if (!sName.trim()) { Alert.alert('Thiếu tên', 'Vui lòng nhập tên vật tư.'); return; }
    const qty = parseFloat(sQty.replace(',', '.')) || 0;
    const price = parseFloat(sPrice.replace(/[.,\s]/g, '')) || 0;
    if (editingStockId) {
      await updateStockItem(editingStockId, {
        name: sName, unit: sUnit || 'kg', current_qty: Math.max(0, qty),
        last_price: price, supplier: sSupplier, note: sNote, updated_at: todayISO(),
      });
    } else {
      if (qty <= 0) { Alert.alert('Thiếu số lượng', 'Vui lòng nhập số lượng nhập kho lớn hơn 0.'); return; }
      await upsertStockItem({
        category: sCategory, name: sName, unit: sUnit, qty_in: qty,
        price, supplier: sSupplier, note: sNote, date: todayISO(),
      });
    }
    setEditingStockId(null);
    setSName(''); setSUnit('kg'); setSQty(''); setSPrice(''); setSSupplier(''); setSNote('');
    setStockModal(false);
    loadData();
  };

  const openAddDebt = () => {
    setEditingDebtId(null);
    setDPerson(''); setDType('owe'); setDAmount(''); setDPaid('0'); setDDesc(''); setDNote('');
    setDebtModal(true);
  };

  const openEditDebt = (d: Debt) => {
    setEditingDebtId(d.id);
    setDPerson(d.person_name);
    setDType(d.debt_type);
    setDAmount(String(Math.round(d.amount)));
    setDPaid(String(Math.round(d.paid)));
    setDDesc(d.description);
    setDNote(d.note);
    setDebtModal(true);
  };

  const handleAddDebt = async () => {
    if (!dPerson.trim()) { Alert.alert('Thiếu tên', 'Vui lòng nhập tên đại lý / người.'); return; }
    const amount = parseFloat(dAmount.replace(/[.,\s]/g, '')) || 0;
    if (amount <= 0) { Alert.alert('Thiếu số tiền', 'Vui lòng nhập số tiền nợ lớn hơn 0.'); return; }
    const paid = parseFloat(dPaid.replace(/[.,\s]/g, '')) || 0;
    if (editingDebtId) {
      await updateDebt(editingDebtId, {
        person_name: dPerson, debt_type: dType, amount, paid, description: dDesc, note: dNote,
      });
    } else {
      await addDebt({
        person_name: dPerson, debt_type: dType, amount, paid,
        description: dDesc, date: todayISO(), note: dNote,
      });
    }
    setEditingDebtId(null);
    setDPerson(''); setDAmount(''); setDPaid('0'); setDDesc(''); setDNote('');
    setDebtModal(false);
    loadData();
  };

  const handlePay = async () => {
    if (!payModal) return;
    const amt = parseFloat(payAmount.replace(/[.,\s]/g, '')) || 0;
    if (amt <= 0) { Alert.alert('Nhập số tiền trả'); return; }
    await payDebt(payModal.id, amt);
    setPayModal(null); setPayAmount('');
    loadData();
  };

  const totalStockValue = stockItems.reduce((s, i) => s + i.current_qty * i.last_price, 0);
  const totalOwe = debts.filter(d => d.debt_type === 'owe').reduce((s, d) => s + d.remaining, 0);
  const totalOwed = debts.filter(d => d.debt_type === 'owed').reduce((s, d) => s + d.remaining, 0);

  return (
    <View style={styles.container}>
      {/* Segmented Control gọn đẹp */}
      <View style={styles.segmentWrap}>
        <View style={styles.segmentBg}>
          <TouchableOpacity
            style={[styles.segmentBtn, tab === 'stock' && styles.segmentBtnActive]}
            onPress={() => setTab('stock')}
          >
            <Ionicons name="cube" size={15} color={tab === 'stock' ? '#FFF' : COLORS.textMuted} />
            <Text style={[styles.segmentText, tab === 'stock' && styles.segmentTextActive]}>
              Tồn kho ({stockItems.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, tab === 'debt' && styles.segmentBtnActive]}
            onPress={() => setTab('debt')}
          >
            <Ionicons name="wallet" size={15} color={tab === 'debt' ? '#FFF' : COLORS.textMuted} />
            <Text style={[styles.segmentText, tab === 'debt' && styles.segmentTextActive]}>
              Công nợ ({debts.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {tab === 'stock' ? (
        <View style={{ flex: 1 }}>
          <View style={styles.summaryBar}>
            <Text style={styles.summaryText}>
              Giá trị tồn kho ước tính:{' '}
              <Text style={{ fontWeight: '800', color: COLORS.primaryDark }}>{formatCurrency(totalStockValue)}</Text>
            </Text>
          </View>
          <FlatList
            data={stockItems}
            keyExtractor={(i) => String(i.id)}
            contentContainerStyle={[styles.listContent, { paddingBottom: 90 + insets.bottom }]}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Ionicons name="cube-outline" size={42} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>Chưa có vật tư trong kho</Text>
                <Text style={styles.emptyDesc}>Nhập kho khi mua phân bón hoặc thuốc để theo dõi lượng đã mua và còn tồn.</Text>
              </View>
            }
            renderItem={({ item }) => {
              const meta = CATEGORY_META[item.category];
              const lowStock = item.current_qty <= 0;
              const ratio = item.total_bought > 0 ? Math.min(100, Math.round((item.current_qty / item.total_bought) * 100)) : 0;

              return (
                <View style={[styles.stockCard, lowStock && styles.stockCardLow]}>
                  <View style={styles.stockRow}>
                    <View style={[styles.iconBox, { backgroundColor: meta.bg }]}>
                      <Ionicons name={meta.icon} size={18} color={meta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.stockTop}>
                        <Text style={styles.stockName} numberOfLines={1}>{item.name}</Text>
                        <Text style={[styles.stockQty, { color: lowStock ? COLORS.danger : COLORS.primaryDark }]}>
                          {lowStock ? 'Hết kho' : `Còn ${formatNumber(item.current_qty)} ${item.unit}`}
                        </Text>
                      </View>
                      <Text style={styles.stockSub}>
                        {item.supplier ? `Đại lý: ${item.supplier} • ` : ''}
                        {formatCurrency(item.last_price)}/{item.unit}
                      </Text>

                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${ratio}%`, backgroundColor: lowStock ? COLORS.danger : COLORS.primary },
                          ]}
                        />
                      </View>

                      <View style={styles.stockBottom}>
                        <Text style={styles.stockStatText}>
                          Đã mua: {formatNumber(item.total_bought)} • Đã dùng: {formatNumber(item.total_used)} {item.unit}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 12 }}>
                          <TouchableOpacity onPress={() => openEditStock(item)}>
                            <Ionicons name="pencil-outline" size={16} color={COLORS.primary} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => Alert.alert('Xóa vật tư?', item.name, [
                              { text: 'Hủy', style: 'cancel' },
                              { text: 'Xóa', style: 'destructive', onPress: async () => { await deleteStockItem(item.id); loadData(); } },
                            ])}
                          >
                            <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              );
            }}
          />
          <TouchableOpacity style={[styles.fab, { bottom: 20 + insets.bottom }]} onPress={openAddStock}>
            <Ionicons name="add" size={28} color="#FFF" />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={styles.summaryBar}>
            <Text style={styles.summaryText}>
              Mình nợ: <Text style={{ fontWeight: '800', color: COLORS.danger }}>{formatCurrency(totalOwe)}</Text>
              {'   •   '}Họ nợ mình: <Text style={{ fontWeight: '800', color: COLORS.primary }}>{formatCurrency(totalOwed)}</Text>
            </Text>
          </View>
          <FlatList
            data={debts}
            keyExtractor={(d) => String(d.id)}
            contentContainerStyle={[styles.listContent, { paddingBottom: 90 + insets.bottom }]}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Ionicons name="wallet-outline" size={42} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>Chưa có công nợ nào</Text>
                <Text style={styles.emptyDesc}>Ghi lại tiền nợ đại lý vật tư hoặc tiền ứng công của thợ.</Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.debtCard}>
                <View style={{ flex: 1 }}>
                  <View style={styles.debtTop}>
                    <View style={[
                      styles.debtTypeBadge,
                      { backgroundColor: item.debt_type === 'owe' ? COLORS.dangerLight : COLORS.primaryLight }
                    ]}>
                      <Text style={[
                        styles.debtTypeTxt,
                        { color: item.debt_type === 'owe' ? COLORS.danger : COLORS.primary }
                      ]}>
                        {item.debt_type === 'owe' ? 'Mình nợ' : 'Họ nợ mình'}
                      </Text>
                    </View>
                    <Text style={styles.debtDate}>{item.date}</Text>
                  </View>
                  <Text style={styles.debtPerson}>{item.person_name}</Text>
                  {item.description ? <Text style={styles.debtDesc}>{item.description}</Text> : null}
                  <View style={styles.debtAmounts}>
                    <Text style={styles.debtAmtText}>Tổng: {formatCurrency(item.amount)}</Text>
                    <Text style={styles.debtAmtText}>Đã trả: {formatCurrency(item.paid)}</Text>
                    <Text style={[styles.debtRemaining, { color: item.remaining <= 0 ? COLORS.primary : COLORS.danger }]}>
                      Còn: {item.remaining <= 0 ? 'Đã xong' : formatCurrency(item.remaining)}
                    </Text>
                  </View>
                </View>
                <View style={{ gap: 8, justifyContent: 'center', alignItems: 'center' }}>
                  {item.remaining > 0 && (
                    <TouchableOpacity style={styles.payBtn} onPress={() => { setPayModal(item); setPayAmount(''); }}>
                      <Text style={styles.payBtnText}>Trả</Text>
                    </TouchableOpacity>
                  )}
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity onPress={() => openEditDebt(item)}>
                      <Ionicons name="pencil-outline" size={16} color={COLORS.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => Alert.alert('Xóa công nợ?', item.person_name, [
                        { text: 'Hủy', style: 'cancel' },
                        { text: 'Xóa', style: 'destructive', onPress: async () => { await deleteDebt(item.id); loadData(); } },
                      ])}
                    >
                      <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          />
          <TouchableOpacity style={[styles.fab, { bottom: 20 + insets.bottom }]} onPress={openAddDebt}>
            <Ionicons name="add" size={28} color="#FFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* Modal nhập kho */}
      <Modal visible={stockModal} transparent animationType="slide">
        <View style={styles.overlay}>
          <ScrollView contentContainerStyle={[styles.modalCard, { paddingBottom: 24 + insets.bottom }]} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>{editingStockId ? 'Chỉnh sửa tồn kho' : 'Nhập kho vật tư'}</Text>
            <Text style={styles.inputLbl}>Loại</Text>
            <View style={styles.catRow}>
              {(['fertilizer', 'pesticide', 'other'] as ExpenseCategory[]).map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[styles.smallChip, sCategory === c && styles.smallChipActive]}
                  onPress={() => setSCategory(c)}
                >
                  <Text style={[styles.smallChipText, sCategory === c && { color: '#FFF' }]}>
                    {CATEGORY_META[c].shortLabel}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.inputLbl}>Tên vật tư *</Text>
            <TextInput style={styles.input} value={sName} onChangeText={setSName} placeholder="VD: Phân Urê, Thuốc trừ sâu..." />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLbl}>{editingStockId ? 'Số lượng tồn hiện tại *' : 'Số lượng nhập *'}</Text>
                <TextInput style={styles.input} value={sQty} onChangeText={setSQty} keyboardType="decimal-pad" placeholder="VD: 50" />
              </View>
              <View style={{ flex: 0.7 }}>
                <Text style={styles.inputLbl}>Đơn vị</Text>
                <TextInput style={styles.input} value={sUnit} onChangeText={setSUnit} placeholder="kg, bao..." />
              </View>
            </View>
            <Text style={styles.inputLbl}>Đơn giá (đ / {sUnit || 'kg'})</Text>
            <TextInput style={styles.input} value={sPrice} onChangeText={setSPrice} keyboardType="number-pad" placeholder="VD: 12000" />
            <Text style={styles.inputLbl}>Nhà cung cấp / Đại lý</Text>
            <TextInput style={styles.input} value={sSupplier} onChangeText={setSSupplier} placeholder="VD: Đại lý Thành Công" />
            <Text style={styles.inputLbl}>Ghi chú</Text>
            <TextInput style={styles.input} value={sNote} onChangeText={setSNote} placeholder="Thêm ghi chú..." />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.background }]} onPress={() => setStockModal(false)}>
                <Text style={{ color: COLORS.text, fontWeight: '700' }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.primary }]} onPress={handleAddStock}>
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Lưu vào kho</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modal công nợ */}
      <Modal visible={debtModal} transparent animationType="slide">
        <View style={styles.overlay}>
          <ScrollView contentContainerStyle={[styles.modalCard, { paddingBottom: 24 + insets.bottom }]} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>{editingDebtId ? 'Chỉnh sửa công nợ' : 'Ghi công nợ mới'}</Text>
            <Text style={styles.inputLbl}>Loại nợ</Text>
            <View style={styles.catRow}>
              <TouchableOpacity
                style={[styles.smallChip, dType === 'owe' && { backgroundColor: COLORS.danger, borderColor: COLORS.danger }]}
                onPress={() => setDType('owe')}
              >
                <Text style={[styles.smallChipText, dType === 'owe' && { color: '#FFF' }]}>Mình nợ</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.smallChip, dType === 'owed' && styles.smallChipActive]}
                onPress={() => setDType('owed')}
              >
                <Text style={[styles.smallChipText, dType === 'owed' && { color: '#FFF' }]}>Họ nợ mình</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLbl}>Tên đại lý / Người *</Text>
            <TextInput style={styles.input} value={dPerson} onChangeText={setDPerson} placeholder="VD: Đại lý Thành Công, Anh Ba..." />
            <Text style={styles.inputLbl}>Nội dung</Text>
            <TextInput style={styles.input} value={dDesc} onChangeText={setDDesc} placeholder="VD: Mua phân đợt 1, Ứng công gặt..." />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLbl}>Tổng số tiền *</Text>
                <TextInput style={styles.input} value={dAmount} onChangeText={setDAmount} keyboardType="number-pad" placeholder="VD: 2500000" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLbl}>Đã trả</Text>
                <TextInput style={styles.input} value={dPaid} onChangeText={setDPaid} keyboardType="number-pad" placeholder="0" />
              </View>
            </View>
            <Text style={styles.inputLbl}>Ghi chú</Text>
            <TextInput style={styles.input} value={dNote} onChangeText={setDNote} placeholder="Ghi chú thêm..." />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.background }]} onPress={() => setDebtModal(false)}>
                <Text style={{ color: COLORS.text, fontWeight: '700' }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.primary }]} onPress={handleAddDebt}>
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Lưu</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modal trả nợ */}
      <Modal visible={!!payModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={[styles.modalCard, { paddingBottom: 24 + insets.bottom }]}>
            <Text style={styles.modalTitle}>Ghi nhận thanh toán</Text>
            <Text style={styles.inputLbl}>{payModal?.person_name} — Còn nợ: {formatCurrency(payModal?.remaining ?? 0)}</Text>
            <Text style={[styles.inputLbl, { marginTop: 12 }]}>Số tiền trả lần này (đ)</Text>
            <TextInput
              style={styles.input} value={payAmount} onChangeText={setPayAmount}
              keyboardType="number-pad" placeholder="VD: 500000"
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.background }]} onPress={() => setPayModal(null)}>
                <Text style={{ color: COLORS.text, fontWeight: '700' }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: COLORS.primary }]} onPress={handlePay}>
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Xác nhận trả</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  segmentWrap: {
    backgroundColor: COLORS.surface, paddingHorizontal: 14, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  segmentBg: {
    flexDirection: 'row', backgroundColor: COLORS.background, borderRadius: 12, padding: 4,
  },
  segmentBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 8, borderRadius: 9,
  },
  segmentBtnActive: { backgroundColor: COLORS.primary },
  segmentText: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted },
  segmentTextActive: { color: '#FFF' },
  summaryBar: { backgroundColor: COLORS.primarySoft, paddingHorizontal: 14, paddingVertical: 9 },
  summaryText: { fontSize: 13, color: COLORS.text },
  listContent: { padding: 12, paddingBottom: 90 },
  emptyBox: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginTop: 10 },
  emptyDesc: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  stockCard: {
    backgroundColor: COLORS.surface, borderRadius: 14, padding: 12,
    marginBottom: 9, borderWidth: 1, borderColor: COLORS.border, ...CARD_SHADOW,
  },
  stockCardLow: { borderColor: COLORS.danger, backgroundColor: '#FFF5F5' },
  stockRow: { flexDirection: 'row', gap: 11 },
  iconBox: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  stockTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  stockName: { fontSize: 15, fontWeight: '800', color: COLORS.text, flex: 1 },
  stockQty: { fontSize: 14, fontWeight: '800' },
  stockSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: COLORS.background, marginTop: 8, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  stockBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  stockStatText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  debtCard: {
    flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: 14,
    padding: 13, marginBottom: 9, borderWidth: 1, borderColor: COLORS.border, gap: 10, ...CARD_SHADOW,
  },
  debtTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  debtTypeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  debtTypeTxt: { fontSize: 11, fontWeight: '700' },
  debtDate: { fontSize: 11, color: COLORS.textMuted },
  debtPerson: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  debtDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  debtAmounts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  debtAmtText: { fontSize: 12, color: COLORS.textMuted },
  debtRemaining: { fontSize: 12, fontWeight: '800' },
  payBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  payBtnText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
  fab: {
    position: 'absolute', right: 18, bottom: 20, width: 54, height: 54,
    borderRadius: 27, backgroundColor: COLORS.primary, alignItems: 'center',
    justifyContent: 'center', elevation: 5,
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text, marginBottom: 14 },
  inputLbl: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginBottom: 5 },
  input: {
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginBottom: 10, backgroundColor: COLORS.background,
  },
  catRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  smallChip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
  },
  smallChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  smallChipText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalBtn: { flex: 1, paddingVertical: 13, borderRadius: 10, alignItems: 'center' },
});
