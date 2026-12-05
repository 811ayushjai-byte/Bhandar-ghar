import { BIHAR_CROPS, BIHAR_BELTS, STORAGE_METHODS } from './data/biharData.js';
import { evaluateSpoilageRisk } from './engine/spoilageModel.js';
import { evaluateHoldVsSell } from './engine/economicsModel.js';
import { analyzeGrainPixels, drawSyntheticGrainSample } from './engine/visionAnalyzer.js';
import { askAdvisor, generateSmsSummary } from './engine/aiAdvisor.js';

const LOCKER_STORAGE_KEY = 'bhandarghar_batches_v1';
const GEMINI_SESSION_KEY = 'bhandarghar_gemini_key';

const state = {
  forceOffline: false,
  visionResult: null,
  lastSpoilage: null,
  lastEconomics: null
};

const els = {};

function init() {
  cacheElements();
  populateSelectors();
  bindEvents();
  registerServiceWorker();
  restoreSessionKey();
  updateNetworkBadge();
  renderCalculation();
  renderLocker();
  runSampleVision('healthy', false);
}

function cacheElements() {
  const ids = [
    'networkBadge', 'toggleOfflineBtn', 'lockerCount',
    'cropId', 'beltId', 'quantity', 'unit', 'storageTypeId',
    'daysSinceHarvest', 'biteTest', 'currentPricePerQtl',
    'clumping', 'bagWarmth', 'mustyOdor', 'needsImmediateCash',
    'visionLinkBanner', 'linkedVisionScore', 'clearVisionBtn',
    'saveBatchBtn', 'copySmsBtn', 'actionFeedback',
    'riskBadge', 'riskScoreVal', 'safeDaysVal', 'moistureVal',
    'safeMoistureTarget', 'monthlyLossVal', 'pestRisksSub', 'actionChecklist',
    'qtyConvertedBadge', 'verdictTitle', 'verdictSummary', 'scenariosBody', 'enwrText',
    'grainPhotoInput', 'visionCanvas', 'visionGradeBadge',
    'visionScoreOut', 'visionMoldOut', 'visionStainOut', 'visionPittingOut',
    'visionFindingsList', 'applyVisionBtn', 'lockerList',
    'advisorModeBadge', 'advisorQuestion', 'askAdvisorBtn',
    'advisorSource', 'advisorReplyText', 'geminiKeyInput'
  ];
  for (const id of ids) {
    els[id] = document.getElementById(id);
  }
}

function populateSelectors() {
  for (const crop of Object.values(BIHAR_CROPS)) {
    const opt = document.createElement('option');
    opt.value = crop.id;
    opt.textContent = `${crop.name} — ${crop.regionHint}`;
    els.cropId.appendChild(opt);
  }

  for (const belt of Object.values(BIHAR_BELTS)) {
    const opt = document.createElement('option');
    opt.value = belt.id;
    opt.textContent = belt.name;
    els.beltId.appendChild(opt);
  }

  for (const method of Object.values(STORAGE_METHODS)) {
    const opt = document.createElement('option');
    opt.value = method.id;
    opt.textContent = method.name;
    els.storageTypeId.appendChild(opt);
  }

  els.cropId.value = 'maize';
  els.beltId.value = 'kosi_seemanchal';
  els.storageTypeId.value = 'jute_sack';
}

