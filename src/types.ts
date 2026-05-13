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
  glitchAmount: number;
  glitchSpeed: number;
  glitchSize: number;
  glitchRollSpeed: number;
  glitchRollAmount: number;
  vhsCodecQuality: number;
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  colorSpeed: number;
  lfoShape: 'sine' | 'triangle' | 'saw' | 'square' | 'sh';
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
  gifColors?: number;
  gifDither?: 'bayer' | 'floyd_steinberg' | 'sierra2' | 'none';
}
