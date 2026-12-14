import { TIMELINE_SCENES, TOTAL_DURATION_SEC, type TimelineScene } from '../data/timelineData';

export type AspectPreset = '16:9' | '9:16';

export interface TimelineAuditResult {
  valid: boolean;
  errors: string[];
  sceneCount: number;
  coveredDurationSec: number;
}

export function verifyGaplessTimeline(
  scenes: TimelineScene[] = TIMELINE_SCENES,
  expectedTotalSec: number = TOTAL_DURATION_SEC
): TimelineAuditResult {
  const errors: string[] = [];

  if (scenes.length === 0) {
    return { valid: false, errors: ['Timeline contains zero scenes.'], sceneCount: 0, coveredDurationSec: 0 };
  }

  if (Math.abs(scenes[0].startSec - 0) > 0.001) {
    errors.push(`First scene starts at ${scenes[0].startSec} instead of 0.0`);
  }

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    if (sc.endSec <= sc.startSec) {
      errors.push(`Scene ${sc.id} has non-positive duration (${sc.startSec} - ${sc.endSec})`);
    }
    if (i < scenes.length - 1) {
      const next = scenes[i + 1];
      const delta = Math.abs(next.startSec - sc.endSec);
      if (delta > 0.001) {
        errors.push(`Gap or overlap between ${sc.id} (${sc.endSec}) and ${next.id} (${next.startSec})`);
      }
    }
    if (
      !sc.shotAndCamera.trim() ||
      !sc.charactersAnatomy.trim() ||
      !sc.environmentAndObjects.trim() ||
      !sc.vfxAndLighting.trim() ||
      !sc.audioSync.trim() ||
      !sc.textAndDialogue.trim()
    ) {
      errors.push(`Scene ${sc.id} is missing one or more required Phase 1 analytical fields.`);
    }
  }

  const lastEnd = scenes[scenes.length - 1].endSec;
  if (Math.abs(lastEnd - expectedTotalSec) > 0.01) {
    errors.push(`Last scene ends at ${lastEnd} instead of expected ${expectedTotalSec}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    sceneCount: scenes.length,
    coveredDurationSec: lastEnd,
  };
}

export function getSceneAtTime(timeSec: number, scenes: TimelineScene[] = TIMELINE_SCENES): TimelineScene {
  const clamped = Math.max(0, Math.min(timeSec, TOTAL_DURATION_SEC));
  let lo = 0;
  let hi = scenes.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const sc = scenes[mid];
    if (clamped < sc.startSec) {
      hi = mid - 1;
    } else if (clamped >= sc.endSec && mid < scenes.length - 1) {
      lo = mid + 1;
    } else {
      return sc;
    }
  }
  return scenes[scenes.length - 1];
}

export function getSceneProgress(timeSec: number, scene: TimelineScene): number {
  const duration = Math.max(0.001, scene.endSec - scene.startSec);
  return Math.max(0, Math.min(1, (timeSec - scene.startSec) / duration));
}

export function formatTimestamp(sec: number, showTenths = false): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const wholeSecs = Math.floor(rem);
  const mm = String(mins).padStart(2, '0');
  const ss = String(wholeSecs).padStart(2, '0');
  if (!showTenths) return `${mm}:${ss}`;
  const tenths = Math.floor((rem - wholeSecs) * 10 + 1e-6);
  return `${mm}:${ss}.${tenths}`;
}

export type QualityPreset = 'preview' | 'compact' | 'hd' | 'export';

export function getCanvasResolution(
  aspect: AspectPreset,
  quality: QualityPreset = 'preview'
): { width: number; height: number } {
  if (aspect === '9:16') {
    if (quality === 'export') return { width: 1080, height: 1920 };
    if (quality === 'hd') return { width: 720, height: 1280 };
    if (quality === 'compact') return { width: 360, height: 640 };
    return { width: 405, height: 720 };
  }
  if (quality === 'export') return { width: 1920, height: 1080 };
  if (quality === 'hd') return { width: 1280, height: 720 };
  if (quality === 'compact') return { width: 640, height: 360 };
  return { width: 960, height: 540 };
}

export function computeCompactBitrates(
  durationSec: number,
  sizeMode: 'compact' | 'hd' = 'compact'
): { videoKbps: number; audioKbps: number; estimatedMb: number } {
  const safeDur = Math.max(1, durationSec);
  if (sizeMode === 'hd') {
    const videoKbps = 1100;
    const audioKbps = 128;
    const estimatedMb = Number((((videoKbps + audioKbps) * safeDur) / 8192).toFixed(1));
    return { videoKbps, audioKbps, estimatedMb };
  }

  // Keep even full 05:50 (350s) exports strictly under 14 MB (WhatsApp <=16MB & GitHub web <=25MB)
  const maxTargetMb = 13.4;
  const maxTotalKbps = Math.floor((maxTargetMb * 8192) / safeDur);
  const audioKbps = safeDur > 150 ? 64 : 96;
  const videoKbps = Math.max(180, Math.min(820, maxTotalKbps - audioKbps));
  const estimatedMb = Number((((videoKbps + audioKbps) * safeDur) / 8192).toFixed(1));
  return { videoKbps, audioKbps, estimatedMb };
}