function bindEvents() {
  // Tabs
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Network listeners + simulator toggle
  window.addEventListener('online', updateNetworkBadge);
  window.addEventListener('offline', updateNetworkBadge);
  els.toggleOfflineBtn.addEventListener('click', () => {
    state.forceOffline = !state.forceOffline;
    els.toggleOfflineBtn.classList.toggle('active', state.forceOffline);
    els.toggleOfflineBtn.textContent = state.forceOffline ? 'Exit Offline Sim' : 'Simulate Offline';
    updateNetworkBadge();
  });

  // Update default harvest price when crop changes
  els.cropId.addEventListener('change', () => {
    const crop = BIHAR_CROPS[els.cropId.value];
    if (crop) {
      els.currentPricePerQtl.value = crop.harvestPricePerQtl;
    }
    renderCalculation();
  });

  const liveInputs = [
    'beltId', 'quantity', 'unit', 'storageTypeId', 'daysSinceHarvest',
    'biteTest', 'currentPricePerQtl', 'clumping', 'bagWarmth', 'mustyOdor', 'needsImmediateCash'
  ];
  for (const id of liveInputs) {
    els[id].addEventListener('input', renderCalculation);
    els[id].addEventListener('change', renderCalculation);
  }

  els.clearVisionBtn.addEventListener('click', () => {
    state.visionResult = null;
    els.visionLinkBanner.classList.add('hidden');
    renderCalculation();
  });

  els.saveBatchBtn.addEventListener('click', saveCurrentBatch);
  els.copySmsBtn.addEventListener('click', copySmsReport);

  // Vision scanner
  els.grainPhotoInput.addEventListener('change', handlePhotoUpload);
  document.querySelectorAll('.sample-btn').forEach((btn) => {
    btn.addEventListener('click', () => runSampleVision(btn.dataset.sample, true));
  });
  els.applyVisionBtn.addEventListener('click', () => {
    if (!state.visionResult) return;
    els.linkedVisionScore.textContent = String(state.visionResult.visualAnomalyScore);
    els.visionLinkBanner.classList.remove('hidden');
    renderCalculation();
    switchTab('calculator');
  });

  // Advisor
  document.querySelectorAll('.quick-ask').forEach((btn) => {
    btn.addEventListener('click', () => {
      els.advisorQuestion.value = btn.dataset.q;
      handleAskAdvisor();
    });
  });
  els.askAdvisorBtn.addEventListener('click', handleAskAdvisor);
  els.geminiKeyInput.addEventListener('input', () => {
    sessionStorage.setItem(GEMINI_SESSION_KEY, els.geminiKeyInput.value.trim());
    updateNetworkBadge();
  });
}

function switchTab(tabId) {
  document.querySelectorAll('.tab').forEach((btn) => {
    const isActive = btn.dataset.tab === tabId;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });
}

function updateNetworkBadge() {
  const isOffline = state.forceOffline || !navigator.onLine;
  els.networkBadge.textContent = isOffline
    ? state.forceOffline
      ? 'Offline Mode (Simulated)'
      : 'Offline (No Network)'
    : 'Online Ready';
  els.networkBadge.className = `pill ${isOffline ? 'pill-offline' : 'pill-online'}`;

  const hasKey = Boolean(els.geminiKeyInput?.value?.trim());
  if (els.advisorModeBadge) {
    els.advisorModeBadge.textContent = !isOffline && hasKey
      ? 'Gemini Free + Offline Engine'
      : 'Offline AI Active (Zero Key)';
  }
}

function getFormInput() {
  return {
    cropId: els.cropId.value,
    beltId: els.beltId.value,
    quantity: Number(els.quantity.value) || 0,
    unit: els.unit.value,
    storageTypeId: els.storageTypeId.value,
    daysSinceHarvest: Number(els.daysSinceHarvest.value) || 0,
    biteTest: els.biteTest.value,
    currentPricePerQtl: Number(els.currentPricePerQtl.value) || 0,
    clumping: els.clumping.checked,
    bagWarmth: els.bagWarmth.checked,
    mustyOdor: els.mustyOdor.checked,
    needsImmediateCash: els.needsImmediateCash.checked,
    visualAnomalyScore: state.visionResult && !els.visionLinkBanner.classList.contains('hidden')
      ? state.visionResult.visualAnomalyScore
      : 0
  };
}

