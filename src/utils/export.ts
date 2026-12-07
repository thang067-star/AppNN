import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getExpenses, getPlotSummaries } from '../db/database';
import { CATEGORY_META } from '../constants/theme';
import { todayISO } from './format';

function escapeCsv(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportExpensesCSV(plotId?: number): Promise<void> {
  const expenses = await getExpenses({ plotId });
  const plots = await getPlotSummaries();

  const header = [
    'Ngày',
    'Khu vực',
    'Thửa ruộng',
    'Vụ mùa',
    'Loại chi phí',
    'Tên vật tư / Công việc',
    'Số lượng',
    'Đơn vị',
    'Đơn giá (đ)',
    'Thành tiền (đ)',
    'Người làm / Thợ',
    'Tên đại lý',
    'Đã mua vào kho',
    'Tồn kho còn lại',
    'Ghi chú',
  ];

  const rows = expenses.map((e) => [
    e.date,
    e.plot_location,
    e.plot_name,
    e.season_name || '',
    CATEGORY_META[e.category]?.label || e.category,
    e.item_name,
    e.quantity,
    e.unit,
    e.unit_price,
    e.total_cost,
    e.worker_name,
    e.supplier,
    e.stock_bought ?? '',
    e.stock_remaining ?? '',
    e.note,
  ]);

  const summaryHeader = [
    '',
    'TỔNG HỢP THEO THỬA RUỘNG',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
  ];
  const plotCols = [
    'Khu vực',
    'Thửa ruộng',
    'Diện tích',
    'Cây trồng',
    'Tiền phân bón',
    'Tiền thuốc BVTV',
    'Tiền nhân công',
    'Chi phí khác',
    'Tổng chi phí',
    'Doanh thu',
    'Lợi nhuận',
    '',
  ];
  const filteredPlots = plotId ? plots.filter((p) => p.id === plotId) : plots;
  const plotRows = filteredPlots.map((p) => [
    p.location,
    p.name,
    `${p.area_value} ${p.area_unit}`,
    p.crop_type,
    p.fertilizer_cost,
    p.pesticide_cost,
    p.labor_cost,
    p.other_cost,
    p.total_cost,
    p.total_revenue,
    p.profit,
    '',
  ]);

  const allLines = [
    header.map(escapeCsv).join(','),
    ...rows.map((r) => r.map(escapeCsv).join(',')),
    '',
    summaryHeader.map(escapeCsv).join(','),
    plotCols.map(escapeCsv).join(','),
    ...plotRows.map((r) => r.map(escapeCsv).join(',')),
  ];

  // UTF-8 BOM để mở bằng Excel tiếng Việt không bị lỗi font
  const csvContent = '\uFEFF' + allLines.join('\r\n');
  const filename = `nhat-ky-ruong-${todayISO()}.csv`;
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(csvContent);

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Thiết bị không hỗ trợ chia sẻ file.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Xuất báo cáo Excel (CSV)',
    UTI: 'public.comma-separated-values-text',
  });
}
