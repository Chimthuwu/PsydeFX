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
 * LFO Helper
 */
function getLFO(shape: string, time: number, freq: number) {
    const t = (time * freq) % 1;
    switch (shape) {
        case 'triangle': return Math.abs(t * 2 - 1) * 2 - 1;
        case 'saw': return t * 2 - 1;
        case 'square': return t < 0.5 ? 1 : -1;
        case 'sh': return Math.sin(Math.floor(time * freq) * 1000); // Rough sample & hold
        default: return Math.sin(t * Math.PI * 2);
    }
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
      if (c.width !== width) c.width = width;
      if (c.height !== height) c.height = height;
    });
  }

  setSource(img: HTMLImageElement) {
    this.sourceImage = img;
    this.resize(img.width, img.height);
  }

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

  process(params: FXParams, time: number): HTMLCanvasElement {
    if (!this.sourceImage) return this.canvas;
    this.time = time;
    const { width, height } = this.canvas;

    // 1. Initial State: Draw source
    this.tempCtx.clearRect(0, 0, width, height);
    this.tempCtx.drawImage(this.sourceImage, 0, 0, width, height);
    
    // 2. Optimized Pixel Pipeline (Consolidated into minimal passes)
    this.applyUnifiedPixelPipeline(params);

    // 3. Effects that require separate passes (Bloom, Halation, Feedback)
    if (params.bloomEnable) this.applySpectralBloom(params);
    if (params.halationEnable) this.applyRGBHalation(params);
    if (params.smearEnable) this.applyDreamSmear(params);

    return this.canvas;
  }

  private applyUnifiedPixelPipeline(params: FXParams) {
    const { width, height } = this.canvas;
    const sourceData = this.tempCtx.getImageData(0, 0, width, height);
    const targetData = this.ctx.createImageData(width, height);
    const src = sourceData.data;
    const dst = targetData.data;

    const [kr, kg, kb] = hexToRgb(params.bgKeyColor);
    const palette = GRADIENTS[params.gradientPalette] || GRADIENTS.magma;
    
    // --- Pre-calculate Global Modulation ---
    const lfoValue = getLFO(params.lfoShape, this.time, params.colorSpeed);
    const totalHueShift = (params.hue / 360) + (lfoValue * params.hueShift / 360);
    const pulseAlpha = params.fadePulse ? (Math.sin(this.time * 2) * 0.5 + 0.5) : 1.0;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        
        // --- 1. Warp / Refraction (Liquify) ---
        let sx = x;
        let sy = y;
        
        if (params.refractEnable) {
          sx += Math.sin(y * 0.01 * params.refractFlowScale + this.time * params.refractSpeed) * params.refractIntensity * 30;
          sy += Math.cos(x * 0.01 * params.refractFlowScale + this.time * params.refractSpeed) * params.refractIntensity * 30;
        }
        
        if (params.warpType === 'ripple') {
          sx += Math.sin(y * 0.05 + this.time * params.speed) * params.warpIntensity;
        } else if (params.warpType === 'bulge') {
          const dx = x - width / 2;
          const dy = y - height / 2;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const force = Math.sin(dist * 0.01 - this.time * params.speed) * params.warpIntensity;
          sx += (dx / Math.max(1, dist)) * force;
          sy += (dy / Math.max(1, dist)) * force;
        }

        if (params.asmKaleidoEnable && params.asmKaleidoAmount > 0) {
          const dx = sx - width / 2;
          const dy = sy - height / 2;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const angle = Math.atan2(dy, dx);
          const newDist = Math.sqrt(dist) * (params.asmKaleidoAmount / 20.0);
          sx = width / 2 + newDist * Math.cos(angle);
          sy = height / 2 + newDist * Math.sin(angle);
          sx = ((sx % width) + width) % width;
          sy = ((sy % height) + height) % height;
        }

        // Clamp source coordinates
        sx = Math.max(0, Math.min(width - 1, sx));
        sy = Math.max(0, Math.min(height - 1, sy));
        const sIdx = (Math.floor(sy) * width + Math.floor(sx)) * 4;

        let r = src[sIdx];
        let g = src[sIdx+1];
        let b = src[sIdx+2];
        let a = src[sIdx+3];

        if (params.asmChanShiftEnable && params.asmChanShiftAmount > 0) {
             const shift = Math.floor(params.asmChanShiftAmount / 5);
             const sx_r = Math.floor(((sx - shift) % width) + width) % width;
             const sy_b = Math.floor(((sy + shift) % height) + height) % height;
             r = src[(Math.floor(sy) * width + sx_r) * 4];
             b = src[(sy_b * width + Math.floor(sx)) * 4];
        }

        if (a === 0) continue;

        // --- 2. Background Removal ---
        if (params.bgRemoveEnable) {
          const d = Math.sqrt(Math.pow(r - kr, 2) + Math.pow(g - kg, 2) + Math.pow(b - kb, 2)) / 441.67;
          const alpha = Math.max(0, Math.min(1, (d - params.bgThreshold) / Math.max(0.0001, params.bgSmoothing)));
          a *= alpha;
        }

        if (a === 0) continue;

        // --- 3. Base Controls & Colour Shift ---
        let [h, s, v] = rgbToHsv(r, g, b);
        h = (h + totalHueShift + 1) % 1;
        s = Math.max(0, Math.min(1, s * params.saturation));
        v = v * params.brightness;
        v = (v - 0.5) * params.contrast + 0.5;
        v = Math.max(0, Math.min(1, v));
        [r, g, b] = hsvToRgb(h, s, v);

        if (params.asmHueRedEnable && params.asmHueRedAmount > 0) {
            let [h_r, s_r, v_r] = rgbToHsv(r, g, b);
            h_r = (h_r + (r / 255.0) * (params.asmHueRedAmount / 25.0)) % 1;
            [r, g, b] = hsvToRgb(h_r, s_r, v_r);
        }

        if (params.asmChanMultEnable && params.asmChanMultAmount > 0) {
            const rm = (r ^ g ^ g) % 256;
            const gm = (r ^ g) % 256;
            r = (r ^ rm) % 256;
            g = (g ^ gm) % 256;
        }

        if (params.asmRGBTricksEnable && params.asmRGBTricksAmount > 0) {
            const mod = Math.floor(params.asmRGBTricksAmount / 2);
            const new_r = (g ^ b) + mod;
            const new_g = (r ^ b) + mod;
            const new_b = (r ^ g) + mod;
            r = Math.min(255, Math.max(0, new_r));
            g = Math.min(255, Math.max(0, new_g));
            b = Math.min(255, Math.max(0, new_b));
        }

        if (params.invert) {
          r = 255 - r; g = 255 - g; b = 255 - b;
        }

        // --- 4. Gradient Map ---
        if (params.gradientEnable) {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const [gr, gg, gb] = getGradientColor(lum, palette);
          r = gr; g = gg; b = gb;
        }

        // --- 5. Pearlescent ---
        if (params.pearlEnable) {
            const angle = (Math.atan2(y - height/2, x - width/2) / Math.PI + 1) / 2;
            const phue = (angle + this.time * 0.1) % 1;
            const [pr, pg, pb] = hsvToRgb(phue, 0.4, 1);
            r = Math.round(r * (1 - params.pearlIntensity) + pr * params.pearlIntensity);
            g = Math.round(g * (1 - params.pearlIntensity) + pg * params.pearlIntensity);
            b = Math.round(b * (1 - params.pearlIntensity) + pb * params.pearlIntensity);
        }

        // --- 6. VHS Codec & Noise ---
        if (params.vhsCodecQuality < 1) {
          const q = Math.max(1, Math.floor(params.vhsCodecQuality * 16));
          const step = 256 / q;
          r = Math.floor(r / step) * step;
          g = Math.floor(g / step) * step;
          b = Math.floor(b / step) * step;
        }

        const noiseAmount = params.noiseIntensity + (params.tapeEnable ? params.tapeNoise : 0);
        if (noiseAmount > 0) {
          const noise = (Math.random() - 0.5) * noiseAmount * 255;
          r += noise; g += noise; b += noise;
        }

        // --- 7. Legacy Kirlian ---
        if (params.kirlianIntensity > 0 && idx > 4) {
          const diff = Math.abs(r - dst[idx-4]);
          if (diff > 20) {
            const aura = diff * params.kirlianIntensity;
            r = Math.min(255, r + aura);
          }
        }

        dst[idx] = r;
        dst[idx+1] = g;
        dst[idx+2] = b;
        dst[idx+3] = a * params.globalIntensity * pulseAlpha;
      }
    }

    this.ctx.putImageData(targetData, 0, 0);

    // --- 8. Displacements & Layers (Fast drawImage calls) ---
    if (params.chanShift > 0 || params.tapeEnable) {
      const shift = params.chanShift + (params.tapeEnable ? params.tapeBleed * 10 : 0);
      this.layerCtx.clearRect(0, 0, width, height);
      this.layerCtx.globalCompositeOperation = 'screen';
      this.layerCtx.drawImage(this.canvas, shift, 0);
      this.layerCtx.drawImage(this.canvas, -shift, 0);
      this.layerCtx.globalCompositeOperation = 'source-over';
      this.ctx.drawImage(this.layerCanvas, 0, 0);
    }
    
    if (params.glitchAmount > 0 && Math.random() > 0.9) {
      const gy = Math.random() * height;
      const gh = Math.random() * 50 * params.glitchSize;
      const gx = (Math.random() - 0.5) * 100 * params.glitchAmount;
      this.ctx.drawImage(this.canvas, 0, gy, width, gh, gx, gy, width, gh);
    }
    
    if (params.auraEnable) {
      this.applyAuraField(params);
    }
  }

  private applySpectralBloom(params: FXParams) {
    this.tempCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.tempCtx.drawImage(this.canvas, 0, 0);
    const imageData = this.tempCtx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      if (lum < params.bloomThreshold) {
        data[i + 3] = 0;
      } else {
        const factor = (lum - params.bloomThreshold) / Math.max(0.0001, (1 - params.bloomThreshold));
        data[i + 3] *= factor * params.bloomIntensity;
      }
    }
    this.tempCtx.putImageData(imageData, 0, 0);

    this.layerCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.layerCtx.filter = `blur(${params.bloomRadius}px)`;
    this.layerCtx.drawImage(this.tempCanvas, 0, 0);
    this.layerCtx.filter = 'none';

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
       data[i] *= params.halationIntensity * 2;
       data[i+1] *= params.halationIntensity * 0.5;
       data[i+2] *= params.halationIntensity * 0.2;
    }
    this.layerCtx.putImageData(imageData, 0, 0);
    this.compositeLayer(params.halationBlend, params.halationMask);
  }

  private applyAuraField(params: FXParams) {
    this.tempCtx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const { width, height } = this.canvas;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    
    const auraData = this.tempCtx.createImageData(width, height);
    const ad = auraData.data;

    for (let i = 4; i < data.length; i += 4) {
      if (data[i+3] === 0) continue;
      const diff = Math.abs(data[i] - data[i-4]) + Math.abs(data[i+1] - data[i-3]) + Math.abs(data[i+2] - data[i-2]);
      if (diff > 50) {
        const h = (this.time * 0.2 + i * 0.0001) % 1;
        const [r, g, b] = hsvToRgb(h, 0.8, 1);
        ad[i] = r; ad[i+1] = g; ad[i+2] = b; ad[i+3] = 255 * params.auraIntensity;
      }
    }
    this.tempCtx.putImageData(auraData, 0, 0);
    
    this.layerCtx.clearRect(0, 0, width, height);
    this.layerCtx.filter = `blur(${10 * params.auraFlow}px)`;
    this.layerCtx.drawImage(this.tempCanvas, 0, 0);
    this.layerCtx.filter = 'none';
    
    this.compositeLayer(params.auraBlend, params.auraMask);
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

  private compositeLayer(blend: BlendMode, mask: MaskType) {
    this.setBlendMode(this.ctx, blend);
    if (mask !== 'none') {
      this.ctx.globalCompositeOperation = 'source-atop';
    }
    this.ctx.drawImage(this.layerCanvas, 0, 0);
    this.ctx.globalCompositeOperation = 'source-over';
  }

  getBlob(format: string): Promise<Blob> {
    return new Promise((resolve) => {
      this.canvas.toBlob((blob) => resolve(blob!), `image/${format}`);
    });
  }
}

export const fxProcessor = new FXProcessor();
