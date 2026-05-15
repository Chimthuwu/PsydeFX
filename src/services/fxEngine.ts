/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FXParams, BlendMode, MaskType } from '../types';
import { GRADIENTS } from '../constants';

/**
 * Utility to convert hex to RGB
 */
function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? [
    parseInt(result[1], 16),
    parseInt(result[2], 16),
    parseInt(result[3], 16)
  ] : [0, 0, 0];
}

/**
 * Utility to interpolate between multiple colors for gradient mapping
 */
function getGradientColor(t: number, palette: string[]): [number, number, number] {
  const count = palette.length - 1;
  const scaledT = Math.max(0, Math.min(1, t)) * count;
  const index = Math.floor(scaledT);
  const frac = scaledT - index;
  
  if (index >= count) return hexToRgb(palette[count]);
  if (index < 0) return hexToRgb(palette[0]);
  
  const c1 = hexToRgb(palette[index]);
  const c2 = hexToRgb(palette[index + 1]);
  
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * frac),
    Math.round(c1[1] + (c2[1] - c1[1]) * frac),
    Math.round(c1[2] + (c2[2] - c1[2]) * frac)
  ];
}

/**
 * Utility to convert RGB to HSV
 */
function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, v = max;
  const d = max - min;
  s = max === 0 ? 0 : d / max;
  if (max !== min) {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h, s, v];
}

/**
 * Utility to convert HSV to RGB
 */
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  let r = 0, g = 0, b = 0;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/**
 * Main FX Processor context
 */
export class FXProcessor {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private layerCanvas: HTMLCanvasElement;
  private layerCtx: CanvasRenderingContext2D;
  private tempCanvas: HTMLCanvasElement;
  private tempCtx: CanvasRenderingContext2D;
  private feedbackCanvas: HTMLCanvasElement;
  private feedbackCtx: CanvasRenderingContext2D;
  private sourceImage: HTMLImageElement | null = null;
  private time = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    
    this.layerCanvas = document.createElement('canvas');
    this.layerCtx = this.layerCanvas.getContext('2d', { willReadFrequently: true })!;
    
    this.tempCanvas = document.createElement('canvas');
    this.tempCtx = this.tempCanvas.getContext('2d', { willReadFrequently: true })!;
    
