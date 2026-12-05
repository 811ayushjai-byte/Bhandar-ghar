/**
 * Bihar-specific post-harvest crop, agro-climatic belt, and storage benchmarks.
 * All figures are designed for offline-first deterministic modeling on basic phones.
 */

export const BIHAR_CROPS = {
  maize: {
    id: 'maize',
    name: 'Maize (Makka)',
    regionHint: 'Seemanchal & Kosi Belt',
    safeMoisturePct: 13.5,
    harvestMoistureBase: 17.5,
    baseSafeDays: 75,
    perishable: false,
    harvestPricePerQtl: 1720,
    recoveryPerQtl30d: 180,
    recoveryPerQtl60d: 360,
    recoveryPerQtl90d: 520,
    aflatoxinSensitive: true,
    primaryPest: 'Maize Weevil & Aspergillus Mold',
    dryingTip: 'Sun-dry on raised black tarpaulin in 3 cm thin layers; rake every 2 hours until kernels crack sharply under teeth.'
  },
  paddy: {
    id: 'paddy',
    name: 'Paddy (Dhan)',
    regionHint: 'Rohtas, Bhojpur & North Bihar',
    safeMoisturePct: 14.0,
    harvestMoistureBase: 18.0,
    baseSafeDays: 110,
    perishable: false,
    harvestPricePerQtl: 1880,
    recoveryPerQtl30d: 140,
    recoveryPerQtl60d: 290,
    recoveryPerQtl90d: 420,
    aflatoxinSensitive: true,
    primaryPest: 'Rice Weevil & Grain Moth',
    dryingTip: 'Dry below 14% moisture before bagging; never stack warm freshly threshed paddy directly against damp brick walls.'
  },
  wheat: {
    id: 'wheat',
    name: 'Wheat (Gehun)',
    regionHint: 'Ganga Plains & South Bihar',
    safeMoisturePct: 12.0,
    harvestMoistureBase: 14.2,
    baseSafeDays: 150,
    perishable: false,
    harvestPricePerQtl: 2125,
    recoveryPerQtl30d: 110,
    recoveryPerQtl60d: 240,
    recoveryPerQtl90d: 360,
    aflatoxinSensitive: false,
    primaryPest: 'Khapra Beetle & Lesser Grain Borer',
    dryingTip: 'Cool sun-dried wheat in shade for 2 hours before sealing in airtight bags or mud kothi to avoid condensation.'
  },
  potato: {
    id: 'potato',
    name: 'Potato (Aloo)',
    regionHint: 'Nalanda, Patna & Saran',
    safeMoisturePct: 78.0,
    harvestMoistureBase: 80.0,
    baseSafeDays: 22,
    perishable: true,
    harvestPricePerQtl: 950,
    recoveryPerQtl30d: 240,
    recoveryPerQtl60d: 480,
    recoveryPerQtl90d: 680,
    aflatoxinSensitive: false,
    primaryPest: 'Soft Rot & Tuber Moth',
    dryingTip: 'Cure harvested tubers in cool shade for 10 days to toughen skin; sort out bruised tubers before cold storage.'
  },
  makhana: {
    id: 'makhana',
    name: 'Makhana (Fox Nut)',
    regionHint: 'Darbhanga, Madhubani & Katihar',
    safeMoisturePct: 10.5,
    harvestMoistureBase: 13.5,
    baseSafeDays: 120,
    perishable: false,
    harvestPricePerQtl: 42000,
    recoveryPerQtl30d: 3000,
    recoveryPerQtl60d: 6500,
    recoveryPerQtl90d: 9500,
    aflatoxinSensitive: true,
    primaryPest: 'Humidity Softening & Surface Mold',
    dryingTip: 'Double-line jute sacks with food-grade polythene/hermetic liners; moisture above 11% destroys crispness and price.'
  },
  masoor: {
    id: 'masoor',
    name: 'Masoor (Red Lentil)',
    regionHint: 'Mokama Tal & Central Bihar',
    safeMoisturePct: 11.5,
    harvestMoistureBase: 13.5,
    baseSafeDays: 125,
    perishable: false,
    harvestPricePerQtl: 5800,
    recoveryPerQtl30d: 320,
    recoveryPerQtl60d: 650,
    recoveryPerQtl90d: 950,
    aflatoxinSensitive: false,
    primaryPest: 'Pulse Beetle (Bruchid)',
    dryingTip: 'Coat small seed lots lightly with 1% mustard oil or seal in hermetic SuperBags to suffocate pulse beetles.'
  }
};

