/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Preset, FXParams } from './types';

export const DEFAULT_PARAMS: FXParams = {
  // Global
  speed: 1.0,
  globalIntensity: 1.0,

  // Base Image Controls
  brightness: 1.0,
  contrast: 1.0,
  saturation: 1.0,
  hue: 0,

  // 1. Spectral Bloom
  bloomEnable: false,
  bloomIntensity: 0.5,
  bloomRadius: 20,
  bloomThreshold: 0.8,
  bloomChromatic: 0.2,
  bloomMask: 'none',
  bloomBlend: 'screen',

  // 2. Liquid Gradient Refraction
  refractEnable: false,
  refractIntensity: 0.3,
  refractSpeed: 0.5,
  refractIridescence: 0.5,
  refractFlowScale: 1.0,
  refractMask: 'none',
  refractBlend: 'source-over',

  // 3. Analog Tape Damage
  tapeEnable: false,
  tapeIntensity: 0.2,
  tapeBleed: 0.5,
  tapeShimmer: 0.2,
  tapeGhosting: 0.3,
  tapeNoise: 0.1,
  tapeMask: 'none',
  tapeBlend: 'source-over',

  // 4. Advanced Gradient Mapping
  gradientEnable: false,
  gradientPalette: 'magma',
  gradientPosterize: 0,
  gradientDither: true,
  gradientMask: 'none',
  gradientBlend: 'source-over',

  // 5. Aura Edge Field
  auraEnable: false,
  auraIntensity: 0.4,
  auraFlow: 1.0,
  auraReactive: 'none',
  auraMask: 'none',
  auraBlend: 'screen',

  // 6. Dream Smear
  smearEnable: false,
  smearAmount: 0.6,
  smearMask: 'none',
  smearBlend: 'screen',

  // 7. Pearlescent Shader
  pearlEnable: false,
  pearlIntensity: 0.5,
  pearlChrome: 0.0,
  pearlMask: 'none',
  pearlBlend: 'overlay',

  // 8. RGB Halation
  halationEnable: false,
  halationIntensity: 0.3,
  halationRadius: 10,
  halationMask: 'none',
  halationBlend: 'screen',

  // Asmageddon FX
  asmKaleidoEnable: false,
  asmKaleidoAmount: 0,
  asmRGBTricksEnable: false,
  asmRGBTricksAmount: 0,
  asmHueRedEnable: false,
  asmHueRedAmount: 0,
  asmChanShiftEnable: false,
  asmChanShiftAmount: 0,
  asmChanMultEnable: false,
  asmChanMultAmount: 0,

  // Legacy compatibility
  hueShift: 0,
  hueMult: 1.0,
  satMult: 1.0,
  valMult: 1.0,
  chanShift: 0,
  invert: false,
  warpType: 'none',
  warpIntensity: 0,
  fadePulse: false,
  bleedIntensity: 0,
  glitchAmount: 0,
  glitchSpeed: 0.4,
  glitchSize: 0.5,
  glitchRollSpeed: 1,
  glitchRollAmount: 1,
  vhsCodecQuality: 1,
  colorSpeed: 1.0,
  lfoShape: 'sine',
  kirlianIntensity: 0,
  noiseIntensity: 0,
  noiseType: 'none',
  bgRemoveEnable: false,
  bgKeyColor: '#00ff00',
  bgThreshold: 0.1,
  bgSmoothing: 0.1,
};

export const GRADIENTS: Record<string, string[]> = {
  // Classic
  magma: ['#000004', '#3b0f70', '#8c2981', '#de4968', '#fec02f', '#fcffa4'],
  inferno: ['#000004', '#420a68', '#932667', '#dd513a', '#fca50a', '#fcffa4'],
  viridis: ['#440154', '#3b528b', '#21908d', '#5dc963', '#fde725'],
  plasma: ['#0d0887', '#7e03a8', '#cb4679', '#f89441', '#f0f921'],
  
  // Aesthetic / New
  vaporwave: ['#ff71ce', '#01cdfe', '#05ffa1', '#b967ff', '#fffb96'],
  cyberpunk: ['#f5ed00', '#e900ff', '#00ffd8', '#1a1a1a'],
  anime_pastel: ['#ff99cc', '#cc99ff', '#99ccff', '#99ffcc', '#ffff99'],
  iridescent: ['#f0f921', '#f89441', '#cb4679', '#7e03a8', '#0d0887'],
  thermal_hologram: ['#0000ff', '#00ffff', '#00ff00', '#ffff00', '#ff0000', '#ff00ff', '#ffffff'],
  sakura_dream: ['#ffffff', '#ffebf3', '#ffc1d1', '#ff94b3', '#ff6695'],
  ocean_glass: ['#003366', '#006699', '#3399cc', '#66cccc', '#ccffff'],
  golden_hour: ['#2d1b33', '#7e2c3a', '#c1502e', '#f3a433', '#fbe19e'],
};

