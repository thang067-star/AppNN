import * as SQLite from 'expo-sqlite';
import { normalizeDateToISO, parseDateTimestamp } from '../utils/format';

export type ExpenseCategory = 'fertilizer' | 'pesticide' | 'labor' | 'other';

export interface Plot {
  id: number;
  name: string;
  location: string;
  area_value: number;
  area_unit: string;
  crop_type: string;
  note: string;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
}

export interface Season {
  id: number;
  plot_id: number;
  name: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'completed';
  harvest_yield: number;
  harvest_unit: string;
  sell_price: number;
  revenue: number;
  note: string;
}

export interface Expense {
  id: number;
  plot_id: number;
  season_id: number | null;
  category: ExpenseCategory;
  item_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_cost: number;
  worker_name: string;
  supplier: string;          // Tên đại lý bán phân/thuốc
  quarantine_days: number;   // Số ngày cách ly (thuốc BVTV)
  spray_date: string;        // Ngày phun/sử dụng
  safe_harvest_date: string; // Ngày an toàn thu hoạch = spray_date + quarantine_days
  photo_uri: string;         // URI ảnh đính kèm
  date: string;
  note: string;
}

export interface PlotSummary extends Plot {
  active_season_id: number | null;
  active_season_name: string | null;
  fertilizer_cost: number;
  pesticide_cost: number;
  labor_cost: number;
  other_cost: number;
  total_cost: number;
  total_revenue: number;
  profit: number;
  expense_count: number;
  // Cảnh báo cách ly: số lần phun thuốc chưa hết thời gian cách ly
  unsafe_pesticide_count: number;
}

export interface CatalogItem {
  id: number;
  category: ExpenseCategory;
  name: string;
  default_unit: string;
  last_price: number;
  last_supplier: string;
  default_quarantine_days: number; // Số ngày cách ly mặc định
}

// ==================================================
//  TỒN KHO (kho_items)
// ==================================================
export interface StockItem {
  id: number;
  category: ExpenseCategory;
  name: string;
  unit: string;
  current_qty: number;      // Tồn hiện tại
  total_bought: number;     // Tổng đã mua
  total_used: number;       // Tổng đã dùng (tự cộng khi ghi expense)
  last_price: number;
  supplier: string;
  note: string;
  updated_at: string;
}

// ==================================================
//  NỢ / CÔNG NỢ ĐẠI LÝ (debts)
// ==================================================
export interface Debt {
  id: number;
  person_name: string;    // Tên đại lý / thợ
  debt_type: 'owe' | 'owed'; // 'owe' = mình nợ, 'owed' = người khác nợ mình
  amount: number;
  paid: number;
  remaining: number;
  description: string;
  date: string;
  note: string;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('qlnn_offline.db');
      await initSchema(db);
      return db;
    })();
  }
  return dbPromise;
}

