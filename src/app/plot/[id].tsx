import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Image,
} from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  createSeason,
  deleteExpense,
  deletePlot,
  deleteSeason,
  ExpenseWithDetails,
  getExpenses,
  getPlotById,
  getSeasonsByPlot,
  PlotSummary,
  Season,
  updateSeasonDetails,
  updateSeasonHarvest,
} from '../../db/database';
import { CARD_SHADOW, CATEGORY_META, COLORS, RADIUS } from '../../constants/theme';
import { formatCurrency, formatDateVN, formatNumber, todayISO } from '../../utils/format';
import { exportExpensesCSV } from '../../utils/export';
import { openGoogleMapsDirections } from '../../utils/location';

export default function PlotDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const plotId = Number(id);

  const [plot, setPlot] = useState<PlotSummary | null>(null);
  const [seasons, setSeasons] = useState<(Season & { total_cost: number })[]>([]);
  const [expenses, setExpenses] = useState<ExpenseWithDetails[]>([]);
  const [expandedPhoto, setExpandedPhoto] = useState<string | null>(null);

  // Modal nhập thu hoạch / doanh thu
  const [harvestModalSeason, setHarvestModalSeason] = useState<(Season & { total_cost: number }) | null>(null);
  const [yieldInput, setYieldInput] = useState('');
  const [yieldUnit, setYieldUnit] = useState('kg');
  const [priceInput, setPriceInput] = useState('');
  const [revenueInput, setRevenueInput] = useState('');
  const [seasonNote, setSeasonNote] = useState('');

  // Modal tạo vụ mùa mới
  const [newSeasonModal, setNewSeasonModal] = useState(false);
  const [newSeasonName, setNewSeasonName] = useState('');

  // Modal chỉnh sửa vụ mùa
  const [editSeason, setEditSeason] = useState<(Season & { total_cost: number }) | null>(null);
  const [editSeasonName, setEditSeasonName] = useState('');
  const [editSeasonStart, setEditSeasonStart] = useState('');
  const [editSeasonStatus, setEditSeasonStatus] = useState<'active' | 'completed'>('active');
  const [editSeasonNote, setEditSeasonNote] = useState('');

  const loadData = useCallback(async () => {
    if (!plotId) return;
    const [p, s, e] = await Promise.all([
      getPlotById(plotId),
      getSeasonsByPlot(plotId),
      getExpenses({ plotId }),
    ]);
    setPlot(p);
    setSeasons(s);
    setExpenses(e);
  }, [plotId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const openHarvestModal = (s: Season & { total_cost: number }) => {
    setHarvestModalSeason(s);
    setYieldInput(s.harvest_yield > 0 ? String(s.harvest_yield) : '');
    setYieldUnit(s.harvest_unit || 'kg');
    setPriceInput(s.sell_price > 0 ? String(s.sell_price) : '');
    setRevenueInput(s.revenue > 0 ? String(s.revenue) : '');
    setSeasonNote(s.note || '');
  };

  const handleSaveHarvest = async (markCompleted: boolean) => {
    if (!harvestModalSeason) return;
    const y = parseFloat(yieldInput.replace(',', '.')) || 0;
    const p = parseFloat(priceInput.replace(/[.,\s]/g, '')) || 0;
    const rev = revenueInput.trim()
      ? parseFloat(revenueInput.replace(/[.,\s]/g, '')) || 0
      : y * p;

    await updateSeasonHarvest({
      id: harvestModalSeason.id,
      harvest_yield: y,
      harvest_unit: yieldUnit.trim() || 'kg',
      sell_price: p,
      revenue: rev,
      status: markCompleted ? 'completed' : harvestModalSeason.status,
      end_date: markCompleted ? todayISO() : harvestModalSeason.end_date,
      note: seasonNote,
    });
    setHarvestModalSeason(null);
    loadData();
  };

  const handleCreateSeason = async () => {
    if (!newSeasonName.trim()) {
      Alert.alert('Thiếu tên vụ mùa', 'VD: Hè Thu 2026');
      return;
    }
    await createSeason({ plot_id: plotId, name: newSeasonName, start_date: todayISO() });
    setNewSeasonName('');
    setNewSeasonModal(false);
    loadData();
  };

  const openEditSeasonModal = (s: Season & { total_cost: number }) => {
    setEditSeason(s);
    setEditSeasonName(s.name);
    setEditSeasonStart(s.start_date);
    setEditSeasonStatus(s.status);
    setEditSeasonNote(s.note || '');
  };

  const handleSaveEditSeason = async () => {
    if (!editSeason) return;
    if (!editSeasonName.trim()) {
      Alert.alert('Thiếu tên vụ mùa', 'Vui lòng nhập tên vụ mùa.');
      return;
    }
    await updateSeasonDetails({
      id: editSeason.id,
      name: editSeasonName,
      start_date: editSeasonStart || todayISO(),
      end_date: editSeasonStatus === 'completed' ? (editSeason.end_date || todayISO()) : '',
      status: editSeasonStatus,
      note: editSeasonNote,
    });
    setEditSeason(null);
    loadData();
  };

  const handleDeleteSeason = () => {
    if (!editSeason) return;
    Alert.alert('Xóa vụ mùa?', `Xóa "${editSeason.name}" (chi phí vẫn giữ lại trong thửa ruộng)?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          await deleteSeason(editSeason.id);
          setEditSeason(null);
          loadData();
        },
      },
    ]);
  };

  const handleDeletePlot = () => {
    if (!plot) return;
    Alert.alert(
      'Xóa thửa ruộng',
      `Xóa "${plot.name}" sẽ xóa toàn bộ vụ mùa và chi phí của thửa này. Bạn chắc chắn chứ?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            await deletePlot(plot.id);
            router.back();
          },
        },
      ]
    );
  };

  if (!plot) {
    return (
      <View style={styles.centerBox}>
        <Text style={{ color: COLORS.textMuted }}>Đang tải dữ liệu thửa ruộng...</Text>
      </View>
    );
  }

  const totalCostSafe = plot.total_cost || 1;
  const fertPct = (plot.fertilizer_cost / totalCostSafe) * 100;
  const pestPct = (plot.pesticide_cost / totalCostSafe) * 100;
  const laborPct = (plot.labor_cost / totalCostSafe) * 100;
  const otherPct = (plot.other_cost / totalCostSafe) * 100;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: plot.name }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 36 + insets.bottom }]}>
        {/* Hero Card xanh đậm */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.heroTitleLine}>
                <Text style={styles.heroTitle} numberOfLines={1}>{plot.name}</Text>
                <View style={styles.heroCropPill}>
                  <Text style={styles.heroCropText}>{plot.crop_type}</Text>
                </View>
              </View>
              <Text style={styles.heroSubtitle}>
                {plot.location} • {formatNumber(plot.area_value)} {plot.area_unit}
              </Text>
              {plot.note ? <Text style={styles.heroNote}>{plot.note}</Text> : null}
            </View>

            <View style={styles.heroIconRow}>
              {plot.latitude && plot.longitude ? (
                <TouchableOpacity
                  style={styles.heroIconBtn}
                  onPress={() => openGoogleMapsDirections(plot.latitude!, plot.longitude!, plot.name)}
                >
                  <Ionicons name="navigate" size={17} color="#FFF" />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={styles.heroIconBtn}
                onPress={() => router.push(`/add-plot?plotId=${plot.id}`)}
              >
                <Ionicons name="pencil" size={16} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.heroProfitLabel}>Lợi nhuận ước tính</Text>
          <Text style={styles.heroProfitValue}>
            {plot.profit >= 0 ? '+' : ''}
            {formatCurrency(plot.profit)}
          </Text>

          <View style={styles.heroSubStats}>
            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatLbl}>Tổng chi phí</Text>
              <Text style={styles.heroStatVal}>{formatCurrency(plot.total_cost)}</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatLbl}>Doanh thu</Text>
              <Text style={styles.heroStatVal}>{formatCurrency(plot.total_revenue)}</Text>
            </View>
          </View>
        </View>

        {/* Thanh hành động nhanh */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.push(`/add-expense?plotId=${plot.id}`)}
          >
            <Ionicons name="add-circle" size={20} color="#FFF" />
            <Text style={styles.primaryBtnText}>Ghi phân / thuốc / công</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.outlineBtn}
            onPress={() => exportExpensesCSV(plot.id)}
          >
            <Ionicons name="download-outline" size={18} color={COLORS.primary} />
            <Text style={styles.outlineBtnText}>Xuất Excel</Text>
          </TouchableOpacity>
        </View>

        {/* Thẻ cơ cấu chi phí gọn */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Cơ cấu chi phí</Text>
          {plot.total_cost > 0 ? (
            <View style={styles.barTrack}>
              {fertPct > 0 && <View style={[styles.barSeg, { width: `${fertPct}%`, backgroundColor: COLORS.fertilizer }]} />}
              {pestPct > 0 && <View style={[styles.barSeg, { width: `${pestPct}%`, backgroundColor: COLORS.pesticide }]} />}
              {laborPct > 0 && <View style={[styles.barSeg, { width: `${laborPct}%`, backgroundColor: COLORS.labor }]} />}
              {otherPct > 0 && <View style={[styles.barSeg, { width: `${otherPct}%`, backgroundColor: COLORS.other }]} />}
            </View>
          ) : null}

          <View style={styles.legendGrid}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: COLORS.fertilizer }]} />
              <View>
                <Text style={styles.legendLbl}>Phân bón</Text>
                <Text style={styles.legendVal}>{formatCurrency(plot.fertilizer_cost)}</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: COLORS.pesticide }]} />
              <View>
                <Text style={styles.legendLbl}>Thuốc BVTV</Text>
                <Text style={styles.legendVal}>{formatCurrency(plot.pesticide_cost)}</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: COLORS.labor }]} />
              <View>
                <Text style={styles.legendLbl}>Nhân công</Text>
                <Text style={styles.legendVal}>{formatCurrency(plot.labor_cost)}</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: COLORS.other }]} />
              <View>
                <Text style={styles.legendLbl}>Chi phí khác</Text>
                <Text style={styles.legendVal}>{formatCurrency(plot.other_cost)}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Vụ mùa & Thu hoạch */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Vụ mùa & Thu hoạch ({seasons.length})</Text>
          <TouchableOpacity style={styles.addLinkPill} onPress={() => setNewSeasonModal(true)}>
            <Ionicons name="add" size={15} color={COLORS.primaryDark} />
            <Text style={styles.addLinkText}>Thêm vụ mới</Text>
          </TouchableOpacity>
        </View>

        {seasons.map((s) => {
          const sProfit = s.revenue - s.total_cost;
          const isCompleted = s.status === 'completed';
          return (
            <View key={s.id} style={styles.seasonCard}>
              <View style={styles.seasonHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.seasonName}>{s.name}</Text>
                  <Text style={styles.seasonDate}>
                    Bắt đầu: {formatDateVN(s.start_date)}
                    {isCompleted && s.end_date ? ` • Chốt: ${formatDateVN(s.end_date)}` : ''}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: isCompleted ? COLORS.background : COLORS.primaryLight },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: isCompleted ? COLORS.textMuted : COLORS.primaryDark },
                    ]}
                  >
                    {isCompleted ? 'Đã chốt' : 'Đang canh tác'}
                  </Text>
                </View>
              </View>

              <View style={styles.seasonMetricsStrip}>
                <View style={styles.metricCol}>
                  <Text style={styles.metricLbl}>Chi phí</Text>
                  <Text style={[styles.metricVal, { color: COLORS.danger }]}>{formatCurrency(s.total_cost)}</Text>
                </View>
                <View style={styles.metricCol}>
                  <Text style={styles.metricLbl}>
                    Thu{s.harvest_yield > 0 ? ` (${formatNumber(s.harvest_yield)} ${s.harvest_unit})` : ''}
                  </Text>
                  <Text style={[styles.metricVal, { color: COLORS.primary }]}>{formatCurrency(s.revenue)}</Text>
                </View>
                <View style={[styles.metricCol, { alignItems: 'flex-end' }]}>
                  <Text style={styles.metricLbl}>Lời / Lỗ</Text>
                  <Text style={[styles.metricVal, { color: sProfit >= 0 ? COLORS.primaryDark : COLORS.danger }]}>
                    {sProfit >= 0 ? '+' : ''}
                    {formatCurrency(sProfit)}
                  </Text>
                </View>
              </View>

              <View style={styles.seasonActionRow}>
                <TouchableOpacity style={styles.seasonEditBtn} onPress={() => openEditSeasonModal(s)}>
                  <Ionicons name="pencil-outline" size={15} color={COLORS.text} />
                  <Text style={styles.seasonEditBtnText}>Sửa vụ</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.seasonHarvestBtn} onPress={() => openHarvestModal(s)}>
                  <Ionicons name="basket-outline" size={15} color={COLORS.primaryDark} />
                  <Text style={styles.seasonHarvestBtnText}>Nhập thu hoạch</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        {/* Nhật ký chi tiết của riêng thửa này */}
        <View style={[styles.sectionHeaderRow, { marginTop: 8 }]}>
          <Text style={styles.sectionTitle}>Nhật ký chi tiết ({expenses.length})</Text>
        </View>

        {expenses.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={34} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>Chưa có chi phí nào cho thửa này.</Text>
          </View>
        ) : (
          expenses.map((e) => {
            const meta = CATEGORY_META[e.category];
            return (
              <TouchableOpacity
                key={e.id}
                style={styles.expCard}
                activeOpacity={0.75}
                onPress={() => router.push(`/add-expense?expenseId=${e.id}`)}
              >
                <View style={styles.expRow}>
                  <View style={[styles.iconBox, { backgroundColor: meta.bg }]}>
                    <Ionicons name={meta.icon} size={19} color={meta.color} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <View style={styles.expTopRow}>
                      <Text style={styles.expName} numberOfLines={1}>{e.item_name}</Text>
                      <Text style={styles.expAmount}>{formatCurrency(e.total_cost)}</Text>
                    </View>

                    <Text style={styles.expMetaLine}>
                      {formatDateVN(e.date)}
                      {e.supplier ? ` • Đại lý: ${e.supplier}` : ''}
                    </Text>

                    <Text style={styles.expSub}>
                      {formatNumber(e.quantity)} {e.unit} × {formatCurrency(e.unit_price)}
                      {e.worker_name ? ` • Thợ: ${e.worker_name}` : ''}
                    </Text>

                    {e.stock_bought !== null ? (
                      <View style={styles.stockPill}>
                        <Text style={styles.stockPillText}>
                          Kho: Mua {formatNumber(e.stock_bought)} • Còn{' '}
                          <Text
                            style={{
                              fontWeight: '800',
                              color: (e.stock_remaining ?? 0) > 0 ? COLORS.primaryDark : COLORS.danger,
                            }}
                          >
                            {formatNumber(e.stock_remaining ?? 0)} {e.stock_unit || e.unit}
                          </Text>
                        </Text>
                      </View>
                    ) : null}

                    {e.note ? <Text style={styles.expNote} numberOfLines={2}>{e.note}</Text> : null}

                    <View style={styles.expBottomRow}>
                      {e.photo_uri ? (
                        <TouchableOpacity style={styles.photoTag} onPress={() => setExpandedPhoto(e.photo_uri)}>
                          <Image source={{ uri: e.photo_uri }} style={styles.miniThumb} />
                          <Text style={styles.photoTagText}>Xem ảnh</Text>
                        </TouchableOpacity>
                      ) : <View />}

                      <View style={styles.expButtons}>
                        <TouchableOpacity
                          onPress={() => router.push(`/add-expense?expenseId=${e.id}`)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={styles.editPill}
                        >
                          <Ionicons name="pencil-outline" size={14} color={COLORS.primaryDark} />
                          <Text style={styles.editPillText}>Sửa</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          onPress={() =>
                            Alert.alert('Xóa mục này?', `${e.item_name} (${formatCurrency(e.total_cost)})`, [
                              { text: 'Hủy', style: 'cancel' },
                              {
                                text: 'Xóa',
                                style: 'destructive',
                                onPress: async () => {
                                  await deleteExpense(e.id);
                                  loadData();
                                },
                              },
                            ])
                          }
                        >
                          <Ionicons name="trash-outline" size={17} color={COLORS.textMuted} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        <TouchableOpacity style={styles.deletePlotBtn} onPress={handleDeletePlot}>
          <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
          <Text style={styles.deletePlotText}>Xóa thửa ruộng này</Text>
        </TouchableOpacity>
      </ScrollView>

      {expandedPhoto ? (
        <TouchableOpacity style={styles.photoOverlay} onPress={() => setExpandedPhoto(null)} activeOpacity={1}>
          <Image source={{ uri: expandedPhoto }} style={styles.fullPhoto} resizeMode="contain" />
          <View style={styles.closePill}>
            <Ionicons name="close" size={20} color="#FFF" />
            <Text style={{ color: '#FFF', fontWeight: '700' }}>Đóng</Text>
          </View>
        </TouchableOpacity>
      ) : null}

      {/* Modal nhập thu hoạch & giá bán */}
      <Modal visible={!!harvestModalSeason} transparent animationType="slide">
        <View style={styles.modalBottomOverlay}>
          <View style={[styles.bottomSheetCard, { paddingBottom: 24 + insets.bottom }]}>
            <Text style={styles.modalTitle}>Thu hoạch: {harvestModalSeason?.name}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLbl}>Sản lượng</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder="VD: 3500"
                  value={yieldInput}
                  onChangeText={(v) => {
                    setYieldInput(v);
                    setRevenueInput('');
                  }}
                />
              </View>
              <View style={{ width: 95 }}>
                <Text style={styles.inputLbl}>Đơn vị</Text>
                <TextInput
                  style={styles.input}
                  value={yieldUnit}
                  onChangeText={setYieldUnit}
                  placeholder="kg / tấn"
                />
              </View>
            </View>

            <Text style={styles.inputLbl}>Giá bán (đ / {yieldUnit || 'kg'})</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              placeholder="VD: 8500"
              value={priceInput}
              onChangeText={(v) => {
                setPriceInput(v);
                setRevenueInput('');
              }}
            />

            <Text style={styles.inputLbl}>Hoặc nhập thẳng Tổng doanh thu (đ)</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              placeholder={`Tự tính: ${formatCurrency(
                (parseFloat(yieldInput.replace(',', '.')) || 0) *
                  (parseFloat(priceInput.replace(/[.,\s]/g, '')) || 0)
              )}`}
              value={revenueInput}
              onChangeText={setRevenueInput}
            />

            <Text style={styles.inputLbl}>Ghi chú vụ mùa</Text>
            <TextInput
              style={styles.input}
              placeholder="VD: Bán cho thương lái A..."
              value={seasonNote}
              onChangeText={setSeasonNote}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.background }]}
                onPress={() => setHarvestModalSeason(null)}
              >
                <Text style={{ color: COLORS.text, fontWeight: '700' }}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.primary }]}
                onPress={() => handleSaveHarvest(false)}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Lưu</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.primaryDark }]}
                onPress={() => handleSaveHarvest(true)}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Chốt vụ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal thêm vụ mới */}
      <Modal visible={newSeasonModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Tạo vụ mùa mới cho {plot.name}</Text>
            <Text style={styles.inputLbl}>Tên vụ mùa *</Text>
            <TextInput
              style={styles.input}
              placeholder="VD: Hè Thu 2026"
              value={newSeasonName}
              onChangeText={setNewSeasonName}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.background }]}
                onPress={() => setNewSeasonModal(false)}
              >
                <Text style={{ color: COLORS.text, fontWeight: '700' }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.primary }]}
                onPress={handleCreateSeason}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Tạo vụ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal chỉnh sửa vụ mùa */}
      <Modal visible={!!editSeason} transparent animationType="slide">
        <View style={styles.modalBottomOverlay}>
          <View style={[styles.bottomSheetCard, { paddingBottom: 24 + insets.bottom }]}>
            <Text style={styles.modalTitle}>Chỉnh sửa vụ mùa</Text>
            <Text style={styles.inputLbl}>Tên vụ mùa *</Text>
            <TextInput
              style={styles.input}
              value={editSeasonName}
              onChangeText={setEditSeasonName}
              placeholder="VD: Đông Xuân 2026"
            />
            <Text style={styles.inputLbl}>Ngày bắt đầu (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={editSeasonStart}
              onChangeText={setEditSeasonStart}
              placeholder="2026-11-26"
            />
            <Text style={styles.inputLbl}>Trạng thái</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: editSeasonStatus === 'active' ? COLORS.primary : COLORS.background },
                ]}
                onPress={() => setEditSeasonStatus('active')}
              >
                <Text style={{ color: editSeasonStatus === 'active' ? '#FFF' : COLORS.text, fontWeight: '700' }}>
                  Đang canh tác
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: editSeasonStatus === 'completed' ? COLORS.primaryDark : COLORS.background },
                ]}
                onPress={() => setEditSeasonStatus('completed')}
              >
                <Text style={{ color: editSeasonStatus === 'completed' ? '#FFF' : COLORS.text, fontWeight: '700' }}>
                  Đã chốt
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLbl}>Ghi chú</Text>
            <TextInput
              style={styles.input}
              value={editSeasonNote}
              onChangeText={setEditSeasonNote}
              placeholder="Ghi chú vụ mùa..."
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.dangerLight }]}
                onPress={handleDeleteSeason}
              >
                <Text style={{ color: COLORS.danger, fontWeight: '700' }}>Xóa</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.background }]}
                onPress={() => setEditSeason(null)}
              >
                <Text style={{ color: COLORS.text, fontWeight: '700' }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: COLORS.primary }]}
                onPress={handleSaveEditSeason}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Lưu</Text>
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
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 14, paddingBottom: 36 },

  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.xl,
    padding: 16,
    marginBottom: 12,
    ...CARD_SHADOW,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  heroTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  heroTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', flexShrink: 1 },
  heroCropPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  heroCropText: { fontSize: 11, fontWeight: '700', color: '#DCFCE7' },
  heroSubtitle: { fontSize: 13, color: '#BBF7D0', fontWeight: '600', marginTop: 3 },
  heroNote: { fontSize: 12, color: '#DCFCE7', fontStyle: 'italic', marginTop: 4 },
  heroIconRow: { flexDirection: 'row', gap: 8 },
  heroIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroProfitLabel: { fontSize: 12, color: '#DCFCE7', marginTop: 14 },
  heroProfitValue: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', marginTop: 2, marginBottom: 12 },
  heroSubStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  heroStatCol: { flex: 1 },
  heroStatDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: 12 },
  heroStatLbl: { fontSize: 11, color: '#DCFCE7' },
  heroStatVal: { fontSize: 15, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },

  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  primaryBtn: {
    flex: 1.4,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    ...CARD_SHADOW,
  },
  primaryBtnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  outlineBtn: {
    flex: 0.75,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
  },
  outlineBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 14 },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  cardSectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
  barTrack: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.background,
    overflow: 'hidden',
    marginBottom: 12,
  },
  barSeg: { height: '100%' },
  legendGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  legendItem: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  legendLbl: { fontSize: 11, color: COLORS.textMuted },
  legendVal: { fontSize: 13, fontWeight: '800', color: COLORS.text },

  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  addLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  addLinkText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },

  seasonCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  seasonHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  seasonName: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  seasonDate: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADIUS.full },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  seasonMetricsStrip: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: 10,
    marginTop: 10,
  },
  metricCol: { flex: 1 },
  metricLbl: { fontSize: 11, color: COLORS.textMuted },
  metricVal: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  seasonActionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  seasonEditBtn: {
    flex: 0.7,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.sm,
  },
  seasonEditBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  seasonHarvestBtn: {
    flex: 1.3,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.sm,
  },
  seasonHarvestBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark },

  emptyBox: {
    backgroundColor: COLORS.surface,
    padding: 24,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  emptyText: { color: COLORS.textMuted, marginTop: 8, fontSize: 13 },

  expCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 12,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  expRow: { flexDirection: 'row', gap: 11 },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  expTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  expName: { fontSize: 15, fontWeight: '800', color: COLORS.text, flex: 1 },
  expAmount: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  expMetaLine: { fontSize: 12, color: COLORS.primary, fontWeight: '600', marginTop: 2 },
  expSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  stockPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 5,
  },
  stockPillText: { fontSize: 11, color: COLORS.primaryDark, fontWeight: '600' },
  expNote: { fontSize: 12, color: COLORS.textMuted, fontStyle: 'italic', marginTop: 4 },
  expBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  photoTag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.background, paddingRight: 8, borderRadius: 6 },
  miniThumb: { width: 24, height: 24, borderRadius: 5 },
  photoTagText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  expButtons: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  editPillText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },

  deletePlotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: COLORS.surface,
  },
  deletePlotText: { color: COLORS.danger, fontWeight: '700', fontSize: 14 },

  photoOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
  fullPhoto: { width: '100%', height: '80%' },
  closePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  modalBottomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 18 },
  bottomSheetCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: 20,
    paddingBottom: 32,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text, marginBottom: 12 },
  inputLbl: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    marginBottom: 10,
    backgroundColor: COLORS.background,
    color: COLORS.text,
  },
  modalActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  modalBtn: { flex: 1, height: 46, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
});
