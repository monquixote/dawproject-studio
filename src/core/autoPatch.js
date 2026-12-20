/**
 * Smart role-based auto-patcher mapping parsed SignalBundle catalogs
 * onto any VisualPreset's declared `inputs[]`.
 */

function pickBest(candidates, scoreFn) {
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const sc = scoreFn(candidates[i]);
    if (sc > bestScore) {
      bestScore = sc;
      best = candidates[i];
    }
  }
  return bestScore > 0 ? best : null;
}

function findSignalById(catalog, id) {
  return catalog.find((s) => s.id === id) || null;
}

/**
 * Generates initial `{ wires, bindings }` for a given preset and bundle.
 * - `wires`: passed directly to `SignalEngine.setPatch()` (scalar inputs)
 * - `bindings`: stores signal IDs for `notes` and `waveform` inputs too
 */
export function autoMapSignals(bundle, preset) {
  const catalog = bundle?.catalog || [];
  const pulses = catalog.filter((s) => s.kind === 'pulse');
  const notes = catalog.filter((s) => s.kind === 'notes');
  const curves = catalog.filter((s) => s.kind === 'curve');
  const envelopes = catalog.filter((s) => s.kind === 'envelope');
  const waves = catalog.filter((s) => s.kind === 'waveform');

  const usedNotes = new Set();
  const wires = {};
  const bindings = {};

  for (const input of preset.inputs || []) {
    let chosen = null;
    const hint = input.roleHint || input.id;

    if (input.kind === 'notes') {
      if (hint === 'lead') {
        chosen = pickBest(notes, (s) => {
          if (s.meta?.isPercussive) return -1;
          const n = s.label.toLowerCase();
          let score = 20;
          if (/lead|solo|melody|legend|synth|key|piano|arp/.test(n)) score += 30;
          if ((s.meta?.count || 0) >= 8) score += 10;
          return score;
        });
      } else if (hint === 'chords') {
        chosen = pickBest(notes, (s) => {
          if (s.meta?.isPercussive) return -1;
          const n = s.label.toLowerCase();
          let score = 15;
          if (!usedNotes.has(s.id)) score += 20;
          if (/pad|chord|juno|jupiter|obsession|d-50|keys|poly|organ/.test(n)) score += 30;
          return score;
        });
      }
      if (!chosen) {
        chosen = notes.find((s) => !s.meta?.isPercussive && !usedNotes.has(s.id)) || notes[0] || null;
      }
      if (chosen) usedNotes.add(chosen.id);
      bindings[input.id] = chosen ? chosen.id : '';
      continue;
    }

    if (input.kind === 'waveform') {
      chosen =
        pickBest(waves, (s) => {
          const n = s.label.toLowerCase();
          if (hint === 'vocalWave' && /vocal|vox|voice|lead/.test(n)) return 100;
          return 20;
        }) || null;
      bindings[input.id] = chosen ? chosen.id : '';
      continue;
    }

    // Scalar / pulse / envelope / curve wiring
    if (hint === 'kick') {
      chosen =
        pickBest(pulses, (s) => {
          if (s.id === 'master:kick') return 10;
          const n = s.label.toLowerCase();
          if (s.meta?.key === 36 || /\bkick\b/.test(n)) return 100;
          return 0;
        }) || findSignalById(catalog, 'master:kick');
    } else if (hint === 'snare') {
      chosen =
        pickBest(pulses, (s) => {
          if (s.id === 'master:snare') return 10;
          const n = s.label.toLowerCase();
          if (s.meta?.key === 38 || /\bsnare\b/.test(n)) return 100;
          return 0;
        }) || findSignalById(catalog, 'master:snare');
    } else if (hint === 'low') {
      chosen =
        pickBest(envelopes, (s) => (/\bbass|sub\b/.test(s.label.toLowerCase()) ? 80 : 0)) ||
        findSignalById(catalog, 'master:low') ||
        findSignalById(catalog, 'master:rms');
    } else if (hint === 'high') {
      chosen =
        findSignalById(catalog, 'master:high') ||
        findSignalById(catalog, 'master:rms');
    } else if (hint === 'audioL') {
      chosen =
        pickBest(envelopes, (s) => {
          const pan = typeof s.meta?.pan === 'number' ? s.meta.pan : 0.5;
          const n = s.label.toLowerCase();
          if (pan < 0.35 && /guitar|gtr|audio/.test(n)) return 100;
          if (pan < 0.35) return 75;
          if (/\b(l|left)\b/.test(n)) return 60;
          return 0;
        }) || findSignalById(catalog, 'master:mid');
    } else if (hint === 'audioR') {
      chosen =
        pickBest(envelopes, (s) => {
          const pan = typeof s.meta?.pan === 'number' ? s.meta.pan : 0.5;
          const n = s.label.toLowerCase();
          if (pan > 0.65 && /guitar|gtr|audio/.test(n)) return 100;
          if (pan > 0.65) return 75;
          if (/\b(r|right)\b/.test(n)) return 60;
          return 0;
        }) || findSignalById(catalog, 'master:high');
    } else if (hint === 'curve') {
      chosen =
        pickBest(curves, (s) => {
          const n = s.label.toLowerCase();
          if (/mod|cutoff|filter|cc1/.test(n)) return 90;
          return 25;
        }) || findSignalById(catalog, 'master:rms');
    } else if (hint === 'vocalEnv') {
      chosen =
        pickBest(envelopes, (s) => (/vocal|vox|voice/.test(s.label.toLowerCase()) ? 100 : 0)) ||
        findSignalById(catalog, 'master:mid');
    } else {
      chosen = findSignalById(catalog, 'master:rms') || catalog[0] || null;
    }

    const sourceId = chosen ? chosen.id : '';
    const defaults = input.defaultWire || {};
    wires[input.id] = {
      source: sourceId,
      gate: defaults.gate ?? 0,
      gateSoftness: defaults.gateSoftness ?? 0.08,
      curve: defaults.curve ?? 1,
      gain: defaults.gain ?? 1,
      invert: Boolean(defaults.invert),
      min: defaults.min ?? 0,
      max: defaults.max ?? 1,
    };
    bindings[input.id] = sourceId;
  }

  return { wires, bindings };
}
