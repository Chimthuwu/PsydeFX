/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type BlendMode = 'source-over' | 'screen' | 'overlay' | 'add' | 'soft-light' | 'color-dodge' | 'difference';
export type MaskType = 'none' | 'alpha' | 'edge' | 'luminance' | 'chroma';

export interface AutomationConfig {
  type: 'sine' | 'triangle' | 'square' | 'saw';
  speed: number;
  depth: number;
}

export interface FXParams {
  // Global
  automations?: Record<string, AutomationConfig>;
  speed: number;
  globalIntensity: number;
  renderScale: number;
  effectOrder: string[];

  // Additional visual FX
  blurRadius?: number;
  pixelSize?: number;
  solarize?: number;
  posterize?: number;
  redGain?: number;
  greenGain?: number;
  blueGain?: number;
  layerAlpha?: number;
  // Base Image Controls
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;

  // 1. Spectral Bloom
  bloomEnable: boolean;
  bloomIntensity: number;
  bloomRadius: number;
  bloomThreshold: number;
  bloomChromatic: number;
  bloomMask: MaskType;
  bloomBlend: BlendMode;

  // 2. Liquid Gradient Refraction
  refractEnable: boolean;
  refractIntensity: number;
  refractSpeed: number;
  refractIridescence: number;
  refractFlowScale: number;
  refractMask: MaskType;
  refractBlend: BlendMode;

  // 3. Analog Tape Damage
  tapeEnable: boolean;
  tapeIntensity: number;
  tapeBleed: number;
  tapeShimmer: number;
  tapeGhosting: number;
  tapeNoise: number;
  tapeMask: MaskType;
  tapeBlend: BlendMode;

  // 4. Advanced Gradient Mapping
  gradientEnable: boolean;
  gradientPalette: string;
  gradientPosterize: number;
  gradientDither: boolean;
  gradientMask: MaskType;
  gradientBlend: BlendMode;

  // 5. Aura Edge Field
  auraEnable: boolean;
  auraIntensity: number;
  auraFlow: number;
  auraReactive: 'none' | 'luminance' | 'audio';
  auraMask: MaskType;
  auraBlend: BlendMode;

  // 6. Dream Smear
  smearEnable: boolean;
  smearAmount: number;
  smearMask: MaskType;
  smearBlend: BlendMode;

  // 7. Pearlescent Shader
  pearlEnable: boolean;
  pearlIntensity: number;
  pearlChrome: number;
  pearlMask: MaskType;
  pearlBlend: BlendMode;

  // 8. RGB Halation
  halationEnable: boolean;
  halationIntensity: number;
  halationRadius: number;
  halationMask: MaskType;
  halationBlend: BlendMode;

  // Asmageddon FX
  asmKaleidoEnable: boolean;
  asmKaleidoAmount: number;
  asmRGBTricksEnable: boolean;
  asmRGBTricksAmount: number;
  asmHueRedEnable: boolean;
  asmHueRedAmount: number;
  asmChanShiftEnable: boolean;
  asmChanShiftAmount: number;
  asmChanMultEnable: boolean;
  asmChanMultAmount: number;

  // Classic / Deprecated (keeping for compatibility during transition)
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
  colorSpeed: number;
  lfoShape: 'sine' | 'triangle' | 'saw' | 'square' | 'sh';
  kirlianIntensity: number;
  noiseIntensity: number;
  noiseType: 'grain' | 'tv' | 'none';
  bgRemoveEnable: boolean;
  bgKeyColor: string;
  bgThreshold: number;
  bgSmoothing: number;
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
