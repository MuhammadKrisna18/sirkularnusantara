import Dexie from 'dexie';

export const offlineDb = new Dexie('SirkularNusantaraOfflineDB');

offlineDb.version(1).stores({
  tps3rUnits: 'id, code, village_name, is_pilot',
  households: 'id, tps3r_id, barcode_id, house_short_code',
  priceIndices: 'id, fraction_type',
  pendingWeighings: '++localId, offline_uuid, household_id, tps3r_id, synced'
});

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