export const BIHAR_BELTS = {
  kosi_seemanchal: {
    id: 'kosi_seemanchal',
    name: 'Kosi & Seemanchal (Purnia, Katihar, Araria, Saharsa)',
    avgHumidityPct: 78,
    tempC: 30,
    humidityPenaltyFactor: 0.72,
    floodSeepageRisk: 'High'
  },
  mithila_north: {
    id: 'mithila_north',
    name: 'Mithila & North Bihar (Darbhanga, Madhubani, Muzaffarpur)',
    avgHumidityPct: 74,
    tempC: 29,
    humidityPenaltyFactor: 0.80,
    floodSeepageRisk: 'High'
  },
  central_tal: {
    id: 'central_tal',
    name: 'Central Ganga & Tal (Patna, Nalanda, Begusarai, Bhagalpur)',
    avgHumidityPct: 68,
    tempC: 29,
    humidityPenaltyFactor: 0.90,
    floodSeepageRisk: 'Moderate'
  },
  south_plains: {
    id: 'south_plains',
    name: 'South Bihar Plains (Rohtas, Gaya, Aurangabad, Bhojpur)',
    avgHumidityPct: 58,
    tempC: 31,
    humidityPenaltyFactor: 1.05,
    floodSeepageRisk: 'Low'
  }
};

export const STORAGE_METHODS = {
  open_floor: {
    id: 'open_floor',
    name: 'Open Floor / Tarpaulin Heap',
    protectionFactor: 0.55,
    weevilBarrier: 0.2,
    moistureBarrier: 0.25,
    monthlyCostPerQtl: 8,
    enwrEligible: false,
    upgradeNote: 'Move grain off the floor onto bamboo pallets and bag it immediately.'
  },
  jute_sack: {
    id: 'jute_sack',
    name: 'Jute / Gunny Sacks',
    protectionFactor: 0.85,
    weevilBarrier: 0.45,
    moistureBarrier: 0.4,
    monthlyCostPerQtl: 22,
    enwrEligible: false,
    upgradeNote: 'Add inner polythene/hermetic liners or stack on wooden dunnage 15 cm above floor.'
  },
  mud_kothi: {
    id: 'mud_kothi',
    name: 'Traditional Mud Kothi / Bukhara',
    protectionFactor: 1.05,
    weevilBarrier: 0.65,
    moistureBarrier: 0.65,
    monthlyCostPerQtl: 15,
    enwrEligible: false,
    upgradeNote: 'Seal top opening tightly with mud-straw paste and place dry neem leaves at base.'
  },
  hermetic_bag: {
    id: 'hermetic_bag',
    name: 'Hermetic Bag (PUSA / SuperBag)',
    protectionFactor: 1.65,
    weevilBarrier: 0.95,
    moistureBarrier: 0.92,
    monthlyCostPerQtl: 20,
    enwrEligible: false,
    upgradeNote: 'Check outer bag for rodent bites weekly; airtight seal starves insects naturally.'
  },
  cold_storage: {
    id: 'cold_storage',
    name: 'Cold Storage / Accredited Warehouse',
    protectionFactor: 2.6,
    weevilBarrier: 0.98,
    moistureBarrier: 0.96,
    monthlyCostPerQtl: 115,
    enwrEligible: true,
    upgradeNote: 'Request an e-NWR (Warehouse Receipt) to unlock ~70% low-interest pledge credit.'
  }
};

export const KG_PER_MANN = 40;
export const KG_PER_QUINTAL = 100;

export function toQuintals(amount, unit) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  if (unit === 'mann') {
    return Number(((numeric * KG_PER_MANN) / KG_PER_QUINTAL).toFixed(2));
  }
  return Number(numeric.toFixed(2));
}