async function initSchema(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS plots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      area_value REAL NOT NULL DEFAULT 0,
      area_unit TEXT NOT NULL DEFAULT 'công',
      crop_type TEXT NOT NULL DEFAULT 'Lúa',
      note TEXT NOT NULL DEFAULT '',
      latitude REAL,
      longitude REAL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seasons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plot_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      harvest_yield REAL NOT NULL DEFAULT 0,
      harvest_unit TEXT NOT NULL DEFAULT 'kg',
      sell_price REAL NOT NULL DEFAULT 0,
      revenue REAL NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (plot_id) REFERENCES plots(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plot_id INTEGER NOT NULL,
      season_id INTEGER,
      category TEXT NOT NULL,
      item_name TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'lần',
      unit_price REAL NOT NULL DEFAULT 0,
      total_cost REAL NOT NULL DEFAULT 0,
      worker_name TEXT NOT NULL DEFAULT '',
      supplier TEXT NOT NULL DEFAULT '',
      quarantine_days INTEGER NOT NULL DEFAULT 0,
      spray_date TEXT NOT NULL DEFAULT '',
      safe_harvest_date TEXT NOT NULL DEFAULT '',
      photo_uri TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (plot_id) REFERENCES plots(id) ON DELETE CASCADE,
      FOREIGN KEY (season_id) REFERENCES seasons(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS catalog_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      default_unit TEXT NOT NULL,
      last_price REAL NOT NULL DEFAULT 0,
      last_supplier TEXT NOT NULL DEFAULT '',
      default_quarantine_days INTEGER NOT NULL DEFAULT 0,
      UNIQUE(category, name)
    );

    CREATE TABLE IF NOT EXISTS stock_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'kg',
      current_qty REAL NOT NULL DEFAULT 0,
      total_bought REAL NOT NULL DEFAULT 0,
      total_used REAL NOT NULL DEFAULT 0,
      last_price REAL NOT NULL DEFAULT 0,
      supplier TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(category, name)
    );

    CREATE TABLE IF NOT EXISTS debts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      person_name TEXT NOT NULL,
      debt_type TEXT NOT NULL DEFAULT 'owe',
      amount REAL NOT NULL DEFAULT 0,
      paid REAL NOT NULL DEFAULT 0,
      remaining REAL NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT ''
    );
  `);

  // Thêm cột mới vào bảng cũ nếu nâng cấp từ phiên bản cũ
  const colChecks = [
    'ALTER TABLE plots ADD COLUMN latitude REAL',
    'ALTER TABLE plots ADD COLUMN longitude REAL',
    'ALTER TABLE expenses ADD COLUMN quarantine_days INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE expenses ADD COLUMN spray_date TEXT NOT NULL DEFAULT \'\'',
    'ALTER TABLE expenses ADD COLUMN safe_harvest_date TEXT NOT NULL DEFAULT \'\'',
    'ALTER TABLE expenses ADD COLUMN photo_uri TEXT NOT NULL DEFAULT \'\'',
    'ALTER TABLE expenses ADD COLUMN supplier TEXT NOT NULL DEFAULT \'\'',
    'ALTER TABLE catalog_items ADD COLUMN default_quarantine_days INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE catalog_items ADD COLUMN last_supplier TEXT NOT NULL DEFAULT \'\'',
  ];
  for (const sql of colChecks) {
    try { await db.execAsync(sql); } catch { /* column already exists */ }
  }

  const countRow = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM catalog_items');
  if (!countRow || countRow.count === 0) {
    await db.execAsync(`
      INSERT OR IGNORE INTO catalog_items (category, name, default_unit, last_price, default_quarantine_days) VALUES
        ('fertilizer', 'Phân Urê (Đạm)', 'kg', 12000, 0),
        ('fertilizer', 'Phân NPK 20-20-15', 'bao (50kg)', 850000, 0),
        ('fertilizer', 'Phân Kali', 'kg', 16000, 0),
        ('fertilizer', 'Phân DAP', 'bao (50kg)', 950000, 0),
        ('fertilizer', 'Phân hữu cơ vi sinh', 'bao', 180000, 0),
        ('pesticide', 'Thuốc trừ sâu', 'chai', 140000, 14),
        ('pesticide', 'Thuốc trừ bệnh / đạo ôn', 'gói', 45000, 14),
        ('pesticide', 'Thuốc trừ cỏ', 'chai', 120000, 21),
        ('pesticide', 'Thuốc dưỡng lá / kích bông', 'chai', 110000, 7),
        ('labor', 'Làm đất / Cày xới', 'công', 350000, 0),
        ('labor', 'Cấy / Gieo sạ', 'công', 300000, 0),
        ('labor', 'Bón phân', 'công', 280000, 0),
        ('labor', 'Phun thuốc BVTV', 'bình/lần', 50000, 0),
        ('labor', 'Làm cỏ', 'công', 250000, 0),
        ('labor', 'Thu hoạch / Gặt đập', 'công', 400000, 0),
        ('other', 'Giống cây trồng', 'kg', 25000, 0),
        ('other', 'Bơm nước / Thủy lợi', 'lần', 150000, 0);
    `);
  }
}

// ============================================================
//  PLOTS
// ============================================================
export async function getPlotSummaries(locationFilter?: string): Promise<PlotSummary[]> {
  const db = await getDb();
  const today = new Date().toISOString().split('T')[0];
  const whereClause = locationFilter && locationFilter !== 'Tất cả' ? 'WHERE p.location = ?' : '';
  const params = locationFilter && locationFilter !== 'Tất cả' ? [locationFilter] : [];

  return db.getAllAsync<PlotSummary>(
    `
    SELECT
      p.*,
      (SELECT s.id FROM seasons s WHERE s.plot_id = p.id AND s.status = 'active' ORDER BY s.id DESC LIMIT 1) AS active_season_id,
      (SELECT s.name FROM seasons s WHERE s.plot_id = p.id AND s.status = 'active' ORDER BY s.id DESC LIMIT 1) AS active_season_name,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'fertilizer'), 0) AS fertilizer_cost,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'pesticide'), 0) AS pesticide_cost,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'labor'), 0) AS labor_cost,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'other'), 0) AS other_cost,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id), 0) AS total_cost,
      COALESCE((SELECT SUM(s.revenue) FROM seasons s WHERE s.plot_id = p.id), 0) AS total_revenue,
      COALESCE((SELECT SUM(s.revenue) FROM seasons s WHERE s.plot_id = p.id), 0) - COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id), 0) AS profit,
      COALESCE((SELECT COUNT(*) FROM expenses e WHERE e.plot_id = p.id), 0) AS expense_count,
      COALESCE((SELECT COUNT(*) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'pesticide' AND e.safe_harvest_date != '' AND e.safe_harvest_date > ?), 0) AS unsafe_pesticide_count
    FROM plots p
    ${whereClause}
    ORDER BY p.location ASC, p.name ASC
    `,
    [today, ...params]
  );
}

export async function getLocations(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ location: string }>('SELECT DISTINCT location FROM plots ORDER BY location ASC');
  return rows.map((r) => r.location);
}

export async function getPlotById(id: number): Promise<PlotSummary | null> {
  const db = await getDb();
  const today = new Date().toISOString().split('T')[0];
  return db.getFirstAsync<PlotSummary>(
    `
    SELECT
      p.*,
      (SELECT s.id FROM seasons s WHERE s.plot_id = p.id AND s.status = 'active' ORDER BY s.id DESC LIMIT 1) AS active_season_id,
      (SELECT s.name FROM seasons s WHERE s.plot_id = p.id AND s.status = 'active' ORDER BY s.id DESC LIMIT 1) AS active_season_name,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'fertilizer'), 0) AS fertilizer_cost,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'pesticide'), 0) AS pesticide_cost,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'labor'), 0) AS labor_cost,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'other'), 0) AS other_cost,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id), 0) AS total_cost,
      COALESCE((SELECT SUM(s.revenue) FROM seasons s WHERE s.plot_id = p.id), 0) AS total_revenue,
      COALESCE((SELECT SUM(s.revenue) FROM seasons s WHERE s.plot_id = p.id), 0) - COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.plot_id = p.id), 0) AS profit,
      COALESCE((SELECT COUNT(*) FROM expenses e WHERE e.plot_id = p.id), 0) AS expense_count,
      COALESCE((SELECT COUNT(*) FROM expenses e WHERE e.plot_id = p.id AND e.category = 'pesticide' AND e.safe_harvest_date != '' AND e.safe_harvest_date > ?), 0) AS unsafe_pesticide_count
    FROM plots p
    WHERE p.id = ?
    `,
    [today, id]
  );
}

export async function createPlotWithInitialSeason(input: {
  name: string;
  location: string;
  area_value: number;
  area_unit: string;
  crop_type: string;
  note: string;
  season_name: string;
  created_at: string;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<number> {
  const db = await getDb();
  let newPlotId = 0;
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      'INSERT INTO plots (name, location, area_value, area_unit, crop_type, note, latitude, longitude, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        input.name.trim(),
        input.location.trim(),
        input.area_value,
        input.area_unit,
        input.crop_type.trim(),
        input.note.trim(),
        input.latitude ?? null,
        input.longitude ?? null,
        input.created_at,
      ]
    );
    newPlotId = res.lastInsertRowId;
    if (input.season_name.trim()) {
      await db.runAsync(
        'INSERT INTO seasons (plot_id, name, start_date, status) VALUES (?, ?, ?, ?)',
        [newPlotId, input.season_name.trim(), input.created_at, 'active']
      );
    }
  });
  return newPlotId;
}

export async function updatePlotLocation(id: number, latitude: number, longitude: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE plots SET latitude = ?, longitude = ? WHERE id = ?', [latitude, longitude, id]);
}

export async function updatePlot(
  id: number,
  input: {
    name: string;
    location: string;
    area_value: number;
    area_unit: string;
    crop_type: string;
    note: string;
    latitude?: number | null;
    longitude?: number | null;
  }
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE plots
     SET name = ?, location = ?, area_value = ?, area_unit = ?, crop_type = ?, note = ?, latitude = ?, longitude = ?
     WHERE id = ?`,
    [
      input.name.trim(),
      input.location.trim(),
      input.area_value,
      input.area_unit,
      input.crop_type.trim(),
      input.note.trim(),
      input.latitude ?? null,
      input.longitude ?? null,
      id,
    ]
  );
}

