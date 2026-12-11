-- Skema Basis Data SirkularNusantara (Selaras dengan System Design)

CREATE TABLE IF NOT EXISTS tps3r_units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  village_name TEXT NOT NULL,
  capacity_ton REAL NOT NULL DEFAULT 5.0,
  is_pilot INTEGER NOT NULL DEFAULT 0,
  wifi_sync_enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS households (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tps3r_id INTEGER NOT NULL,
  barcode_id TEXT UNIQUE NOT NULL,
  house_short_code TEXT NOT NULL,
  rt_rw TEXT NOT NULL,
  head_name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  points_balance REAL NOT NULL DEFAULT 0,
  FOREIGN KEY (tps3r_id) REFERENCES tps3r_units(id)
);

CREATE TABLE IF NOT EXISTS collectors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  area TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS waste_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_qr_code TEXT UNIQUE NOT NULL,
  tps3r_id INTEGER NOT NULL,
  fraction_type TEXT NOT NULL CHECK(fraction_type IN ('ORGANIK','PLASTIK','LOGAM','KERTAS','RESIDU')),
  gross_weight_kg REAL NOT NULL,
  net_weight_kg REAL NOT NULL,
  grade TEXT NOT NULL CHECK(grade IN ('A','B','C')),
  contamination_pct REAL NOT NULL DEFAULT 0,
  photo_proof_url TEXT,
  status TEXT NOT NULL DEFAULT 'CREATED' CHECK(status IN ('CREATED','WEIGHED','DISPATCHED','RECEIVED_LOCKED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  locked_at TEXT,
  FOREIGN KEY (tps3r_id) REFERENCES tps3r_units(id)
);

CREATE TABLE IF NOT EXISTS weighing_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  offline_uuid TEXT UNIQUE NOT NULL,
  household_id INTEGER NOT NULL,
  tps3r_id INTEGER NOT NULL,
  batch_id INTEGER,
  fraction_type TEXT NOT NULL CHECK(fraction_type IN ('ORGANIK','PLASTIK','LOGAM','KERTAS','RESIDU')),
  weight_kg REAL NOT NULL,
  grade TEXT NOT NULL CHECK(grade IN ('A','B','C')),
  is_sorted_binary INTEGER NOT NULL DEFAULT 1,
  points_earned REAL NOT NULL DEFAULT 0,
  photo_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  synced_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (household_id) REFERENCES households(id),
  FOREIGN KEY (tps3r_id) REFERENCES tps3r_units(id),
  FOREIGN KEY (batch_id) REFERENCES waste_batches(id)
);

CREATE TABLE IF NOT EXISTS collector_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  collector_id INTEGER NOT NULL,
  batch_id INTEGER UNIQUE NOT NULL,
  private_price_per_kg REAL NOT NULL,
  total_value_private REAL NOT NULL,
  notes TEXT,
  handover_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (collector_id) REFERENCES collectors(id),
  FOREIGN KEY (batch_id) REFERENCES waste_batches(id)
);

CREATE TABLE IF NOT EXISTS price_indices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fraction_type TEXT UNIQUE NOT NULL CHECK(fraction_type IN ('ORGANIK','PLASTIK','LOGAM','KERTAS','RESIDU')),
  min_price_rp REAL NOT NULL,
  max_price_rp REAL NOT NULL,
  median_price_rp REAL NOT NULL,
  effective_date TEXT NOT NULL DEFAULT (date('now'))
);

CREATE TABLE IF NOT EXISTS disposal_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tps3r_id INTEGER NOT NULL,
  tps3r_residue_kg REAL NOT NULL,
  tpa_weighbridge_kg REAL NOT NULL,
  variance_pct REAL NOT NULL,
  truck_plate TEXT NOT NULL,
  dispatched_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (tps3r_id) REFERENCES tps3r_units(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_role TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_name TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  record_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
