import { BIHAR_CROPS, STORAGE_METHODS, toQuintals } from '../data/biharData.js';

/**
 * Evaluates Hold-vs-Sell profitability, distress-sale loss prevention,
 * and e-NWR / KCC pledge liquidity for Bihar farmers.
 */
export function evaluateHoldVsSell(input, spoilageResult) {
  const crop = BIHAR_CROPS[input.cropId] || BIHAR_CROPS.maize;
  const storage = STORAGE_METHODS[input.storageTypeId] || STORAGE_METHODS.jute_sack;

  const quantityQtl = toQuintals(input.quantity, input.unit || 'quintal');
  const currentPrice = Number(input.currentPricePerQtl) > 0
    ? Number(input.currentPricePerQtl)
    : crop.harvestPricePerQtl;

  const sellTodayGross = Math.round(quantityQtl * currentPrice);
  const urgentCashNeed = Boolean(input.needsImmediateCash);

  const horizons = [
    { days: 30, priceBump: crop.recoveryPerQtl30d },
    { days: 60, priceBump: crop.recoveryPerQtl60d },
    { days: 90, priceBump: crop.recoveryPerQtl90d }
  ];

  const scenarios = horizons.map(({ days, priceBump }) => {
    const months = days / 30;
    const projectedPrice = Number(input.expectedFuturePricePerQtl) > currentPrice && days === 60
      ? Number(input.expectedFuturePricePerQtl)
      : currentPrice + priceBump;

    // Spoilage worsens sharply if holding beyond safeDaysRemaining
    const overrunDays = Math.max(0, days - spoilageResult.safeDaysRemaining);
    const baseLossFraction = (spoilageResult.monthlyLossPct / 100) * months;
    const overrunPenalty = overrunDays > 0 ? Math.min(0.35, (overrunDays / 45) * 0.14) : 0;
    const totalLossFraction = Math.min(0.55, baseLossFraction + overrunPenalty);

    const survivingQtl = Number((quantityQtl * (1 - totalLossFraction)).toFixed(2));
    const storageCost = Math.round(quantityQtl * storage.monthlyCostPerQtl * months);
    const dryingUpgradeCost = spoilageResult.moistureExcess > 0.8 ? Math.round(quantityQtl * 18) : 0;

    const netRevenue = Math.round(survivingQtl * projectedPrice - storageCost - dryingUpgradeCost);
    const netGainVsToday = netRevenue - sellTodayGross;

    return {
      days,
      projectedPrice,
      survivingQtl,
      lossPct: Number((totalLossFraction * 100).toFixed(1)),
      storageCost: storageCost + dryingUpgradeCost,
      netRevenue,
      netGainVsToday,
      safeWithinHorizon: days <= spoilageResult.safeDaysRemaining
    };
  });

  const bestScenario = scenarios.reduce((best, cur) =>
    cur.netGainVsToday > best.netGainVsToday ? cur : best,
    scenarios[0]
  );

  // e-NWR / KCC pledge liquidity (~70% of today's crop value if stored in cold storage/warehouse)
  const enwrPledgeValue = Math.round(sellTodayGross * 0.7);
  const estimatedInterest60d = Math.round(enwrPledgeValue * (0.07 * (60 / 365)));

  // Hermetic upgrade comparison when farmer is using open floor or jute sacks
  const hermeticUpgradeCost = Math.round(quantityQtl * 55); // ~₹55/qtl bag cost

  let verdictCode = 'SAFE_TO_HOLD';
  let verdictTitle = 'Hold & Dry for Better Price';
  let verdictSummary = '';

  if (crop.perishable && storage.id !== 'cold_storage') {
    verdictCode = 'SELL_OR_COLD_STORE';
    verdictTitle = 'Move to Cold Storage or Sell Now';
    verdictSummary = `${crop.name} loses weight rapidly outside cold storage. Unless booked into cold storage within ${Math.max(2, spoilageResult.safeDaysRemaining)} days, sell now to avoid rot.`;
  } else if (spoilageResult.riskTier === 'CRITICAL') {
    verdictCode = 'DRY_IMMEDIATELY';
    verdictTitle = 'Dry Immediately Before Holding';
    verdictSummary = `Spoilage risk is critical (${spoilageResult.riskScore}/100). Do not lock damp grain away—sun-dry today or sell high-moisture sacks first.`;
  } else if (urgentCashNeed) {
    verdictCode = 'PLEDGE_OR_PARTIAL_SELL';
    verdictTitle = 'Avoid Full Distress Sale via Pledge / Split Sell';
    verdictSummary = `Instead of selling all ${quantityQtl} qtl today for ₹${sellTodayGross.toLocaleString('en-IN')}, storing in an accredited warehouse unlocks ~₹${enwrPledgeValue.toLocaleString('en-IN')} via e-NWR pledge (interest ~₹${estimatedInterest60d}/60d), or sell only enough sacks to cover urgent cash.`;
  } else if (bestScenario.netGainVsToday > 0) {
    verdictCode = 'SAFE_TO_HOLD';
    verdictTitle = `Hold ${bestScenario.days} Days (+₹${bestScenario.netGainVsToday.toLocaleString('en-IN')})`;
    verdictSummary = `Holding ${quantityQtl} qtl for ${bestScenario.days} days projects ₹${bestScenario.netRevenue.toLocaleString('en-IN')} net after ${bestScenario.lossPct}% shrinkage and ₹${bestScenario.storageCost.toLocaleString('en-IN')} storage cost.`;
  } else {
    verdictCode = 'SELL_TODAY';
    verdictTitle = 'Sell Today (Storage Cost Exceeds Gain)';
    verdictSummary = `At current spoilage and storage rates, holding reduces net return. Selling today protects ₹${sellTodayGross.toLocaleString('en-IN')}.`;
  }

  return {
    quantityQtl,
    currentPrice,
    sellTodayGross,
    scenarios,
    bestScenario,
    enwrPledgeValue,
    estimatedInterest60d,
    enwrEligible: storage.enwrEligible,
    hermeticUpgradeCost,
    verdictCode,
    verdictTitle,
    verdictSummary
  };
}