export async function deletePlot(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM plots WHERE id = ?', [id]);
}

// ============================================================
//  SEASONS
// ============================================================
export async function getSeasonsByPlot(plotId: number): Promise<(Season & { total_cost: number })[]> {
  const db = await getDb();
  return db.getAllAsync<Season & { total_cost: number }>(
    `
    SELECT s.*,
      COALESCE((SELECT SUM(e.total_cost) FROM expenses e WHERE e.season_id = s.id), 0) AS total_cost
    FROM seasons s
    WHERE s.plot_id = ?
    ORDER BY CASE WHEN s.status = 'active' THEN 0 ELSE 1 END, s.id DESC
    `,
    [plotId]
  );
}

export async function createSeason(input: {
  plot_id: number;
  name: string;
  start_date: string;
}): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO seasons (plot_id, name, start_date, status) VALUES (?, ?, ?, ?)',
    [input.plot_id, input.name.trim(), input.start_date, 'active']
  );
  return res.lastInsertRowId;
}

export async function updateSeasonHarvest(input: {
  id: number;
  harvest_yield: number;
  harvest_unit: string;
  sell_price: number;
  revenue: number;
  status: 'active' | 'completed';
  end_date: string;
  note: string;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE seasons
     SET harvest_yield = ?, harvest_unit = ?, sell_price = ?, revenue = ?, status = ?, end_date = ?, note = ?
     WHERE id = ?`,
    [input.harvest_yield, input.harvest_unit, input.sell_price, input.revenue, input.status, input.end_date, input.note.trim(), input.id]
  );
}

export async function updateSeasonDetails(input: {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'completed';
  note: string;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE seasons SET name = ?, start_date = ?, end_date = ?, status = ?, note = ? WHERE id = ?`,
    [input.name.trim(), input.start_date.trim(), input.end_date.trim(), input.status, input.note.trim(), input.id]
  );
}