function renderCalculation() {
  const input = getFormInput();
  const spoilage = evaluateSpoilageRisk(input);
  const economics = evaluateHoldVsSell(input, spoilage);

  state.lastSpoilage = spoilage;
  state.lastEconomics = economics;

  // Spoilage Card
  els.riskScoreVal.textContent = `${spoilage.riskScore}/100`;
  els.safeDaysVal.textContent = `${spoilage.safeDaysRemaining} Days`;
  els.moistureVal.textContent = `${spoilage.estimatedMoisturePct}%`;
  els.safeMoistureTarget.textContent = `Safe target ≤ ${spoilage.safeMoisturePct}%`;
  els.monthlyLossVal.textContent = `${spoilage.monthlyLossPct}% / mo`;
  els.pestRisksSub.textContent = `Mold: ${spoilage.fungalRisk} | Weevil: ${spoilage.weevilRisk}`;

  els.riskBadge.textContent = spoilage.riskTier;
  els.riskBadge.className = `tier-pill ${
    spoilage.riskTier === 'CRITICAL'
      ? 'tier-critical'
      : spoilage.riskTier === 'MODERATE'
        ? 'tier-moderate'
        : 'tier-low'
  }`;

  els.actionChecklist.innerHTML = '';
  for (const step of spoilage.checklist) {
    const li = document.createElement('li');
    li.textContent = step;
    els.actionChecklist.appendChild(li);
  }

  // Economics Card
  els.qtyConvertedBadge.textContent = `${economics.quantityQtl} Quintals`;
  els.verdictTitle.textContent = economics.verdictTitle;
  els.verdictSummary.textContent = economics.verdictSummary;

  els.scenariosBody.innerHTML = '';
  for (const row of economics.scenarios) {
    const tr = document.createElement('tr');
    const gainClass = row.netGainVsToday >= 0 ? 'gain-pos' : 'gain-neg';
    const gainSign = row.netGainVsToday >= 0 ? '+' : '';
    tr.innerHTML = `
      <td><strong>${row.days} Days</strong>${row.safeWithinHorizon ? '' : ' ⚠️'}</td>
      <td>₹${row.projectedPrice.toLocaleString('en-IN')}/qtl</td>
      <td>${row.lossPct}%</td>
      <td>₹${row.storageCost.toLocaleString('en-IN')}</td>
      <td class="${gainClass}">${gainSign}₹${row.netGainVsToday.toLocaleString('en-IN')}</td>
    `;
    els.scenariosBody.appendChild(tr);
  }

  els.enwrText.textContent =
    `Accredited warehouse / cold storage unlocks ~₹${economics.enwrPledgeValue.toLocaleString('en-IN')} via e-NWR pledge (~₹${economics.estimatedInterest60d} interest for 60 days). Hermetic upgrade estimate: ~₹${economics.hermeticUpgradeCost.toLocaleString('en-IN')}.`;
}

function handlePhotoUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const ctx = els.visionCanvas.getContext('2d');
      ctx.clearRect(0, 0, els.visionCanvas.width, els.visionCanvas.height);
      ctx.drawImage(img, 0, 0, els.visionCanvas.width, els.visionCanvas.height);
      inspectCanvasPixels(true);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function runSampleVision(preset, linkAutomatically) {
  drawSyntheticGrainSample(els.visionCanvas, preset);
  inspectCanvasPixels(linkAutomatically);
}

function inspectCanvasPixels(shouldEnableApply) {
  const ctx = els.visionCanvas.getContext('2d');
  const { width, height } = els.visionCanvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const result = analyzeGrainPixels(imageData.data, width, height);

  state.visionResult = result;
  els.visionScoreOut.textContent = `${result.visualAnomalyScore}/100`;
  els.visionMoldOut.textContent = `${result.moldPct}%`;
  els.visionStainOut.textContent = `${result.moistureStainPct}%`;
  els.visionPittingOut.textContent = `${result.pittingScore}/100`;

  els.visionGradeBadge.textContent = result.grade;
  els.visionGradeBadge.className = `tier-pill ${
    result.visualAnomalyScore >= 55
      ? 'tier-critical'
      : result.visualAnomalyScore >= 26
        ? 'tier-moderate'
        : 'tier-low'
  }`;

  els.visionFindingsList.innerHTML = '';
  for (const item of result.findings) {
    const li = document.createElement('li');
    li.textContent = item;
    els.visionFindingsList.appendChild(li);
  }

  els.applyVisionBtn.disabled = !shouldEnableApply;
  if (shouldEnableApply) {
    els.linkedVisionScore.textContent = String(result.visualAnomalyScore);
  }
}

