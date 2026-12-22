import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createPlotWithInitialSeason, getPlotById, updatePlot } from '../db/database';
import { CARD_SHADOW, COLORS, RADIUS } from '../constants/theme';
import { todayISO } from '../utils/format';
import { getCurrentLocation, formatCoords } from '../utils/location';

const AREA_UNITS = ['công', 'sào', 'ha', 'm²'];
const CROPS = ['Lúa', 'Rau màu', 'Cây ăn trái', 'Bắp / Ngô', 'Khác'];

export default function AddPlotScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ plotId?: string }>();
  const editingPlotId = params.plotId ? Number(params.plotId) : null;
  const isEditing = !!editingPlotId;

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [areaValue, setAreaValue] = useState('');
  const [areaUnit, setAreaUnit] = useState('công');
  const [cropType, setCropType] = useState('Lúa');
  const [seasonName, setSeasonName] = useState(`Vụ ${new Date().getFullYear()}`);
  const [note, setNote] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingPlotId) return;
    getPlotById(editingPlotId).then((p) => {
      if (!p) return;
      setName(p.name);
      setLocation(p.location);
      setAreaValue(p.area_value > 0 ? String(p.area_value) : '');
      setAreaUnit(p.area_unit || 'công');
      setCropType(p.crop_type || 'Lúa');
      setNote(p.note || '');
      setLatitude(p.latitude);
      setLongitude(p.longitude);
    });
  }, [editingPlotId]);

  const handleGetGPS = async () => {
    try {
      setGpsLoading(true);
      const coords = await getCurrentLocation();
      if (coords) {
        setLatitude(coords.latitude);
        setLongitude(coords.longitude);
      }
    } catch (err) {
      Alert.alert('Không lấy được GPS', err instanceof Error ? err.message : 'Lỗi không xác định.');
    } finally {
      setGpsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên thửa ruộng (VD: Ruộng Bãi Giữa).');
      return;
    }
    if (!location.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập khu vực / địa điểm để phân biệt với các thửa nơi khác.');
      return;
    }

    const parsedArea = parseFloat(areaValue.replace(',', '.')) || 0;
    try {
      setSaving(true);
      if (editingPlotId) {
        await updatePlot(editingPlotId, {
          name,
          location,
          area_value: parsedArea,
          area_unit: areaUnit,
          crop_type: cropType,
          note,
          latitude,
          longitude,
        });
      } else {
        await createPlotWithInitialSeason({
          name,
          location,
          area_value: parsedArea,
          area_unit: areaUnit,
          crop_type: cropType,
          note,
          season_name: seasonName,
          created_at: todayISO(),
          latitude,
          longitude,
        });
      }
      router.back();
    } catch (err) {
      Alert.alert('Lỗi', err instanceof Error ? err.message : 'Không thể lưu thửa ruộng.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: isEditing ? 'Chỉnh sửa thửa ruộng' : 'Thêm thửa ruộng mới' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Card 1: Vị trí & Nhận diện */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>1. Vị trí & Nhận diện</Text>

          <Text style={styles.label}>Tên thửa ruộng *</Text>
          <TextInput
            style={styles.input}
            placeholder="VD: Ruộng Bãi Giữa, Thửa số 3..."
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Khu vực / Địa điểm *</Text>
          <TextInput
            style={styles.input}
            placeholder="VD: Cánh đồng Bắc - Xã A, Khu kênh 2..."
            value={location}
            onChangeText={setLocation}
          />

          <Text style={styles.label}>Tọa độ GPS (chỉ đường Google Maps)</Text>
          <View style={styles.gpsRow}>
            <View style={styles.gpsCoordBox}>
              <Ionicons name="location-sharp" size={16} color={latitude ? COLORS.primary : COLORS.textMuted} />
              <Text style={[styles.gpsText, { color: latitude ? COLORS.text : COLORS.textMuted }]} numberOfLines={1}>
                {formatCoords(latitude, longitude)}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.gpsBtn, gpsLoading && { opacity: 0.6 }]}
              onPress={handleGetGPS}
              disabled={gpsLoading}
            >
              {gpsLoading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Ionicons name="navigate" size={16} color="#FFF" />
              )}
              <Text style={styles.gpsBtnText}>{latitude ? 'Cập nhật' : 'Lấy GPS'}</Text>
            </TouchableOpacity>
          </View>
          {latitude ? (
            <TouchableOpacity onPress={() => { setLatitude(null); setLongitude(null); }} style={{ marginTop: 4 }}>
              <Text style={styles.clearGps}>✕ Xóa tọa độ</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Card 2: Diện tích & Canh tác */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>2. Diện tích & Canh tác</Text>

          <Text style={styles.label}>Diện tích & Đơn vị</Text>
          <View style={styles.row}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              placeholder="VD: 5.5"
              keyboardType="decimal-pad"
              value={areaValue}
              onChangeText={setAreaValue}
            />
            <View style={styles.unitRow}>
              {AREA_UNITS.map((u) => (
                <TouchableOpacity
                  key={u}
                  style={[styles.chip, areaUnit === u && styles.chipActive]}
                  onPress={() => setAreaUnit(u)}
                >
                  <Text style={[styles.chipText, areaUnit === u && styles.chipTextActive]}>{u}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <Text style={[styles.label, { marginTop: 12 }]}>Loại cây trồng</Text>
          <View style={styles.wrapRow}>
            {CROPS.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.chip, cropType === c && styles.chipActive]}
                onPress={() => setCropType(c)}
              >
                <Text style={[styles.chipText, cropType === c && styles.chipTextActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {!isEditing && (
            <>
              <Text style={[styles.label, { marginTop: 12 }]}>Vụ mùa đang canh tác</Text>
              <TextInput
                style={styles.input}
                placeholder="VD: Đông Xuân 2026, Hè Thu 2026..."
                value={seasonName}
                onChangeText={setSeasonName}
              />
            </>
          )}

          <Text style={[styles.label, isEditing && { marginTop: 12 }]}>Ghi chú thêm</Text>
          <TextInput
            style={[styles.input, { height: 74, textAlignVertical: 'top', paddingTop: 10, marginBottom: 0 }]}
            placeholder="VD: Đất thịt pha cát, gần trạm bơm..."
            multiline
            value={note}
            onChangeText={setNote}
          />
        </View>
      </ScrollView>

      {/* Sticky bottom bar */}
      <View style={[styles.stickyFooter, { paddingBottom: 14 + insets.bottom }]}>
        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" />
          <Text style={styles.saveBtnText}>
            {saving ? 'Đang lưu...' : isEditing ? 'Cập nhật thửa ruộng' : 'Lưu thửa ruộng'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, paddingBottom: 28 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.primaryDark, marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, marginBottom: 5 },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    marginBottom: 12,
    color: COLORS.text,
  },
  gpsRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  gpsCoordBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 44,
  },
  gpsText: { fontSize: 13, flex: 1 },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: RADIUS.md,
  },
  gpsBtnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  clearGps: { fontSize: 12, fontWeight: '600', color: COLORS.danger },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  unitRow: { flexDirection: 'row', gap: 5 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    height: 40,
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  chipTextActive: { color: '#FFF' },
  stickyFooter: {
    backgroundColor: COLORS.surface,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    height: 50,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...CARD_SHADOW,
  },
  saveBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
});