    this.feedbackCanvas = document.createElement('canvas');
    this.feedbackCtx = this.feedbackCanvas.getContext('2d', { willReadFrequently: true })!;
  }

  resize(width: number, height: number) {
    [this.canvas, this.layerCanvas, this.tempCanvas, this.feedbackCanvas].forEach(c => {
      c.width = width;
      c.height = height;
    });
  }

  setSource(img: HTMLImageElement) {
    this.sourceImage = img;
    this.resize(img.width, img.height);
  }

  /**
   * Applies a blend mode to the context
   */
  private setBlendMode(ctx: CanvasRenderingContext2D, mode: BlendMode) {
    switch (mode) {
      case 'screen': ctx.globalCompositeOperation = 'screen'; break;
      case 'overlay': ctx.globalCompositeOperation = 'overlay'; break;
      case 'add': ctx.globalCompositeOperation = 'lighter'; break;
      case 'soft-light': ctx.globalCompositeOperation = 'soft-light'; break;
      case 'color-dodge': ctx.globalCompositeOperation = 'color-dodge'; break;
      case 'difference': ctx.globalCompositeOperation = 'difference'; break;
      default: ctx.globalCompositeOperation = 'source-over'; break;
    }
  }

  /**
   * Main Process Loop
   */
  process(params: FXParams, time: number): HTMLCanvasElement {
    if (!this.sourceImage) return this.canvas;
    this.time = time;
    const { width, height } = this.canvas;

    // 1. Initial State: Draw source with base image controls
    this.ctx.clearRect(0, 0, width, height);
    this.tempCtx.clearRect(0, 0, width, height);
    this.tempCtx.drawImage(this.sourceImage, 0, 0, width, height);
    
    this.applyBaseControls(this.tempCtx, params);
    this.ctx.drawImage(this.tempCanvas, 0, 0);

    // 2. Modular Stack
    if (params.bgRemoveEnable) this.applyBackgroundRemoval(params);
    if (params.invert) this.applyLegacyInvert();
    if (params.gradientEnable) this.applyGradientMapping(params);
    if (params.bloomEnable) this.applySpectralBloom(params);
    if (params.halationEnable) this.applyRGBHalation(params);
    if (params.refractEnable) this.applyLiquidRefraction(params);
    if (params.pearlEnable) this.applyPearlescent(params);
    if (params.auraEnable) this.applyAuraField(params);
    
    // Legacy / Glitch Layer
    if (params.warpType !== 'none') this.applyLegacyWarp(params);
    if (params.glitchAmount > 0) this.applyLegacyGlitch(params);
    if (params.chanShift > 0) this.applyLegacyChanShift(params);
    if (params.vhsCodecQuality < 1) this.applyVHSCodec(params);
    if (params.kirlianIntensity > 0) this.applyLegacyKirlian(params);
    if (params.noiseIntensity > 0) this.applyLegacyNoise(params);
    
    if (params.tapeEnable) this.applyAnalogTape(params);
    if (params.smearEnable) this.applyDreamSmear(params);

    // Intensity Ceiling (Final Clamp)
    this.applyIntensityCeiling(params.globalIntensity);

    return this.canvas;
  }

  private applyBackgroundRemoval(params: FXParams) {
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.layerCtx.drawImage(this.canvas, 0, 0);
    const imageData = this.layerCtx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    const [kr, kg, kb] = hexToRgb(params.bgKeyColor);

    for (let i = 0; i < data.length; i += 4) {
      const d = Math.sqrt(Math.pow(data[i] - kr, 2) + Math.pow(data[i+1] - kg, 2) + Math.pow(data[i+2] - kb, 2)) / 441.67;
      const alpha = Math.max(0, Math.min(1, (d - params.bgThreshold) / Math.max(0.0001, params.bgSmoothing)));
      data[i + 3] *= alpha;
    }
    this.layerCtx.putImageData(imageData, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.layerCanvas, 0, 0);
  }

  private applyLegacyInvert() {
    const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i+3] === 0) continue;
      data[i] = 255 - data[i];
      data[i+1] = 255 - data[i+1];
      data[i+2] = 255 - data[i+2];
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  private applyLegacyWarp(params: FXParams) {
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const { width, height } = this.canvas;
    const step = 2;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        let offsetX = 0; let offsetY = 0;
        if (params.warpType === 'ripple') {
          offsetX = Math.sin(y * 0.05 + this.time * params.speed) * params.warpIntensity;
        } else if (params.warpType === 'bulge') {
          const dx = x - width / 2; const dy = y - height / 2;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const force = Math.sin(dist * 0.01 - this.time * params.speed) * params.warpIntensity;
          offsetX = (dx / dist) * force; offsetY = (dy / dist) * force;
        }
        this.layerCtx.drawImage(this.canvas, x + offsetX, y + offsetY, step, step, x, y, step, step);
      }
    }
    this.ctx.clearRect(0, 0, width, height);
    this.ctx.drawImage(this.layerCanvas, 0, 0);
  }

  private applyLegacyGlitch(params: FXParams) {
    if (Math.random() > 0.9) {
      const y = Math.random() * this.canvas.height;
      const h = Math.random() * 50 * params.glitchSize;
      const x = (Math.random() - 0.5) * 100 * params.glitchAmount;
      this.ctx.drawImage(this.canvas, 0, y, this.canvas.width, h, x, y, this.canvas.width, h);
    }
  }

  private applyLegacyChanShift(params: FXParams) {
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.layerCtx.globalCompositeOperation = 'screen';
    this.layerCtx.drawImage(this.canvas, params.chanShift, 0);
    this.layerCtx.drawImage(this.canvas, -params.chanShift, 0);
    this.layerCtx.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(this.layerCanvas, 0, 0);
  }

  private applyVHSCodec(params: FXParams) {
    const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    const q = Math.max(1, Math.floor(params.vhsCodecQuality * 8));
    const step = 256 / q;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i+3] === 0) continue;
      data[i] = Math.floor(data[i] / step) * step;
      data[i+1] = Math.floor(data[i+1] / step) * step;
      data[i+2] = Math.floor(data[i+2] / step) * step;
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  private applyLegacyKirlian(params: FXParams) {
    const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    for (let i = 4; i < data.length; i += 4) {
      const diff = Math.abs(data[i] - data[i-4]);
      if (diff > 20) {
        const aura = diff * params.kirlianIntensity;
        data[i] = Math.min(255, data[i] + aura);
      }
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  private applyLegacyNoise(params: FXParams) {
    const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * params.noiseIntensity * 255;
      data[i] += noise; data[i+1] += noise; data[i+2] += noise;
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  private applyBaseControls(ctx: CanvasRenderingContext2D, params: FXParams) {
    const { width, height } = ctx.canvas;
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;

      let [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      let [h, s, v] = rgbToHsv(r, g, b);

      h = (h + params.hue / 360) % 1;
      s = Math.max(0, Math.min(1, s * params.saturation));
      v = v * params.brightness;
      v = (v - 0.5) * params.contrast + 0.5;
      v = Math.max(0, Math.min(1, v));

      const [nr, ng, nb] = hsvToRgb(h, s, v);
      data[i] = nr; data[i + 1] = ng; data[i + 2] = nb;
    }
    ctx.putImageData(imageData, 0, 0);
  }

  private applyGradientMapping(params: FXParams) {
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.layerCtx.drawImage(this.canvas, 0, 0);
    
    const imageData = this.layerCtx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    const palette = GRADIENTS[params.gradientPalette] || GRADIENTS.magma;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      const [r, g, b] = getGradientColor(lum, palette);
      data[i] = r; data[i + 1] = g; data[i + 2] = b;
    }
    this.layerCtx.putImageData(imageData, 0, 0);
    this.compositeLayer(params.gradientBlend, params.gradientMask);
  }

  private applySpectralBloom(params: FXParams) {
    // 1. Extract Highlights
    this.tempCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.tempCtx.drawImage(this.canvas, 0, 0);
    const imageData = this.tempCtx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      if (lum < params.bloomThreshold) {
        data[i + 3] = 0;
      } else {
        const factor = (lum - params.bloomThreshold) / (1 - params.bloomThreshold);
        data[i + 3] *= factor * params.bloomIntensity;
      }
    }
    this.tempCtx.putImageData(imageData, 0, 0);

    // 2. Blur and Colorize
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.layerCtx.filter = `blur(${params.bloomRadius}px)`;
    this.layerCtx.drawImage(this.tempCanvas, 0, 0);
    this.layerCtx.filter = 'none';

    // 3. Chromatic Separation
    if (params.bloomChromatic > 0) {
      this.layerCtx.globalCompositeOperation = 'screen';
      this.layerCtx.drawImage(this.tempCanvas, params.bloomChromatic, 0);
      this.layerCtx.drawImage(this.tempCanvas, -params.bloomChromatic, 0);
      this.layerCtx.globalCompositeOperation = 'source-over';
    }

    this.compositeLayer(params.bloomBlend, params.bloomMask);
  }

  private applyRGBHalation(params: FXParams) {
    this.tempCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.tempCtx.drawImage(this.canvas, 0, 0);
    
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.layerCtx.filter = `blur(${params.halationRadius}px)`;
    this.layerCtx.drawImage(this.tempCanvas, 0, 0);
    this.layerCtx.filter = 'none';
    
    const imageData = this.layerCtx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
       data[i] *= params.halationIntensity * 2; // Boost red for halation
       data[i+1] *= params.halationIntensity * 0.5;
       data[i+2] *= params.halationIntensity * 0.2;
    }
    this.layerCtx.putImageData(imageData, 0, 0);
    this.compositeLayer(params.halationBlend, params.halationMask);
  }

  private applyLiquidRefraction(params: FXParams) {
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const { width, height } = this.canvas;
    
    // Very simple flow field refraction for now
    const step = 4;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const nx = x / width;
        const ny = y / height;
        const offsetX = Math.sin(ny * 10 * params.refractFlowScale + this.time * params.refractSpeed) * params.refractIntensity * 20;
        const offsetY = Math.cos(nx * 10 * params.refractFlowScale + this.time * params.refractSpeed) * params.refractIntensity * 20;
        
        this.layerCtx.drawImage(this.canvas, x + offsetX, y + offsetY, step, step, x, y, step, step);
      }
    }
    
    this.compositeLayer(params.refractBlend, params.refractMask);
  }

  private applyPearlescent(params: FXParams) {
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.layerCtx.drawImage(this.canvas, 0, 0);
    
    const imageData = this.layerCtx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    const { width, height } = this.canvas;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const x = (i/4) % width;
      const y = Math.floor((i/4) / width);
      const angle = (Math.atan2(y - height/2, x - width/2) / Math.PI + 1) / 2;
      const hue = (angle + this.time * 0.1) % 1;
      const [pr, pg, pb] = hsvToRgb(hue, 0.4, 1);
      
      data[i] = data[i] * (1 - params.pearlIntensity) + pr * params.pearlIntensity;
      data[i+1] = data[i+1] * (1 - params.pearlIntensity) + pg * params.pearlIntensity;
      data[i+2] = data[i+2] * (1 - params.pearlIntensity) + pb * params.pearlIntensity;
    }
    this.layerCtx.putImageData(imageData, 0, 0);
    this.compositeLayer(params.pearlBlend, params.pearlMask);
  }

  private applyAuraField(params: FXParams) {
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const { width, height } = this.canvas;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    
    // Edge detection for Aura
    this.tempCtx.clearRect(0, 0, width, height);
    for (let i = 4; i < data.length; i += 4) {
      const lum = (data[i] + data[i+1] + data[i+2])/3;
      const prevLum = (data[i-4] + data[i-3] + data[i-2])/3;
      const edge = Math.abs(lum - prevLum);
      if (edge > 30) {
        const h = (this.time * 0.2 + i * 0.0001) % 1;
        const [r, g, b] = hsvToRgb(h, 0.8, 1);
        this.tempCtx.fillStyle = `rgba(${r},${g},${b},${params.auraIntensity})`;
        this.tempCtx.fillRect((i/4)%width, Math.floor((i/4)/width), 2, 2);
      }
    }
    
    this.layerCtx.filter = `blur(${10 * params.auraFlow}px)`;
    this.layerCtx.drawImage(this.tempCanvas, 0, 0);
    this.layerCtx.filter = 'none';
    
    this.compositeLayer(params.auraBlend, params.auraMask);
  }

  private applyAnalogTape(params: FXParams) {
    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const { width, height } = this.canvas;
    
    // Chroma bleed & Shimmer
    this.layerCtx.globalAlpha = params.tapeIntensity;
    this.layerCtx.drawImage(this.canvas, params.tapeBleed * 10, 0);
    this.layerCtx.globalAlpha = 1.0;
    
    const imageData = this.layerCtx.getImageData(0, 0, width, height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * params.tapeNoise * 255;
      data[i] += noise; data[i+1] += noise; data[i+2] += noise;
    }
    this.layerCtx.putImageData(imageData, 0, 0);
    
    this.compositeLayer(params.tapeBlend, params.tapeMask);
  }

  private applyDreamSmear(params: FXParams) {
    this.feedbackCtx.globalAlpha = params.smearAmount;
    this.feedbackCtx.drawImage(this.canvas, 0, 0);
    
    this.ctx.globalAlpha = 0.5;
    this.setBlendMode(this.ctx, params.smearBlend);
    this.ctx.drawImage(this.feedbackCanvas, 0, 0);
    this.ctx.globalAlpha = 1.0;
    this.ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * Helper to composite the current layer onto the main canvas
   */
  private compositeLayer(blend: BlendMode, mask: MaskType) {
    this.setBlendMode(this.ctx, blend);
    
    if (mask !== 'none') {
      // Implement masking logic here
      // For now, source-atop as a basic alpha mask
      this.ctx.globalCompositeOperation = 'source-atop';
    }
    
    this.ctx.drawImage(this.layerCanvas, 0, 0);
    this.ctx.globalCompositeOperation = 'source-over';
  }

  private applyIntensityCeiling(globalIntensity: number) {
    if (globalIntensity >= 1.0) return;
    const { width, height } = this.canvas;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      data[i+3] *= globalIntensity;
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  getBlob(format: string): Promise<Blob> {
    return new Promise((resolve) => {
      this.canvas.toBlob((blob) => resolve(blob!), `image/${format}`);
    });
  }
}

export const fxProcessor = new FXProcessor();
