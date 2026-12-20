import test from 'node:test';
import assert from 'node:assert/strict';

import { extractSignals, SignalEngine } from '@monquixote/music-viz/signals';
import { generateDemoProject } from '../src/core/demoGenerator.js';
import { autoMapSignals } from '../src/core/autoPatch.js';
import { createRouteScratch, evaluateRoutes, normalizeRoutes } from '../src/core/routeEvaluator.js';
import { PRESETS } from '../src/presets/index.js';

test('demo generator + extractSignals + multi-source autoMapSignals work for all 3 presets', async () => {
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

  const engine = new SignalEngine(bundle);

  for (const preset of PRESETS) {
    const { routes } = autoMapSignals(bundle, preset);
    const scratch = createRouteScratch(preset);
    const out = evaluateRoutes(engine, preset, routes, 9.0, scratch);

    for (const inp of preset.inputs) {
      assert.ok(Array.isArray(routes[inp.id]) && routes[inp.id].length >= 1, `preset "${preset.id}" should auto-bind "${inp.id}"`);
      if (inp.kind === 'scalar') {
        assert.ok(Number.isFinite(out.values[inp.id]), `input "${inp.id}" should yield finite scalar`);
        assert.ok(out.values[inp.id] >= 0 && out.values[inp.id] <= 1);
      } else if (inp.kind === 'notes') {
        assert.ok(Array.isArray(out.notes[inp.id]));
      } else if (inp.kind === 'waveform') {
        assert.ok(Array.isArray(out.waves[inp.id]) && out.waves[inp.id][0].samples.length === 32);
      }
    }

    // Lead notes should auto-bind BOTH melodic MIDI tracks with distinct colors!
    const leadRoutes = routes.leadNotes;
    assert.ok(leadRoutes.length >= 2, `preset "${preset.id}" should auto-bind multiple melodic MIDI tracks`);
    assert.notEqual(leadRoutes[0].color, leadRoutes[1].color);
    const leadActive = out.notes.leadNotes;
    assert.ok(leadActive.length >= 2, 'multiple colored notes should be active during Drop');
    assert.ok(leadActive.every((n) => typeof n.color === 'string' && n.color.startsWith('#')));
  }
});

test('multi-source scalar combining + v1 to v2 patch normalizeRoutes compatibility', async () => {
  const demo = generateDemoProject();
  const { bundle } = await extractSignals({
    dawproject: demo.dawprojectBytes,
    masterWav: demo.masterWavBytes,
    fps: 60,
  });
  const engine = new SignalEngine(bundle);
  const preset = PRESETS[0];

  // Combine two scalar routes onto kick via max
  const customRoutes = {
    ...autoMapSignals(bundle, preset).routes,
    kick: [
      { source: 'master:kick', gate: 0, gateSoftness: 0.08, curve: 1, gain: 0.3, invert: false, min: 0, max: 1 },
      { source: 'master:rms', gate: 0, gateSoftness: 0.08, curve: 1, gain: 1.0, invert: false, min: 0, max: 1 },
    ],
  };
  const scratch = createRouteScratch(preset);
  const out = evaluateRoutes(engine, preset, customRoutes, 9.0, scratch);
  assert.ok(out.values.kick >= out.routeValues.kick[0]);
  assert.ok(out.values.kick >= out.routeValues.kick[1]);

  // Legacy v1 patch format upgrades cleanly
  const legacyV1 = {
    schemaVersion: 1,
    wires: { kick: { source: 'master:kick', gate: 0.1, gain: 1.2 } },
    bindings: { leadNotes: 'track:d_lead:notes' },
  };
  const upgraded = normalizeRoutes(legacyV1, preset);
  assert.equal(upgraded.kick.length, 1);
  assert.equal(upgraded.kick[0].source, 'master:kick');
  assert.equal(upgraded.kick[0].gate, 0.1);
  assert.equal(upgraded.leadNotes.length, 1);
  assert.equal(upgraded.leadNotes[0].source, 'track:d_lead:notes');
});
