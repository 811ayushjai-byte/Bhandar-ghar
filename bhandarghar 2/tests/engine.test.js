import test from 'node:test';
import assert from 'node:assert/strict';

import { toQuintals } from '../src/data/biharData.js';
import { evaluateSpoilageRisk } from '../src/engine/spoilageModel.js';
import { evaluateHoldVsSell } from '../src/engine/economicsModel.js';
import { analyzeGrainPixels } from '../src/engine/visionAnalyzer.js';
import { generateSmsSummary, buildOfflineAdvisorReply } from '../src/engine/aiAdvisor.js';

test('toQuintals converts Bihar Mann (40 kg) accurately', () => {
  assert.equal(toQuintals(10, 'mann'), 4);
  assert.equal(toQuintals(25, 'quintal'), 25);
});

test('evaluateSpoilageRisk flags critical risk for damp musty maize in Kosi belt', () => {
  const result = evaluateSpoilageRisk({
    cropId: 'maize',
    beltId: 'kosi_seemanchal',
    storageTypeId: 'open_floor',
    daysSinceHarvest: 15,
    biteTest: 'dents_easily',
    clumping: true,
    bagWarmth: true,
    mustyOdor: true,
    visualAnomalyScore: 60
  });

  assert.equal(result.riskTier, 'CRITICAL');
  assert.ok(result.riskScore >= 68);
  assert.equal(result.fungalRisk, 'High');
  assert.ok(result.checklist.length >= 2);
});

test('evaluateSpoilageRisk rewards dry wheat in hermetic bags in South Bihar', () => {
  const result = evaluateSpoilageRisk({
    cropId: 'wheat',
    beltId: 'south_plains',
    storageTypeId: 'hermetic_bag',
    daysSinceHarvest: 10,
    biteTest: 'hard_snap',
    clumping: false,
    bagWarmth: false,
    mustyOdor: false
  });

  assert.equal(result.riskTier, 'LOW');
  assert.ok(result.safeDaysRemaining > 100);
});

test('evaluateHoldVsSell handles urgent cash distress sale via e-NWR pledge', () => {
  const input = {
    cropId: 'paddy',
    beltId: 'central_tal',
    storageTypeId: 'cold_storage',
    quantity: 50,
    unit: 'quintal',
    daysSinceHarvest: 3,
    biteTest: 'hard_snap',
    currentPricePerQtl: 1880,
    needsImmediateCash: true
  };
  const spoilage = evaluateSpoilageRisk(input);
  const economics = evaluateHoldVsSell(input, spoilage);

  assert.equal(economics.verdictCode, 'PLEDGE_OR_PARTIAL_SELL');
  assert.equal(economics.enwrPledgeValue, Math.round(50 * 1880 * 0.7));
  assert.equal(economics.scenarios.length, 3);
});

test('analyzeGrainPixels distinguishes healthy golden grain from mold-covered grain', () => {
  const width = 40;
  const height = 40;

  const healthyBuf = new Uint8ClampedArray(width * height * 4);
  const moldyBuf = new Uint8ClampedArray(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    const o = i * 4;
    // Golden yellow grain
    healthyBuf[o] = 232;
    healthyBuf[o + 1] = 186;
    healthyBuf[o + 2] = 72;
    healthyBuf[o + 3] = 255;

    // Dark olive moldy grain
    moldyBuf[o] = 44;
    moldyBuf[o + 1] = 74;
    moldyBuf[o + 2] = 36;
    moldyBuf[o + 3] = 255;
  }

  const healthyRes = analyzeGrainPixels(healthyBuf, width, height);
  const moldyRes = analyzeGrainPixels(moldyBuf, width, height);

  assert.ok(healthyRes.visualAnomalyScore < 20);
  assert.equal(healthyRes.grade, 'Grade A: Clean & Dry');
  assert.ok(moldyRes.visualAnomalyScore >= 55);
  assert.equal(moldyRes.grade, 'Grade C: Visible Mold / Pest Risk');
});

test('SMS summary stays within 160 chars and offline advisor answers moisture questions', () => {
  const input = {
    cropId: 'maize',
    beltId: 'kosi_seemanchal',
    storageTypeId: 'jute_sack',
    quantity: 30,
    unit: 'mann',
    daysSinceHarvest: 4,
    biteTest: 'slightly_soft',
    currentPricePerQtl: 1720
  };
  const spoilage = evaluateSpoilageRisk(input);
  const economics = evaluateHoldVsSell(input, spoilage);

  const sms = generateSmsSummary(input, spoilage, economics);
  assert.ok(sms.length <= 160);

  const reply = buildOfflineAdvisorReply('How do I dry during rain?', { spoilage, economics, vision: null });
  assert.match(reply, /Offline Moisture Plan/i);
});