export async function deleteSeason(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM seasons WHERE id = ?', [id]);
}

// ============================================================
//  EXPENSES
// ============================================================
export type ExpenseWithDetails = Expense & {
  plot_name: string;
  plot_location: string;
  season_name: string | null;
  stock_bought: number | null;
  stock_remaining: number | null;
  stock_unit: string | null;
};

export async function getExpenses(filters?: {
  plotId?: number;
  seasonId?: number;
  category?: ExpenseCategory | 'all';
  limit?: number;
}): Promise<ExpenseWithDetails[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.plotId) { conditions.push('e.plot_id = ?'); params.push(filters.plotId); }
  if (filters?.seasonId) { conditions.push('e.season_id = ?'); params.push(filters.seasonId); }
  if (filters?.category && filters.category !== 'all') { conditions.push('e.category = ?'); params.push(filters.category); }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await db.getAllAsync<ExpenseWithDetails>(
    `
    SELECT e.*, p.name AS plot_name, p.location AS plot_location, s.name AS season_name,
      st.total_bought AS stock_bought,
      st.current_qty AS stock_remaining,
      st.unit AS stock_unit
    FROM expenses e
    JOIN plots p ON e.plot_id = p.id
    LEFT JOIN seasons s ON e.season_id = s.id
    LEFT JOIN stock_items st ON st.category = e.category AND st.name = e.item_name
    ${whereClause}
    ORDER BY e.id DESC
    `,
    params
  );

  rows.sort((a, b) => {
    const timeDiff = parseDateTimestamp(b.date) - parseDateTimestamp(a.date);
    if (timeDiff !== 0) return timeDiff;
    return b.id - a.id;
  });

  if (filters?.limit && filters.limit > 0) {
    return rows.slice(0, Number(filters.limit));
  }
  return rows;
}