function loadSavedBatches() {
  try {
    const raw = localStorage.getItem(LOCKER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCurrentBatch() {
  const input = getFormInput();
  const batches = loadSavedBatches();
  const entry = {
    id: Date.now(),
    savedAt: new Date().toLocaleString(),
    input,
    riskScore: state.lastSpoilage.riskScore,
    riskTier: state.lastSpoilage.riskTier,
    safeDaysRemaining: state.lastSpoilage.safeDaysRemaining,
    verdictTitle: state.lastEconomics.verdictTitle,
    cropName: state.lastSpoilage.cropName,
    quantityQtl: state.lastEconomics.quantityQtl
  };
  batches.unshift(entry);
  localStorage.setItem(LOCKER_STORAGE_KEY, JSON.stringify(batches.slice(0, 20)));
  renderLocker();
  showFeedback('Batch saved offline in your Device Locker.');
}

function renderLocker() {
  const batches = loadSavedBatches();
  els.lockerCount.textContent = String(batches.length);
  els.lockerList.innerHTML = '';

  if (batches.length === 0) {
    els.lockerList.innerHTML = '<p class="muted">No saved harvest lots yet. Save a batch from Tab 1 to track it offline.</p>';
    return;
  }

  for (const item of batches) {
    const card = document.createElement('div');
    card.className = 'locker-item';
    const tierClass =
      item.riskTier === 'CRITICAL'
        ? 'tier-critical'
        : item.riskTier === 'MODERATE'
          ? 'tier-moderate'
          : 'tier-low';

    card.innerHTML = `
      <div class="card-head">
        <h4>${item.cropName}</h4>
        <span class="tier-pill ${tierClass}">${item.riskTier}</span>
      </div>
      <p><strong>${item.quantityQtl} qtl</strong> • Risk ${item.riskScore}/100 • Safe ${item.safeDaysRemaining} days</p>
      <p><strong>Verdict:</strong> ${item.verdictTitle}</p>
      <p class="hint">Saved: ${item.savedAt}</p>
      <div class="btn-row" style="margin-top:8px;">
        <button type="button" class="btn-secondary load-batch-btn">Load</button>
        <button type="button" class="btn-ghost del-batch-btn" style="color:#991b1b;border-color:#fca5a5;">Delete</button>
      </div>
    `;

    card.querySelector('.load-batch-btn').addEventListener('click', () => {
      loadBatchIntoForm(item.input);
      switchTab('calculator');
    });
    card.querySelector('.del-batch-btn').addEventListener('click', () => {
      const updated = loadSavedBatches().filter((b) => b.id !== item.id);
      localStorage.setItem(LOCKER_STORAGE_KEY, JSON.stringify(updated));
      renderLocker();
    });

    els.lockerList.appendChild(card);
  }
}

function loadBatchIntoForm(input) {
  els.cropId.value = input.cropId;
  els.beltId.value = input.beltId;
  els.quantity.value = input.quantity;
  els.unit.value = input.unit;
  els.storageTypeId.value = input.storageTypeId;
  els.daysSinceHarvest.value = input.daysSinceHarvest;
  els.biteTest.value = input.biteTest;
  els.currentPricePerQtl.value = input.currentPricePerQtl;
  els.clumping.checked = Boolean(input.clumping);
  els.bagWarmth.checked = Boolean(input.bagWarmth);
  els.mustyOdor.checked = Boolean(input.mustyOdor);
  els.needsImmediateCash.checked = Boolean(input.needsImmediateCash);
  renderCalculation();
}

async function copySmsReport() {
  const sms = generateSmsSummary(getFormInput(), state.lastSpoilage, state.lastEconomics);
  try {
    await navigator.clipboard.writeText(sms);
    showFeedback(`Copied (${sms.length} chars): "${sms}"`);
  } catch {
    showFeedback(`SMS Summary (${sms.length} chars): ${sms}`);
  }
}

async function handleAskAdvisor() {
  const question = els.advisorQuestion.value.trim() || 'Give me a storage and hold-vs-sell summary.';
  els.askAdvisorBtn.disabled = true;
  els.askAdvisorBtn.textContent = 'Analyzing...';

  const result = await askAdvisor({
    question,
    context: {
      spoilage: state.lastSpoilage,
      economics: state.lastEconomics,
      vision: state.visionResult
    },
    apiKey: els.geminiKeyInput.value,
    forceOffline: state.forceOffline
  });

  els.advisorSource.textContent = result.source;
  els.advisorReplyText.textContent = result.text;
  els.askAdvisorBtn.disabled = false;
  els.askAdvisorBtn.textContent = 'Get Advice';
}

function showFeedback(msg) {
  els.actionFeedback.textContent = msg;
  setTimeout(() => {
    if (els.actionFeedback.textContent === msg) {
      els.actionFeedback.textContent = '';
    }
  }, 5000);
}

function restoreSessionKey() {
  const saved = sessionStorage.getItem(GEMINI_SESSION_KEY);
  if (saved) {
    els.geminiKeyInput.value = saved;
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
