import Dexie from 'dexie';

export const offlineDb = new Dexie('SirkularNusantaraOfflineDB');

offlineDb.version(1).stores({
  tps3rUnits: 'id, code, village_name, is_pilot',
  households: 'id, tps3r_id, barcode_id, house_short_code',
  priceIndices: 'id, fraction_type',
  pendingWeighings: '++localId, offline_uuid, household_id, tps3r_id, synced'
});

const FALLBACK_TPS3R = [
  { id: 1, code: 'TPS-01', name: 'TPS3R Sukamaju', village_name: 'Desa Sukamaju', capacity_ton: 6.5, is_pilot: 1, wifi_sync_enabled: 1 },
  { id: 2, code: 'TPS-02', name: 'TPS3R Mekarsari', village_name: 'Desa Mekarsari', capacity_ton: 5.5, is_pilot: 1, wifi_sync_enabled: 1 },
  { id: 3, code: 'TPS-03', name: 'TPS3R Sumberrejo', village_name: 'Desa Sumberrejo', capacity_ton: 6.0, is_pilot: 1, wifi_sync_enabled: 1 },
  { id: 4, code: 'TPS-04', name: 'TPS3R Banyubiru', village_name: 'Desa Banyubiru', capacity_ton: 5.0, is_pilot: 0, wifi_sync_enabled: 1 }
];

const FALLBACK_HOUSEHOLDS = [
  { id: 1, tps3r_id: 1, barcode_id: 'KK-001', house_short_code: '101', rt_rw: 'RT 01 / RW 02', head_name: 'Bapak Slamet Riyadi', is_active: 1, points_balance: 48500 },
  { id: 2, tps3r_id: 1, barcode_id: 'KK-002', house_short_code: '102', rt_rw: 'RT 01 / RW 02', head_name: 'Ibu Siti Aminah', is_active: 1, points_balance: 62400 },
  { id: 3, tps3r_id: 1, barcode_id: 'KK-003', house_short_code: '103', rt_rw: 'RT 02 / RW 02', head_name: 'Bapak Hendro Susilo', is_active: 1, points_balance: 21000 },
  { id: 4, tps3r_id: 1, barcode_id: 'KK-004', house_short_code: '104', rt_rw: 'RT 02 / RW 02', head_name: 'Ibu Rina Kartika', is_active: 1, points_balance: 35800 },
  { id: 5, tps3r_id: 2, barcode_id: 'KK-005', house_short_code: '201', rt_rw: 'RT 03 / RW 01', head_name: 'Bapak Agus Santoso', is_active: 1, points_balance: 54000 },
  { id: 8, tps3r_id: 3, barcode_id: 'KK-008', house_short_code: '301', rt_rw: 'RT 01 / RW 05', head_name: 'Ibu Sri Rahayu', is_active: 1, points_balance: 73500 }
];

export async function seedLocalFallbackIfEmpty() {
  const count = await offlineDb.tps3rUnits.count();
  if (count === 0) {
    await offlineDb.tps3rUnits.bulkPut(FALLBACK_TPS3R);
    await offlineDb.households.bulkPut(FALLBACK_HOUSEHOLDS);
  }
}

export async function cacheBootstrapData(data) {
  await offlineDb.transaction(
    'rw',
    offlineDb.tps3rUnits,
    offlineDb.households,
    offlineDb.priceIndices,
    async () => {
      await offlineDb.tps3rUnits.clear();
      await offlineDb.tps3rUnits.bulkPut(data.tps3rUnits || []);

      await offlineDb.households.clear();
      await offlineDb.households.bulkPut(data.households || []);

      await offlineDb.priceIndices.clear();
      await offlineDb.priceIndices.bulkPut(data.priceIndices || []);
    }
  );
}
