import { neonStagePreset } from './neonStage.js';
import { studioTelemetryPreset } from './studioTelemetry.js';
import { warpTunnelPreset } from './warpTunnel.js';

export const PRESETS = [
  neonStagePreset,
  studioTelemetryPreset,
  warpTunnelPreset,
];

export function getPresetById(id) {
  return PRESETS.find((p) => p.id === id) || PRESETS[0];
}
