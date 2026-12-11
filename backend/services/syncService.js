// Application Service Layer (KPL: Dependency Injection)
// Menerima repository dan domain rules lewat parameter agar terisolasi dan mudah diuji.

export function createSyncService({ repo, rules }) {
  return {
    syncOfflineWeighings(items = [], actor = { role: 'OPERATOR', id: 'TPS3R-OP' }) {
      const priceMap = repo.getPriceMap();
      const results = [];

      for (const item of items) {
        const validation = rules.validateWeighingInput(item);
        if (!validation.valid) {
          results.push({ offline_uuid: item?.offline_uuid ?? null, status: validation.reason });
          continue;
        }

        const existing = repo.findWeighingByOfflineUuid(item.offline_uuid);
        if (existing) {
          results.push({ offline_uuid: item.offline_uuid, status: 'ALREADY_SYNCED' });
          continue;
        }

        const refPrice = priceMap[item.fraction_type] ?? 0;
        const points = rules.calculateQualityAdjustedPoints(item.weight_kg, item.grade, refPrice);

        repo.insertWeighingAndAddPoints(item, points);
        repo.logAudit({
          actorRole: actor.role,
          actorId: actor.id,
          action: 'SYNC_WEIGHING',
          entityName: 'weighing_transactions',
          entityId: item.offline_uuid,
          payload: {
            household_id: item.household_id,
            fraction_type: item.fraction_type,
            weight_kg: item.weight_kg,
            grade: item.grade,
            points_earned: points
          }
        });

        results.push({ offline_uuid: item.offline_uuid, status: 'SYNCED', points_earned: points });
      }

      return {
        syncedCount: results.filter((r) => r.status === 'SYNCED').length,
        results
      };
    }
  };
}
