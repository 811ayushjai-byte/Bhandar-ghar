import { BIHAR_CROPS, BIHAR_BELTS, STORAGE_METHODS } from '../data/biharData.js';

const BITE_TEST_MOISTURE_DELTA = {
  hard_snap: -1.2,
  slightly_soft: 1.8,
  dents_easily: 4.0
};

/**
 * Predicts post-harvest spoilage risk, safe storage horizon, and salvage actions.
 * Runs 100% deterministically in-browser with zero network dependency.
 */
export function evaluateSpoilageRisk(input) {
  const crop = BIHAR_CROPS[input.cropId] || BIHAR_CROPS.maize;
  const belt = BIHAR_BELTS[input.beltId] || BIHAR_BELTS.kosi_seemanchal;
  const storage = STORAGE_METHODS[input.storageTypeId] || STORAGE_METHODS.jute_sack;

  const daysStored = Math.max(0, Number(input.daysSinceHarvest) || 0);
  const biteDelta = BITE_TEST_MOISTURE_DELTA[input.biteTest] ?? 0;

  // Estimate current moisture using crop baseline + belt humidity + storage barrier + physical cues
  let estimatedMoisturePct = crop.perishable
    ? crop.harvestMoistureBase
    : crop.safeMoisturePct +
      Math.max(0, (belt.avgHumidityPct - 62) * 0.08 * (1 - storage.moistureBarrier)) +
      biteDelta +
      (input.clumping ? 1.4 : 0) +
      (input.bagWarmth ? 1.1 : 0);

  estimatedMoisturePct = Number(Math.max(7.5, Math.min(85, estimatedMoisturePct)).toFixed(1));

  const moistureExcess = crop.perishable
    ? 0
    : Math.max(0, estimatedMoisturePct - crop.safeMoisturePct);

  // Visual anomaly score from on-device canvas scanner (0..100, optional)
  const visualRisk = Number.isFinite(Number(input.visualAnomalyScore))
    ? Math.max(0, Math.min(100, Number(input.visualAnomalyScore)))
    : 0;

  // Compute composite risk logit -> 0..100 score
  let riskPoints = 12;
  riskPoints += moistureExcess * 11.5;
  riskPoints += (1 - storage.protectionFactor / 2.6) * 26;
  riskPoints += (belt.avgHumidityPct - 55) * 0.65;
  riskPoints += input.clumping ? 16 : 0;
  riskPoints += input.bagWarmth ? 18 : 0;
  riskPoints += input.mustyOdor ? 24 : 0;
  riskPoints += visualRisk * 0.35;

  if (crop.perishable && storage.id !== 'cold_storage') {
    riskPoints += 32 + daysStored * 1.4;
  } else {
    riskPoints += Math.min(25, daysStored * 0.18 * (1.2 - storage.moistureBarrier));
  }

  const riskScore = Math.round(Math.max(5, Math.min(99, riskPoints)));

  // Safe storage days remaining
  let rawSafeHorizon = crop.baseSafeDays * storage.protectionFactor * belt.humidityPenaltyFactor;
  if (crop.perishable && storage.id === 'cold_storage') {
    rawSafeHorizon = 180;
  } else if (crop.perishable) {
    rawSafeHorizon = crop.baseSafeDays * (storage.id === 'open_floor' ? 0.65 : 1.0);
  } else {
    const moistureSlowdown = Math.max(0.22, 1 - moistureExcess * 0.16);
    rawSafeHorizon *= moistureSlowdown;
  }

  if (input.mustyOdor || input.bagWarmth) rawSafeHorizon *= 0.45;
  if (input.clumping) rawSafeHorizon *= 0.65;
  if (visualRisk >= 45) rawSafeHorizon *= 0.55;

  const safeDaysRemaining = Math.max(0, Math.round(rawSafeHorizon - daysStored));

  // Monthly spoilage loss % (shrinkage + insect + mold downgrade)
  const monthlyLossPct = Number(
    Math.min(
      45,
      Math.max(
        0.5,
        (riskScore / 100) * (crop.perishable && storage.id !== 'cold_storage' ? 32 : 13.5)
      )
    ).toFixed(1)
  );

  let riskTier = 'LOW';
  if (riskScore >= 68 || safeDaysRemaining <= 7) {
    riskTier = 'CRITICAL';
  } else if (riskScore >= 40 || safeDaysRemaining <= 25) {
    riskTier = 'MODERATE';
  }

  const fungalRisk =
    crop.aflatoxinSensitive && (moistureExcess > 1.2 || input.mustyOdor || visualRisk >= 35)
      ? 'High'
      : moistureExcess > 0.5 || input.clumping
        ? 'Moderate'
        : 'Low';

  const weevilRisk =
    storage.weevilBarrier < 0.6 && daysStored > 20 && !crop.perishable
      ? 'High'
      : storage.weevilBarrier < 0.85 && !crop.perishable
        ? 'Moderate'
        : 'Low';

  const checklist = buildActionChecklist({
    crop,
    belt,
    storage,
    riskTier,
    moistureExcess,
    input,
    safeDaysRemaining
  });

  return {
    cropName: crop.name,
    beltName: belt.name,
    storageName: storage.name,
    riskScore,
    riskTier,
    estimatedMoisturePct,
    safeMoisturePct: crop.safeMoisturePct,
    moistureExcess: Number(moistureExcess.toFixed(1)),
    safeDaysRemaining,
    monthlyLossPct,
    fungalRisk,
    weevilRisk,
    primaryPest: crop.primaryPest,
    checklist
  };
}

function buildActionChecklist({ crop, belt, storage, riskTier, moistureExcess, input, safeDaysRemaining }) {
  const steps = [];

  if (crop.perishable && storage.id !== 'cold_storage') {
    steps.push(`Move ${crop.name} to Cold Storage within ${Math.max(2, safeDaysRemaining)} days or sell immediately before soft-rot accelerates.`);
  } else if (moistureExcess > 0.8 || input.biteTest === 'dents_easily' || input.clumping) {
    steps.push(crop.dryingTip);
  }

  if (input.bagWarmth || input.mustyOdor) {
    steps.push('Separate warm or musty sacks immediately from healthy stock to stop mold and aflatoxin spread.');
  }

  if (storage.id === 'open_floor' || storage.id === 'jute_sack') {
    steps.push(storage.upgradeNote);
  }

  if (belt.floodSeepageRisk === 'High' && storage.id !== 'cold_storage') {
    steps.push('Because your belt has high humidity/seepage risk, keep sacks at least 15 cm off the ground on wooden/bamboo dunnage and 30 cm away from walls.');
  }

  if (riskTier === 'LOW' && steps.length === 0) {
    steps.push('Moisture and storage protection look healthy. Inspect one sample bag every 10 days for heat or insect dust.');
  }

  if (steps.length < 3) {
    steps.push(`Watch specifically for ${crop.primaryPest}; use airtight sealing or dry neem leaves instead of unsafe chemical spraying.`);
  }

  return steps.slice(0, 4);
}
