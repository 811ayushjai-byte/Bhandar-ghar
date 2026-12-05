/**
 * On-Device Computer Vision Grain & Storage Bag Analyzer.
 * Runs 100% locally in-browser via HTML5 Canvas pixel + HSV + texture analysis.
 * Zero API keys, zero network usage, works completely offline on basic smartphones.
 */

export function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : delta / max;
  const v = max;
  return { h, s, v };
}

/**
 * Analyzes RGBA pixel buffer from grain, tuber, or storage sack image.
 * Detects fungal mold clusters, moisture darkening/staining, and pitting contrast.
 */
export function analyzeGrainPixels(rgbaData, width, height) {
  if (!rgbaData || width <= 2 || height <= 2) {
    throw new Error('Invalid image buffer for grain inspection.');
  }

  let sampled = 0;
  let moldPixels = 0;
  let moistureDarkPixels = 0;
  let healthyPixels = 0;
  let highContrastEdges = 0;

  const stride = Math.max(1, Math.floor((width * height) / 18000));

  for (let y = 1; y < height - 1; y += stride) {
    for (let x = 1; x < width - 1; x += stride) {
      const idx = (y * width + x) * 4;
      const r = rgbaData[idx];
      const g = rgbaData[idx + 1];
      const b = rgbaData[idx + 2];
      const { h, s, v } = rgbToHsv(r, g, b);

      sampled += 1;

      // Neighbor luminance contrast for pitting / weevil bore holes / clumping
      const rightIdx = (y * width + (x + 1)) * 4;
      const downIdx = ((y + 1) * width + x) * 4;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const lumRight =
        0.299 * rgbaData[rightIdx] +
        0.587 * rgbaData[rightIdx + 1] +
        0.114 * rgbaData[rightIdx + 2];
      const lumDown =
        0.299 * rgbaData[downIdx] +
        0.587 * rgbaData[downIdx + 1] +
        0.114 * rgbaData[downIdx + 2];

      if (Math.abs(lum - lumRight) > 36 || Math.abs(lum - lumDown) > 36) {
        highContrastEdges += 1;
      }

      // Classify pixel health signature
      const isMoldHue = (h >= 75 && h <= 175 && s > 0.22 && v < 0.65) || (v < 0.17 && s < 0.45);
      const isMoistureDark = !isMoldHue && v >= 0.17 && v < 0.37 && h >= 18 && h <= 58;
      const isHealthyGrain =
        (h >= 24 && h <= 62 && v >= 0.44) || // golden maize, paddy, wheat
        (s <= 0.24 && v >= 0.65); // bright makhana / dry grain highlight

      if (isMoldHue) {
        moldPixels += 1;
      } else if (isMoistureDark) {
        moistureDarkPixels += 1;
      } else if (isHealthyGrain) {
        healthyPixels += 1;
      }
    }
  }

  const moldPct = Number(((moldPixels / sampled) * 100).toFixed(1));
  const moistureStainPct = Number(((moistureDarkPixels / sampled) * 100).toFixed(1));
  const healthyPct = Number(((healthyPixels / sampled) * 100).toFixed(1));
  const pittingScore = Math.min(100, Math.round((highContrastEdges / sampled) * 260));

  const rawAnomaly = moldPct * 2.4 + moistureStainPct * 1.15 + pittingScore * 0.28;
  const visualAnomalyScore = Math.round(Math.max(4, Math.min(98, rawAnomaly)));

  let grade = 'Grade A: Clean & Dry';
  if (visualAnomalyScore >= 55 || moldPct >= 10) {
    grade = 'Grade C: Visible Mold / Pest Risk';
  } else if (visualAnomalyScore >= 26 || moistureStainPct >= 15) {
    grade = 'Grade B: Early Moisture / Clump Risk';
  }

  const findings = [];
  if (moldPct >= 8) {
    findings.push(`Detected ${moldPct}% dark/greenish fungal discoloration clusters — isolate affected top layer immediately.`);
  } else {
    findings.push(`Low visible fungal surface signature (${moldPct}%).`);
  }

  if (moistureStainPct >= 14) {
    findings.push(`Detected ${moistureStainPct}% darkened moisture-soaked zones — sun-dry before sealing bags.`);
  } else {
    findings.push(`Healthy kernel brightness across ${healthyPct}% of sampled surface.`);
  }

  if (pittingScore >= 40) {
    findings.push(`High surface texture irregularity (score ${pittingScore}/100) — check closely for weevil bore-holes or caking.`);
  }

  return {
    visualAnomalyScore,
    grade,
    moldPct,
    moistureStainPct,
    healthyPct,
    pittingScore,
    findings
  };
}

/**
 * Generates realistic synthetic grain test samples on an HTML5 canvas
 * so judges or farmers can demo the offline vision pipeline anytime.
 */
export function drawSyntheticGrainSample(canvas, preset) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  // Base background
  ctx.fillStyle = preset === 'moldy' ? '#4b452c' : preset === 'pitted' ? '#9e8452' : '#d8b454';
  ctx.fillRect(0, 0, w, h);

  // Deterministic pseudo-random helper so snapshots are repeatable
  let seed = preset === 'moldy' ? 42 : preset === 'pitted' ? 99 : 17;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Draw kernels
  for (let i = 0; i < 420; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 5 + rand() * 5;
    const ry = 3 + rand() * 3.5;

    if (preset === 'healthy') {
      ctx.fillStyle = rand() > 0.35 ? '#eab949' : '#f2ca6b';
    } else if (preset === 'pitted') {
      ctx.fillStyle = rand() > 0.25 ? '#b99652' : '#735b32';
    } else {
      ctx.fillStyle = rand() > 0.45 ? '#8f7b3e' : '#3a4f2c';
    }

    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Add localized mold patches or weevil bore pits
  if (preset === 'moldy') {
    for (let i = 0; i < 55; i += 1) {
      ctx.fillStyle = rand() > 0.4 ? 'rgba(32, 58, 28, 0.88)' : 'rgba(20, 24, 18, 0.9)';
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 4 + rand() * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (preset === 'pitted') {
    for (let i = 0; i < 160; i += 1) {
      ctx.fillStyle = '#1b140c';
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 1.5 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