export async function getUnsafePesticideExpenses(): Promise<(Expense & { plot_name: string; plot_location: string })[]> {
  const db = await getDb();
  const today = new Date().toISOString().split('T')[0];
  return db.getAllAsync(
    `
    SELECT e.*, p.name AS plot_name, p.location AS plot_location
    FROM expenses e
    JOIN plots p ON e.plot_id = p.id
    WHERE e.category = 'pesticide' AND e.safe_harvest_date != '' AND e.safe_harvest_date > ?
    ORDER BY e.safe_harvest_date ASC
    `,
    [today]
  );
}

export async function addExpense(input: Omit<Expense, 'id'> & { bought_qty?: number }): Promise<number> {
  const db = await getDb();
  let id = 0;
  const itemName = input.item_name.trim();
  const unit = input.unit.trim();
  const supplier = input.supplier.trim();
  const boughtQty = input.bought_qty ?? 0;

  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      `INSERT INTO expenses (plot_id, season_id, category, item_name, quantity, unit, unit_price, total_cost, worker_name, supplier, quarantine_days, spray_date, safe_harvest_date, photo_uri, date, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.plot_id,
        input.season_id,
        input.category,
        itemName,
        input.quantity,
        unit,
        input.unit_price,
        input.total_cost,
        input.worker_name.trim(),
        supplier,
        input.quarantine_days,
        input.spray_date ? normalizeDateToISO(input.spray_date) : '',
        input.safe_harvest_date,
        input.photo_uri,
        normalizeDateToISO(input.date),
        input.note.trim(),
      ]
    );
    id = res.lastInsertRowId;

    await db.runAsync(
      `INSERT INTO catalog_items (category, name, default_unit, last_price, last_supplier, default_quarantine_days)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(category, name) DO UPDATE SET
         default_unit = excluded.default_unit,
         last_price = CASE WHEN excluded.last_price > 0 THEN excluded.last_price ELSE catalog_items.last_price END,
         last_supplier = CASE WHEN excluded.last_supplier != '' THEN excluded.last_supplier ELSE catalog_items.last_supplier END,
         default_quarantine_days = CASE WHEN excluded.default_quarantine_days > 0 THEN excluded.default_quarantine_days ELSE catalog_items.default_quarantine_days END`,
      [input.category, itemName, unit, input.unit_price, supplier, input.quarantine_days]
    );

    if (boughtQty > 0) {
      await db.runAsync(
        `INSERT INTO stock_items (category, name, unit, current_qty, total_bought, total_used, last_price, supplier, note, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, '', ?)
         ON CONFLICT(category, name) DO UPDATE SET
           current_qty = current_qty + excluded.current_qty,
           total_bought = total_bought + excluded.current_qty,
           last_price = CASE WHEN excluded.last_price > 0 THEN excluded.last_price ELSE stock_items.last_price END,
           supplier = CASE WHEN excluded.supplier != '' THEN excluded.supplier ELSE stock_items.supplier END,
           updated_at = excluded.updated_at`,
        [input.category, itemName, unit, boughtQty, boughtQty, input.unit_price, supplier, input.date]
      );
    }

    // Tự động trừ tồn kho nếu có trong kho
    if (input.quantity > 0) {
      await db.runAsync(
        `UPDATE stock_items SET
           current_qty = MAX(0, current_qty - ?),
           total_used = total_used + ?,
           supplier = CASE WHEN ? != '' THEN ? ELSE supplier END,
           updated_at = ?
         WHERE category = ? AND name = ?`,
        [input.quantity, input.quantity, supplier, supplier, input.date, input.category, itemName]
      );
    }
  });
  return id;
}

export async function getSuppliers(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ supplier: string }>(
    `SELECT DISTINCT supplier FROM (
       SELECT supplier FROM stock_items WHERE supplier != ''
       UNION
       SELECT supplier FROM expenses WHERE supplier != ''
     ) ORDER BY supplier ASC`
  );
  return rows.map((r) => r.supplier);
}

export async function getExpenseById(id: number): Promise<Expense | null> {
  const db = await getDb();
  return db.getFirstAsync<Expense>('SELECT * FROM expenses WHERE id = ?', [id]);
}

export async function updateExpense(id: number, input: Omit<Expense, 'id'>): Promise<void> {
  const db = await getDb();
  const itemName = input.item_name.trim();
  const unit = input.unit.trim();
  const supplier = input.supplier.trim();

  await db.withTransactionAsync(async () => {
    const old = await db.getFirstAsync<Expense>('SELECT * FROM expenses WHERE id = ?', [id]);

    // Hoàn trả tồn kho cũ nếu có
    if (old && old.quantity > 0) {
      await db.runAsync(
        `UPDATE stock_items SET
           current_qty = current_qty + ?,
           total_used = MAX(0, total_used - ?)
         WHERE category = ? AND name = ?`,
        [old.quantity, old.quantity, old.category, old.item_name]
      );
    }

    await db.runAsync(
      `UPDATE expenses
       SET plot_id = ?, season_id = ?, category = ?, item_name = ?, quantity = ?, unit = ?,
           unit_price = ?, total_cost = ?, worker_name = ?, supplier = ?, quarantine_days = ?,
           spray_date = ?, safe_harvest_date = ?, photo_uri = ?, date = ?, note = ?
       WHERE id = ?`,
      [
        input.plot_id,
        input.season_id,
        input.category,
        itemName,
        input.quantity,
        unit,
        input.unit_price,
        input.total_cost,
        input.worker_name.trim(),
        supplier,
        input.quarantine_days,
        input.spray_date ? normalizeDateToISO(input.spray_date) : '',
        input.safe_harvest_date,
        input.photo_uri,
        normalizeDateToISO(input.date),
        input.note.trim(),
        id,
      ]
    );

    if (input.quantity > 0) {
      await db.runAsync(
        `UPDATE stock_items SET
           current_qty = MAX(0, current_qty - ?),
           total_used = total_used + ?,
           supplier = CASE WHEN ? != '' THEN ? ELSE supplier END,
           updated_at = ?
         WHERE category = ? AND name = ?`,
        [input.quantity, input.quantity, supplier, supplier, input.date, input.category, itemName]
      );
    }
  });
}

export async function deleteExpense(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM expenses WHERE id = ?', [id]);
}

export async function getCatalogItems(category?: ExpenseCategory): Promise<CatalogItem[]> {
  const db = await getDb();
  if (category) {
    return db.getAllAsync<CatalogItem>('SELECT * FROM catalog_items WHERE category = ? ORDER BY name ASC', [category]);
  }
  return db.getAllAsync<CatalogItem>('SELECT * FROM catalog_items ORDER BY category ASC, name ASC');
}

// ============================================================
//  TỒN KHO
// ============================================================
export async function getStockItems(category?: ExpenseCategory): Promise<StockItem[]> {
  const db = await getDb();
  if (category) {
    return db.getAllAsync<StockItem>('SELECT * FROM stock_items WHERE category = ? ORDER BY name ASC', [category]);
  }
  return db.getAllAsync<StockItem>('SELECT * FROM stock_items ORDER BY category ASC, name ASC');
}

export async function upsertStockItem(input: {
  category: ExpenseCategory;
  name: string;
  unit: string;
  qty_in: number;    // Lượng nhập thêm vào kho
  price: number;
  supplier: string;
  note: string;
  date: string;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO stock_items (category, name, unit, current_qty, total_bought, total_used, last_price, supplier, note, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
     ON CONFLICT(category, name) DO UPDATE SET
       current_qty = current_qty + excluded.current_qty,
       total_bought = total_bought + excluded.current_qty,
       last_price = CASE WHEN excluded.last_price > 0 THEN excluded.last_price ELSE stock_items.last_price END,
       supplier = CASE WHEN excluded.supplier != '' THEN excluded.supplier ELSE stock_items.supplier END,
       note = CASE WHEN excluded.note != '' THEN excluded.note ELSE stock_items.note END,
       updated_at = excluded.updated_at`,
    [input.category, input.name.trim(), input.unit.trim(), input.qty_in, input.qty_in, input.price, input.supplier.trim(), input.note.trim(), input.date]
  );
}

