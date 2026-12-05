/**
 * Zero-cost Offline AI Storage Advisor + Optional Free Google Gemini Flash Hook.
 * Never fails when offline or without an API key.
 */

export function generateSmsSummary(input, spoilage, economics) {
  const shortCrop = spoilage.cropName.split(' ')[0];
  const verdictShort =
    economics.verdictCode === 'SAFE_TO_HOLD'
      ? `HOLD ${economics.bestScenario.days}d (+Rs.${economics.bestScenario.netGainVsToday})`
      : economics.verdictCode === 'DRY_IMMEDIATELY'
        ? 'DRY TODAY before storing'
        : economics.verdictCode === 'PLEDGE_OR_PARTIAL_SELL'
          ? `PLEDGE eNWR ~Rs.${economics.enwrPledgeValue}`
          : 'SELL/COLD-STORE NOW';

  return `BhandarGhar: ${shortCrop} ${economics.quantityQtl}qtl | Risk ${spoilage.riskScore}/100 (${spoilage.riskTier}) | Safe ${spoilage.safeDaysRemaining}d | ${verdictShort}`.slice(0, 160);
}

export function buildOfflineAdvisorReply(question, context) {
  const { spoilage, economics, vision } = context;
  const q = (question || '').toLowerCase();

  if (q.includes('dry') || q.includes('rain') || q.includes('moisture') || q.includes('wet')) {
    return [
      `Offline Moisture Plan for ${spoilage.cropName}:`,
      `• Estimated grain moisture is ${spoilage.estimatedMoisturePct}% (safe target: ≤ ${spoilage.safeMoisturePct}%).`,
      `• ${spoilage.checklist[0]}`,
      `• Never seal warm sun-dried grain immediately—cool in shade for 90–120 mins first so sweat does not condense inside the bag.`
    ].join('\n');
  }

  if (q.includes('sell') || q.includes('price') || q.includes('loan') || q.includes('cash') || q.includes('money')) {
    return [
      `Offline Profit & Cash Strategy (${economics.quantityQtl} qtl):`,
      `• Selling today yields ₹${economics.sellTodayGross.toLocaleString('en-IN')}.`,
      `• Best hold scenario (${economics.bestScenario.days} days) projects ₹${economics.bestScenario.netRevenue.toLocaleString('en-IN')} (${economics.bestScenario.netGainVsToday >= 0 ? '+' : ''}₹${economics.bestScenario.netGainVsToday.toLocaleString('en-IN')}).`,
      `• Need urgent cash? Accredited warehouse storage unlocks ~₹${economics.enwrPledgeValue.toLocaleString('en-IN')} via e-NWR pledge (~₹${economics.estimatedInterest60d} interest for 60 days) instead of a full distress sale.`
    ].join('\n');
  }

  if (q.includes('insect') || q.includes('weevil') || q.includes('mold') || q.includes('pest')) {
    return [
      `Offline Pest & Mold Defense (${spoilage.primaryPest}):`,
      `• Current Fungal Risk: ${spoilage.fungalRisk} | Weevil Risk: ${spoilage.weevilRisk}.`,
      vision ? `• Last visual scan: ${vision.grade} (Mold ${vision.moldPct}%, Pitting ${vision.pittingScore}/100).` : '',
      `• Switch high-value seed/grain lots to airtight Hermetic SuperBags (approx ₹${economics.hermeticUpgradeCost.toLocaleString('en-IN')} for your batch) to suffocate insects without toxic tablets.`
    ].filter(Boolean).join('\n');
  }

  return [
    `BhandarGhar Offline Summary (${spoilage.cropName}):`,
    `• Risk Score: ${spoilage.riskScore}/100 (${spoilage.riskTier}) — Safe Window: ${spoilage.safeDaysRemaining} days.`,
    `• Verdict: ${economics.verdictTitle}.`,
    `• Top Priority: ${spoilage.checklist[0]}`,
    `Ask specifically about "drying", "mold/weevils", or "cash/e-NWR loan" for deeper offline steps.`
  ].join('\n');
}

/**
 * Calls free-tier Gemini API only when online AND a user-supplied free key is set.
 * Transparently falls back to the deterministic Offline AI Advisor otherwise.
 */
export async function askAdvisor({ question, context, apiKey, forceOffline }) {
  if (forceOffline || !navigator.onLine || !apiKey || !apiKey.trim()) {
    return {
      source: 'Offline On-Device AI',
      text: buildOfflineAdvisorReply(question, context)
    };
  }

  const prompt = [
    'You are BhandarGhar, a concise agricultural post-harvest advisor for smallholder farmers in Bihar, India.',
    'Respond in clear, simple English under 110 words using bullet points.',
    `Batch Context: Crop=${context.spoilage.cropName}, Belt=${context.spoilage.beltName}, Storage=${context.spoilage.storageName}, Quantity=${context.economics.quantityQtl} quintals, RiskScore=${context.spoilage.riskScore}/100 (${context.spoilage.riskTier}), SafeDays=${context.spoilage.safeDaysRemaining}, Verdict=${context.economics.verdictTitle}.`,
    context.vision ? `Visual Scan: ${context.vision.grade}, Mold=${context.vision.moldPct}%, Pitting=${context.vision.pittingScore}/100.` : '',
    `Farmer Question: ${question}`
  ].filter(Boolean).join('\n');

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 220 }
      })
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!reply) {
      throw new Error('Empty AI response');
    }

    return {
      source: 'Gemini Free Tier + Local Engine',
      text: reply
    };
  } catch {
    return {
      source: 'Offline On-Device AI (Fallback)',
      text: buildOfflineAdvisorReply(question, context)
    };
  }
}