export const PRESETS: Preset[] = [
  {
    id: 'aesthetic-hologram',
    name: 'Hologram',
    params: {
      ...DEFAULT_PARAMS,
      bloomEnable: true,
      bloomIntensity: 0.8,
      bloomRadius: 40,
      bloomChromatic: 0.5,
      pearlEnable: true,
      pearlIntensity: 0.6,
      gradientEnable: true,
      gradientPalette: 'vaporwave',
      gradientBlend: 'overlay',
    },
  },
  {
    id: 'cyber-neon',
    name: 'Neon City',
    params: {
      ...DEFAULT_PARAMS,
      bloomEnable: true,
      bloomIntensity: 1.2,
      bloomThreshold: 0.6,
      halationEnable: true,
      halationIntensity: 0.5,
      gradientEnable: true,
      gradientPalette: 'cyberpunk',
      gradientBlend: 'color-dodge',
      tapeEnable: true,
      tapeIntensity: 0.1,
    },
  },
  {
    id: 'dream-sequence',
    name: 'Dream',
    params: {
      ...DEFAULT_PARAMS,
      smearEnable: true,
      smearAmount: 0.8,
      bloomEnable: true,
      bloomIntensity: 0.4,
      bloomRadius: 60,
      refractEnable: true,
      refractIntensity: 0.2,
      gradientEnable: true,
      gradientPalette: 'sakura_dream',
    },
  },
  {
    id: '1',
    name: 'Melt',
    params: {
      ...DEFAULT_PARAMS,
      speed: 0.8,
      hueShift: 180,
      hueMult: 1.2,
      satMult: 1.5,
      valMult: 1.1,
      chanShift: 10,
      warpType: 'ripple',
      warpIntensity: 30,
      fadePulse: true,
      bleedIntensity: 0.3,
      colorSpeed: 0.8,
    },
  },
  {
    id: '2',
    name: 'Cyber',
    params: {
      ...DEFAULT_PARAMS,
      speed: 0.4,
      hueShift: 320,
      hueMult: 1.2,
      satMult: 1.4,
      valMult: 1.1,
      chanShift: 4,
      glitchAmount: 0.15,
      glitchSpeed: 0.1,
      glitchSize: 0.3,
      colorSpeed: 0.4,
      bleedIntensity: 0.5,
      fadePulse: true,
    },
  },
  {
    id: '3',
    name: 'VHS',
    params: {
      ...DEFAULT_PARAMS,
      speed: 0.1,
      hueShift: 10,
      satMult: 0.8,
      valMult: 0.9,
      chanShift: 5,
      glitchAmount: 0.1,
      glitchSpeed: 0.1,
      vhsCodecQuality: 0.5,
      colorSpeed: 0.1,
      noiseIntensity: 0.15,
      noiseType: 'tv',
    },
  },
  {
    id: '4',
    name: 'Acid',
    params: {
      ...DEFAULT_PARAMS,
      speed: 1.5,
      hueShift: 90,
      hueMult: 3.0,
      satMult: 2.5,
      valMult: 1.5,
      chanShift: 15,
      invert: true,
      warpType: 'bulge',
      warpIntensity: 45,
      fadePulse: true,
      bleedIntensity: 0.6,
      glitchAmount: 0.2,
      glitchSpeed: 0.2,
      colorSpeed: 1.5,
      kirlianIntensity: 0.4,
    },
  },
  {
    id: '5',
    name: 'Dream Legacy',
    params: {
      ...DEFAULT_PARAMS,
      speed: 0.3,
      hueShift: 45,
      hueMult: 1.1,
      satMult: 1.2,
      chanShift: 2,
      warpType: 'ripple',
      warpIntensity: 15,
      fadePulse: true,
      bleedIntensity: 0.8,
      colorSpeed: 0.3,
      kirlianIntensity: 0.2,
    },
  },
  {
    id: '6',
    name: 'Static',
    params: {
      ...DEFAULT_PARAMS,
      speed: 5.0,
      satMult: 0,
      glitchAmount: 0.9,
      glitchSpeed: 1.0,
      glitchSize: 0.2,
      vhsCodecQuality: 0.3,
      colorSpeed: 5.0,
      noiseIntensity: 0.8,
      noiseType: 'grain',
    },
  },
];

