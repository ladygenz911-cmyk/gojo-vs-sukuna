import test from 'node:test';
import assert from 'node:assert/strict';
import { TIMELINE_SCENES, TOTAL_DURATION_SEC } from '../data/timelineData';
import {
  computeCompactBitrates,
  formatTimestamp,
  getCanvasResolution,
  getSceneAtTime,
  getSceneProgress,
  verifyGaplessTimeline,
} from './timelineValidation';
import { isValidMp4Header } from './mp4Download';

test('Phase 1 timeline covers 00:00.0 to 05:50.1 with zero gaps or overlaps', () => {
  const audit = verifyGaplessTimeline(TIMELINE_SCENES, TOTAL_DURATION_SEC);
  assert.equal(audit.valid, true, `Timeline errors: ${audit.errors.join('; ')}`);
  assert.equal(audit.sceneCount, 48);
  assert.equal(audit.coveredDurationSec, 350.1);
});

test('getSceneAtTime returns exact scene across boundaries and end frame', () => {
  assert.equal(getSceneAtTime(0).id, 'sc-01');
  assert.equal(getSceneAtTime(2.0).id, 'sc-02');
  assert.equal(getSceneAtTime(68.5).id, 'sc-13'); // 200% Hollow Purple
  assert.equal(getSceneAtTime(222.0).id, 'sc-32'); // Black Flash
  assert.equal(getSceneAtTime(284.0).id, 'sc-40'); // Unlimited Hollow Purple
  assert.equal(getSceneAtTime(318.5).id, 'sc-45'); // World Cutting Slash
  assert.equal(getSceneAtTime(350.1).id, 'sc-48'); // Final fade
});

test('getSceneProgress clamps cleanly within [0, 1]', () => {
  const sc = TIMELINE_SCENES[0]; // 0.0 to 2.0
  assert.equal(getSceneProgress(-1, sc), 0);
  assert.equal(getSceneProgress(1.0, sc), 0.5);
  assert.equal(getSceneProgress(4.0, sc), 1);
});

test('formatTimestamp formats mm:ss and mm:ss.t accurately', () => {
  assert.equal(formatTimestamp(0), '00:00');
  assert.equal(formatTimestamp(68.5, true), '01:08.5');
  assert.equal(formatTimestamp(350.1, true), '05:50.1');
});

test('getCanvasResolution handles YouTube 16:9 and TikTok 9:16 presets', () => {
  assert.deepEqual(getCanvasResolution('16:9', 'export'), { width: 1920, height: 1080 });
  assert.deepEqual(getCanvasResolution('9:16', 'export'), { width: 1080, height: 1920 });
  assert.deepEqual(getCanvasResolution('16:9', 'compact'), { width: 640, height: 360 });
  assert.deepEqual(getCanvasResolution('9:16', 'compact'), { width: 360, height: 640 });
});

test('computeCompactBitrates caps full 5m50s export strictly under 14 MB for WhatsApp/GitHub', () => {
  const fullCompact = computeCompactBitrates(350.1, 'compact');
  assert.ok(fullCompact.estimatedMb <= 14.0, `Expected <= 14 MB, got ${fullCompact.estimatedMb}`);
  const shortCompact = computeCompactBitrates(15, 'compact');
  assert.ok(shortCompact.estimatedMb <= 2.5, `Expected <= 2.5 MB for 15s, got ${shortCompact.estimatedMb}`);
});

test('isValidMp4Header accepts valid ftyp MP4 header and rejects HTML/truncated payloads', () => {
  const validHeader = new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  assert.equal(isValidMp4Header(validHeader, 8_500_000), true);
  assert.equal(isValidMp4Header(validHeader, 12_000), false);
  const htmlHeader = new TextEncoder().encode('<!doctype html>');
  assert.equal(isValidMp4Header(htmlHeader, 8_500_000), false);
});
