/**
 * Tính ngày an toàn thu hoạch sau khi phun thuốc
 * @param sprayDate ISO date string "YYYY-MM-DD"
 * @param quarantineDays số ngày cách ly
 * @returns ISO date string "YYYY-MM-DD"
 */
export function calcSafeHarvestDate(sprayDate: string, quarantineDays: number): string {
  if (!sprayDate || quarantineDays <= 0) return '';
  const d = new Date(sprayDate);
  if (isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + quarantineDays);
  return d.toISOString().split('T')[0];
}

/**
 * Số ngày còn lại đến ngày an toàn thu hoạch
 * Trả về số âm nếu đã qua ngày an toàn
 */
export function daysUntilSafe(safeHarvestDate: string): number {
  if (!safeHarvestDate) return -999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const safe = new Date(safeHarvestDate);
  safe.setHours(0, 0, 0, 0);
  return Math.ceil((safe.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Trạng thái cách ly thuốc BVTV
 */
export type QuarantineStatus = 'safe' | 'warning' | 'danger' | 'none';

export function getQuarantineStatus(safeHarvestDate: string): QuarantineStatus {
  if (!safeHarvestDate) return 'none';
  const days = daysUntilSafe(safeHarvestDate);
  if (days <= 0) return 'safe';
  if (days <= 3) return 'warning';
  return 'danger';
}

