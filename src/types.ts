/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface FXParams {
  speed: number;
  hueShift: number;
  hueMult: number;
  satMult: number;
  valMult: number;
  chanShift: number;
  invert: boolean;
  warpType: 'none' | 'ripple' | 'bulge';
  warpIntensity: number;
  fadePulse: boolean;
  bleedIntensity: number;
  scanlineIntensity: number;
  glitchAmount: number;
  vhsCodecQuality: number;
}

export interface Preset {
  id: string;
  name: string;
  params: FXParams;
}

export type ExportFormat = 'gif' | 'mp4' | 'png';

export interface ExportSettings {
  format: ExportFormat;
  duration: number;
  fps: number;
  scale: number;
  quality: number;
}