export async function updateStockItem(
  id: number,
  input: {
    name: string;
    unit: string;
    current_qty: number;
    last_price: number;
    supplier: string;
    note: string;
    updated_at: string;
  }
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE stock_items
     SET name = ?, unit = ?, current_qty = ?, last_price = ?, supplier = ?, note = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.name.trim(),
      input.unit.trim(),
      input.current_qty,
      input.last_price,
      input.supplier.trim(),
      input.note.trim(),
      input.updated_at,
      id,
    ]
  );
}

export async function deleteStockItem(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM stock_items WHERE id = ?', [id]);
}

// ============================================================
//  CÔNG NỢ
// ============================================================
export async function getDebts(): Promise<Debt[]> {
  const db = await getDb();
  return db.getAllAsync<Debt>('SELECT * FROM debts ORDER BY date DESC, id DESC');
}

export async function addDebt(input: Omit<Debt, 'id' | 'remaining'>): Promise<number> {
  const db = await getDb();
  const remaining = input.amount - input.paid;
  const res = await db.runAsync(
    `INSERT INTO debts (person_name, debt_type, amount, paid, remaining, description, date, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [input.person_name.trim(), input.debt_type, input.amount, input.paid, remaining, input.description.trim(), input.date, input.note.trim()]
  );
  return res.lastInsertRowId;
}

export async function payDebt(id: number, payAmount: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE debts SET paid = paid + ?, remaining = MAX(0, remaining - ?) WHERE id = ?',
    [payAmount, payAmount, id]
  );
}

export async function updateDebt(
  id: number,
  input: {
    person_name: string;
    debt_type: 'owe' | 'owed';
    amount: number;
    paid: number;
    description: string;
    note: string;
  }
): Promise<void> {
  const db = await getDb();
  const remaining = Math.max(0, input.amount - input.paid);
  await db.runAsync(
    `UPDATE debts
     SET person_name = ?, debt_type = ?, amount = ?, paid = ?, remaining = ?, description = ?, note = ?
     WHERE id = ?`,
    [
      input.person_name.trim(),
      input.debt_type,
      input.amount,
      input.paid,
      remaining,
      input.description.trim(),
      input.note.trim(),
      id,
    ]
  );
}

export async function deleteDebt(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM debts WHERE id = ?', [id]);
}
