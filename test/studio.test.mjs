import test from 'node:test';
import assert from 'node:assert/strict';

import { extractSignals, SignalEngine } from '@monquixote/music-viz/signals';
import { generateDemoProject } from '../src/core/demoGenerator.js';
import { autoMapSignals } from '../src/core/autoPatch.js';
import { PRESETS } from '../src/presets/index.js';

test('demo generator + extractSignals + autoMapSignals work for all 3 presets', async () => {
  const demo = generateDemoProject();
  assert.ok(demo.dawprojectBytes.byteLength > 1000);
  assert.ok(demo.masterWavBytes.byteLength > 10000);
  assert.ok(demo.vocalWavBytes.byteLength > 10000);

  const { bundle, analysis } = await extractSignals({
    dawproject: demo.dawprojectBytes,
    masterWav: demo.masterWavBytes,
    extraStems: { vocals: demo.vocalWavBytes },
    includeWaves: true,
    fps: 60,
  });

  assert.equal(bundle.project.bpm, 128);
  assert.equal(bundle.markers.length, 4);
  assert.ok(analysis && analysis.frameCount > 800);
  assert.ok(bundle.catalog.length >= 16);

  const engine = new SignalEngine(bundle);

  for (const preset of PRESETS) {
    const { wires, bindings } = autoMapSignals(bundle, preset);
    engine.setPatch(wires);
    const values = engine.samplePatch(9.0); // Inside Drop!

    for (const inp of preset.inputs) {
      assert.ok(bindings[inp.id], `preset "${preset.id}" should auto-bind input "${inp.id}"`);
      if (inp.kind === 'scalar') {
        assert.ok(Number.isFinite(values[inp.id]), `input "${inp.id}" should yield finite scalar`);
      } else if (inp.kind === 'notes') {
        const active = engine.getActiveNotes(bindings[inp.id], 9.0);
        assert.ok(Array.isArray(active));
      } else if (inp.kind === 'waveform') {
        const w = engine.getWave(bindings[inp.id], 9.0);
        assert.equal(w.length, 32);
      }
    }

    assert.ok(values.kick >= 0 && values.kick <= 1);
  }
});
