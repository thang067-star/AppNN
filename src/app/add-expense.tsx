import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ScrollView, Alert, Image,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
  addExpense, CatalogItem, ExpenseCategory, getCatalogItems, getExpenseById,
  getPlotSummaries, getStockItems, getSuppliers, PlotSummary, StockItem, updateExpense,
} from '../db/database';
import { CARD_SHADOW, CATEGORY_META, COLORS } from '../constants/theme';
import { formatCurrency, formatNumber, normalizeDateToISO, todayISO } from '../utils/format';
import { calcSafeHarvestDate } from '../utils/quarantine';

const CATEGORIES: ExpenseCategory[] = ['fertilizer', 'pesticide', 'labor', 'other'];

export default function AddExpenseScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ plotId?: string; category?: ExpenseCategory; expenseId?: string }>();
  const editingExpenseId = params.expenseId ? Number(params.expenseId) : null;
  const isEditing = !!editingExpenseId;

  const [plots, setPlots] = useState<PlotSummary[]>([]);
  const [selectedPlotId, setSelectedPlotId] = useState<number | null>(
    params.plotId ? Number(params.plotId) : null
  );
  const [category, setCategory] = useState<ExpenseCategory>(
    params.category && CATEGORIES.includes(params.category) ? params.category : 'fertilizer'
  );
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);

  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('kg');
  const [unitPrice, setUnitPrice] = useState('');
  const [manualTotal, setManualTotal] = useState('');
  const [workerName, setWorkerName] = useState('');
  const [supplier, setSupplier] = useState('');
  const [boughtQty, setBoughtQty] = useState('');
  const [suppliersList, setSuppliersList] = useState<string[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [quarantineDays, setQuarantineDays] = useState('0');
  const [originalPlotId, setOriginalPlotId] = useState<number | null>(null);
  const [originalSeasonId, setOriginalSeasonId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const normalizedDate = normalizeDateToISO(date) || todayISO();
  const safeHarvestDate = calcSafeHarvestDate(normalizedDate, parseInt(quarantineDays) || 0);
  const todayStr = todayISO();
  const yesterdayStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  })();

  useEffect(() => {
    getPlotSummaries().then((list) => {
      setPlots(list);
      if (!selectedPlotId && !editingExpenseId && list.length > 0) setSelectedPlotId(list[0].id);
    });
    getSuppliers().then(setSuppliersList);
  }, [selectedPlotId, editingExpenseId]);

  useEffect(() => {
    if (!editingExpenseId) return;
    getExpenseById(editingExpenseId).then((exp) => {
      if (!exp) return;
      setOriginalPlotId(exp.plot_id);
      setOriginalSeasonId(exp.season_id);
      setSelectedPlotId(exp.plot_id);
      setCategory(exp.category);
      setItemName(exp.item_name);
      setQuantity(String(exp.quantity));
      setUnit(exp.unit);
      setUnitPrice(exp.unit_price > 0 ? String(Math.round(exp.unit_price)) : '');
      if (Math.round(exp.quantity * exp.unit_price) !== Math.round(exp.total_cost)) {
        setManualTotal(String(Math.round(exp.total_cost)));
      }
      setWorkerName(exp.worker_name);
      setSupplier(exp.supplier);
      setQuarantineDays(String(exp.quarantine_days || 0));
      setDate(exp.date);
      setNote(exp.note);
      setPhotoUri(exp.photo_uri);
    });
  }, [editingExpenseId]);

  useEffect(() => {
    getCatalogItems(category).then(setCatalog);
    getStockItems(category).then(setStockItems);
  }, [category]);

  const parsedQty = parseFloat(quantity.replace(',', '.')) || 0;
  const parsedBought = parseFloat(boughtQty.replace(',', '.')) || 0;
  const parsedPrice = parseFloat(unitPrice.replace(/[.,\s]/g, '')) || 0;
  const computedTotal = manualTotal.trim()
    ? parseFloat(manualTotal.replace(/[.,\s]/g, '')) || 0
    : parsedQty * parsedPrice;

  const matchedStock = stockItems.find(
    (s) => s.name.trim().toLowerCase() === itemName.trim().toLowerCase()
  );

  const handleSelectCatalog = (item: CatalogItem) => {
    setItemName(item.name);
    setUnit(item.default_unit);
    if (item.last_price > 0) setUnitPrice(String(Math.round(item.last_price)));
    if (item.default_quarantine_days > 0) setQuarantineDays(String(item.default_quarantine_days));
    const stockMatch = stockItems.find(
      (s) => s.name.trim().toLowerCase() === item.name.trim().toLowerCase()
    );
    const knownSupplier = stockMatch?.supplier || item.last_supplier || '';
    if (knownSupplier) setSupplier(knownSupplier);
    setManualTotal('');
  };

  const handlePickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Cần quyền truy cập', 'Cho phép app truy cập thư viện ảnh để đính kèm ảnh.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], quality: 0.75, allowsEditing: true,
    });
    if (!result.canceled && result.assets.length > 0) setPhotoUri(result.assets[0].uri);
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Cần quyền camera', 'Cho phép app dùng camera để chụp ảnh.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.75, allowsEditing: true });
    if (!result.canceled && result.assets.length > 0) setPhotoUri(result.assets[0].uri);
  };

  const handleSave = async () => {
    if (!selectedPlotId) {
      Alert.alert('Chưa có thửa ruộng', 'Vui lòng tạo ít nhất 1 thửa ruộng trước.');
      return;
    }
    if (!itemName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên phân bón / thuốc / công việc.');
      return;
    }
    if (computedTotal <= 0) {
      Alert.alert('Thiếu số tiền', 'Vui lòng nhập đơn giá hoặc tổng thành tiền.');
      return;
    }

    const plot = plots.find((p) => p.id === selectedPlotId);
    try {
      setSaving(true);
      const resolvedSeasonId =
        editingExpenseId && selectedPlotId === originalPlotId
          ? originalSeasonId
          : plot?.active_season_id ?? null;
      const payload = {
        plot_id: selectedPlotId,
        season_id: resolvedSeasonId,
        category,
        item_name: itemName,
        quantity: parsedQty > 0 ? parsedQty : 1,
        unit: unit.trim() || 'lần',
        unit_price: parsedPrice > 0 ? parsedPrice : computedTotal,
        total_cost: computedTotal,
        worker_name: category === 'labor' ? workerName : '',
        supplier: category !== 'labor' ? supplier : '',
        quarantine_days: parseInt(quarantineDays) || 0,
        spray_date: category === 'pesticide' ? normalizedDate : '',
        safe_harvest_date: category === 'pesticide' ? safeHarvestDate : '',
        photo_uri: photoUri,
        date: normalizedDate,
        note,
      };
      if (editingExpenseId) {
        await updateExpense(editingExpenseId, payload);
      } else {
        await addExpense({
          ...payload,
          bought_qty: category !== 'labor' ? parsedBought : 0,
        });
      }
      router.back();
    } catch (err) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể lưu chi phí.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: isEditing ? 'Chỉnh sửa ghi chép' : 'Ghi chi phí ruộng' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {/* Thẻ 1: Ruộng & Loại chi phí */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>1. Chọn thửa ruộng & hạng mục</Text>
        {plots.length === 0 ? (
          <TouchableOpacity style={styles.warnBox} onPress={() => router.replace('/add-plot')}>
            <Text style={styles.warnText}>Chưa có thửa ruộng. Bấm vào đây để tạo thửa ruộng.</Text>
          </TouchableOpacity>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {plots.map((p) => {
              const active = p.id === selectedPlotId;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.plotChip, active && styles.plotChipActive]}
                  onPress={() => setSelectedPlotId(p.id)}
                >
                  <Text style={[styles.plotChipTitle, active && { color: '#FFF' }]}>{p.name}</Text>
                  <Text style={[styles.plotChipLoc, active && { color: '#DCFCE7' }]}>{p.location}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.catGrid}>
          {CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat];
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catBtn, active && { backgroundColor: meta.bg, borderColor: meta.color }]}
                onPress={() => {
                  setCategory(cat);
                  if (cat !== 'pesticide') setQuarantineDays('0');
                }}
              >
                <Ionicons name={meta.icon} size={16} color={active ? meta.color : COLORS.textMuted} />
                <Text style={[styles.catText, active && { color: meta.color, fontWeight: '800' }]}>
                  {meta.shortLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {catalog.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            {catalog.map((c) => (
              <TouchableOpacity key={c.id} style={styles.suggestChip} onPress={() => handleSelectCatalog(c)}>
                <Text style={styles.suggestText}>{c.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <Text style={styles.label}>
          {category === 'labor' ? 'Tên công việc *' : 'Tên phân bón / thuốc *'}
        </Text>
        <TextInput
          style={styles.input}
          placeholder={category === 'labor' ? 'VD: Phun thuốc, Bón phân...' : 'VD: Phân Urê, Thuốc trừ sâu...'}
          value={itemName}
          onChangeText={setItemName}
        />
      </View>

      {/* Thẻ 2: Số lượng & Thành tiền */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>2. Số lượng & Chi phí</Text>
        <View style={styles.row}>
          <View style={{ flex: 0.9 }}>
            <Text style={styles.label}>Số lượng</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={quantity}
              onChangeText={(v) => { setQuantity(v); setManualTotal(''); }}
            />
          </View>
          <View style={{ flex: 0.9 }}>
            <Text style={styles.label}>Đơn vị</Text>
            <TextInput style={styles.input} placeholder="kg, chai..." value={unit} onChangeText={setUnit} />
          </View>
          <View style={{ flex: 1.4 }}>
            <Text style={styles.label}>Đơn giá (đ)</Text>
            <TextInput
              style={styles.input}
              placeholder="150000"
              keyboardType="number-pad"
              value={unitPrice}
              onChangeText={(v) => { setUnitPrice(v); setManualTotal(''); }}
            />
          </View>
        </View>

        <View style={styles.totalRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Thành tiền (hoặc nhập thẳng)</Text>
            <TextInput
              style={[styles.input, { marginBottom: 0 }]}
              placeholder={formatCurrency(parsedQty * parsedPrice)}
              keyboardType="number-pad"
              value={manualTotal}
              onChangeText={setManualTotal}
            />
          </View>
          <View style={styles.totalBadge}>
            <Text style={styles.totalBadgeLbl}>Ghi sổ</Text>
            <Text style={styles.totalBadgeVal}>{formatCurrency(computedTotal)}</Text>
          </View>
        </View>
      </View>

      {/* Thẻ 3: Đại lý, Tồn kho, Cách ly & Ghi chú */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>3. Đại lý, Tồn kho & Ghi chú</Text>

        {category !== 'labor' ? (
          <>
            <Text style={styles.label}>Tên đại lý</Text>
            {suppliersList.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                {suppliersList.map((sup) => (
                  <TouchableOpacity
                    key={sup}
                    style={[styles.suggestChip, supplier === sup && { backgroundColor: COLORS.primary }]}
                    onPress={() => setSupplier(sup)}
                  >
                    <Text style={[styles.suggestText, supplier === sup && { color: '#FFF' }]}>{sup}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
            <TextInput
              style={styles.input}
              placeholder="VD: Đại lý Ba Tèo, Cửa hàng VTNN..."
              value={supplier}
              onChangeText={setSupplier}
            />

            {matchedStock ? (
              <View style={styles.stockInfoPill}>
                <Text style={styles.stockInfoText}>
                  Kho: Đã mua {formatNumber(matchedStock.total_bought)} • Đã dùng {formatNumber(matchedStock.total_used)} • Còn{' '}
                  <Text style={{ fontWeight: '800', color: matchedStock.current_qty > 0 ? COLORS.primaryDark : COLORS.danger }}>
                    {formatNumber(matchedStock.current_qty)} {matchedStock.unit}
                  </Text>
                </Text>
              </View>
            ) : null}

            <Text style={styles.label}>Mua mới vào kho lần này (nếu có)</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder={`Số lượng vừa mua (VD: 10 ${unit})`}
              value={boughtQty}
              onChangeText={setBoughtQty}
            />
            {(matchedStock || parsedBought > 0) && (
              <Text style={styles.afterUseText}>
                Sau khi dùng {formatNumber(parsedQty)} {unit} → Còn tồn:{' '}
                <Text style={{ fontWeight: '800', color: COLORS.primaryDark }}>
                  {formatNumber(Math.max(0, (matchedStock?.current_qty ?? 0) + parsedBought - parsedQty))} {unit}
                </Text>
              </Text>
            )}
          </>
        ) : (
          <>
            <Text style={styles.label}>Tên người làm / Thợ</Text>
            <TextInput style={styles.input} placeholder="VD: Anh Ba, Chú Tư..." value={workerName} onChangeText={setWorkerName} />
          </>
        )}

        <View style={[styles.row, { marginTop: 4 }]}>
          <View style={{ flex: 1 }}>
            <View style={styles.dateHeaderRow}>
              <Text style={styles.label}>Ngày thực hiện</Text>
              <View style={styles.dateChipRow}>
                <TouchableOpacity
                  style={[styles.dateChip, date === todayStr && styles.dateChipActive]}
                  onPress={() => setDate(todayStr)}
                >
                  <Text style={[styles.dateChipText, date === todayStr && styles.dateChipTextActive]}>Hôm nay</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.dateChip, date === yesterdayStr && styles.dateChipActive]}
                  onPress={() => setDate(yesterdayStr)}
                >
                  <Text style={[styles.dateChipText, date === yesterdayStr && styles.dateChipTextActive]}>Hôm qua</Text>
                </TouchableOpacity>
              </View>
            </View>
            <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
          </View>
          {category === 'pesticide' && (
            <View style={{ flex: 0.7 }}>
              <Text style={styles.label}>Cách ly (ngày)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={quarantineDays}
                onChangeText={setQuarantineDays}
                placeholder="14"
              />
            </View>
          )}
        </View>

        {category === 'pesticide' && safeHarvestDate ? (
          <View style={styles.safePill}>
            <Ionicons name="shield-checkmark" size={15} color={COLORS.primaryDark} />
            <Text style={styles.safePillText}>Ngày an toàn thu hoạch: {safeHarvestDate}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>Ghi chú</Text>
        <TextInput
          style={[styles.input, { height: 64, textAlignVertical: 'top' }]}
          multiline
          placeholder="Liều lượng pha, tình trạng sâu bệnh..."
          value={note}
          onChangeText={setNote}
        />

        <View style={styles.photoRow}>
          <TouchableOpacity style={styles.photoBtn} onPress={handleTakePhoto}>
            <Ionicons name="camera-outline" size={18} color={COLORS.primary} />
            <Text style={styles.photoBtnText}>Chụp ảnh</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.photoBtn} onPress={handlePickPhoto}>
            <Ionicons name="images-outline" size={18} color={COLORS.primary} />
            <Text style={styles.photoBtnText}>Chọn ảnh</Text>
          </TouchableOpacity>
        </View>

        {photoUri ? (
          <View style={styles.photoPreview}>
            <Image source={{ uri: photoUri }} style={styles.photoImage} resizeMode="cover" />
            <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setPhotoUri('')}>
              <Ionicons name="close-circle" size={26} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
      </ScrollView>

      {/* Thanh lưu cố định một chạm ở đáy màn hình */}
      <View style={[styles.stickyFooter, { paddingBottom: 10 + insets.bottom }]}>
        <View style={styles.stickyTotalBox}>
          <Text style={styles.stickyTotalLbl}>Thành tiền</Text>
          <Text style={styles.stickyTotalVal}>{formatCurrency(computedTotal)}</Text>
        </View>
        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Ionicons name="checkmark-circle-outline" size={19} color="#FFF" />
          <Text style={styles.saveBtnText}>
            {saving ? 'Đang lưu...' : isEditing ? 'Cập nhật' : 'Lưu vào sổ'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 12, paddingBottom: 24 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 16, padding: 14,
    marginBottom: 12, borderWidth: 1, borderColor: COLORS.border, ...CARD_SHADOW,
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.primaryDark, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, marginBottom: 4 },
  warnBox: { backgroundColor: COLORS.warningLight, padding: 10, borderRadius: 10, marginBottom: 10 },
  warnText: { color: COLORS.warning, fontWeight: '700', fontSize: 12 },
  plotChip: {
    backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, marginRight: 8,
  },
  plotChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  plotChipTitle: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  plotChipLoc: { fontSize: 11, color: COLORS.textMuted },
  catGrid: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  catBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
    paddingVertical: 9, borderRadius: 10, backgroundColor: COLORS.background,
    borderWidth: 1, borderColor: COLORS.border,
  },
  catText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  suggestChip: {
    backgroundColor: COLORS.primarySoft, borderRadius: 14,
    paddingHorizontal: 11, paddingVertical: 5, marginRight: 7, borderWidth: 1, borderColor: COLORS.primaryLight,
  },
  suggestText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  input: {
    backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, paddingHorizontal: 11, height: 44, fontSize: 14, marginBottom: 10, color: COLORS.text,
  },
  dateHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  dateChipRow: { flexDirection: 'row', gap: 4 },
  dateChip: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10,
    backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border,
  },
  dateChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  dateChipText: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  dateChipTextActive: { color: '#FFF' },
  row: { flexDirection: 'row', gap: 8 },
  totalRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  totalBadge: {
    backgroundColor: COLORS.primaryLight, borderRadius: 10, paddingHorizontal: 12,
    paddingVertical: 8, alignItems: 'flex-end',
  },
  totalBadgeLbl: { fontSize: 10, fontWeight: '700', color: COLORS.primaryDark },
  totalBadgeVal: { fontSize: 15, fontWeight: '800', color: COLORS.primaryDark },
  stockInfoPill: {
    backgroundColor: COLORS.primarySoft, borderRadius: 8, padding: 8, marginBottom: 10,
  },
  stockInfoText: { fontSize: 12, color: COLORS.text },
  afterUseText: { fontSize: 12, color: COLORS.textMuted, marginBottom: 10, marginTop: -4 },
  safePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, marginBottom: 10,
  },
  safePillText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  photoRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  photoBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: COLORS.primarySoft, borderWidth: 1, borderColor: COLORS.primaryLight,
    borderRadius: 10, paddingVertical: 10,
  },
  photoBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  photoPreview: { position: 'relative', marginTop: 10 },
  photoImage: { width: '100%', height: 170, borderRadius: 10 },
  removePhotoBtn: { position: 'absolute', top: 6, right: 6 },
  stickyFooter: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: COLORS.surface, paddingHorizontal: 14, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  stickyTotalBox: { flex: 1 },
  stickyTotalLbl: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  stickyTotalVal: { fontSize: 17, fontWeight: '800', color: COLORS.primaryDark },
  saveBtn: {
    flex: 1.2, height: 48, backgroundColor: COLORS.primary, borderRadius: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, ...CARD_SHADOW,
  },
  saveBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
