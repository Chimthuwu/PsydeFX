/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FXParams } from '../types';

/**
 * Utility to convert RGB to HSV
 */
function rgbToHsv(r: number, g: number, b: number) {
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
function hsvToRgb(h: number, s: number, v: number) {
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
  private offscreenCanvas: HTMLCanvasElement;
  private offscreenCtx: CanvasRenderingContext2D;
  private warpCanvas: HTMLCanvasElement;
  private warpCtx: CanvasRenderingContext2D;
  private prevCanvas: HTMLCanvasElement;
  private prevCtx: CanvasRenderingContext2D;
  private sourceImage: HTMLImageElement | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.ctx.imageSmoothingEnabled = true;
    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCtx = this.offscreenCanvas.getContext('2d', { willReadFrequently: true })!;
    this.offscreenCtx.imageSmoothingEnabled = true;
    this.warpCanvas = document.createElement('canvas');
    this.warpCtx = this.warpCanvas.getContext('2d')!;
    this.warpCtx.imageSmoothingEnabled = true;
    this.prevCanvas = document.createElement('canvas');
    this.prevCtx = this.prevCanvas.getContext('2d')!;
    this.prevCtx.imageSmoothingEnabled = true;
  }

  resize(width: number, height: number) {
    this.canvas.width = width;
    this.canvas.height = height;
    this.offscreenCanvas.width = width;
    this.offscreenCanvas.height = height;
    this.warpCanvas.width = width;
    this.warpCanvas.height = height;
    this.prevCanvas.width = width;
    this.prevCanvas.height = height;
  }

  setSource(img: HTMLImageElement) {
    this.sourceImage = img;
    this.resize(img.width, img.height);
  }

  private getLFOValue(shape: FXParams['lfoShape'], time: number, speed: number): number {
    const phi = time * speed * 2 * Math.PI;
    const t = (time * speed) % 1;

    switch (shape) {
      case 'triangle':
        return Math.asin(Math.sin(phi)) / (Math.PI / 2);
      case 'saw':
        return 2 * (t - Math.floor(0.5 + t));
      case 'square':
        return Math.sin(phi) >= 0 ? 1 : -1;
      case 'sh':
        // Simple hash for Sample & Hold
        const step = Math.floor(time * speed);
        const x = Math.sin(step) * 10000;
        return (x - Math.floor(x)) * 2 - 1;
      case 'sine':
      default:
        return Math.sin(phi);
    }
  }

  process(params: FXParams, time: number): HTMLCanvasElement {
    if (!this.sourceImage) return this.canvas;

    const { width, height } = this.canvas;
    const phiGlobal = time * (2 * Math.PI * params.speed);
    
    // RGB Shift LFO (using colorSpeed and lfoShape)
    const lfoVal = this.getLFOValue(params.lfoShape || 'sine', time, params.colorSpeed);
    const currHueShift = (params.hueShift / 360) * lfoVal;
    
    // Pulse LFO (also using colorSpeed for consistency with the module)
    const pulsePhi = time * params.colorSpeed * 2 * Math.PI;
    const currBlend = params.fadePulse ? 0.5 + 0.5 * Math.sin(pulsePhi - Math.PI / 2) : 1.0;

    // 1. Draw original to offscreen
    this.offscreenCtx.clearRect(0, 0, width, height);
    
    // RGB Channel Shift
    if (params.chanShift > 0) {
      this.offscreenCtx.globalCompositeOperation = 'source-over';
      // Red
      this.offscreenCtx.globalAlpha = 1;
      this.offscreenCtx.drawImage(this.sourceImage, -params.chanShift, 0, width, height);
      this.offscreenCtx.globalCompositeOperation = 'screen';
      // Blue
      this.offscreenCtx.drawImage(this.sourceImage, params.chanShift, 0, width, height);
      // Green (implicitly draws below)
      this.offscreenCtx.globalCompositeOperation = 'source-over';
      this.offscreenCtx.drawImage(this.sourceImage, 0, 0, width, height);
    } else {
      this.offscreenCtx.drawImage(this.sourceImage, 0, 0, width, height);
    }

    const imageData = this.offscreenCtx.getImageData(0, 0, width, height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i+1];
      let b = data[i+2];
      let a = data[i+3];

      // Skip processing for fully transparent pixels to preserve transparency and improve performance
      if (a === 0) continue;

      if (params.invert) {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }

      // 0. Base Image Controls (Static - Not LFO affected)
      let [h, s, v] = rgbToHsv(r, g, b);
      
      // Hue static shift
      h = (h + params.hue / 360) % 1;
      if (h < 0) h += 1;
      
      // Saturation static multiplier
      s = Math.min(1, s * params.saturation);
      
      // Brightness and Contrast
      v = v * params.brightness;
      v = (v - 0.5) * params.contrast + 0.5;
      v = Math.max(0, Math.min(1, v));

      // 1. Psychedelic Color (LFO affected)
      h = (h * params.hueMult + currHueShift) % 1;
      if (h < 0) h += 1;
      s = Math.min(1, s * params.satMult);
      v = Math.min(1, v * params.valMult);
      
      const [nr, ng, nb] = hsvToRgb(h, s, v);
      
      // 2. VHS Codec quality degradation
      let dr = nr; let dg = ng; let db = nb;
      if (params.vhsCodecQuality < 1) {
        const q = Math.max(1, Math.floor(params.vhsCodecQuality * 8));
        const step = 256 / q;
        const dither = (Math.random() - 0.5) * step * 0.3;
        dr = Math.floor((dr + dither) / step) * step;
        dg = Math.floor((dg + dither) / step) * step;
        db = Math.floor((db + dither) / step) * step;
        const noise = (Math.random() - 0.5) * (1 - params.vhsCodecQuality) * 30;
        dr += noise; dg += noise; db += noise;
      }
      
      // Blend with original optionally
      if (currBlend < 1.0) {
        data[i] = r * (1 - currBlend) + dr * currBlend;
        data[i+1] = g * (1 - currBlend) + dg * currBlend;
        data[i+2] = b * (1 - currBlend) + db * currBlend;
      } else {
        data[i] = dr;
        data[i+1] = dg;
        data[i+2] = db;
      }
      
      // Preserve original alpha
      data[i+3] = a;
    }

    this.ctx.putImageData(imageData, 0, 0);

    // 3. Spatial Warp (Ripple / Bulge)
    if (params.warpType !== 'none') {
      this.warpCtx.clearRect(0, 0, width, height);
      this.warpCtx.drawImage(this.canvas, 0, 0);
      this.ctx.clearRect(0, 0, width, height);
      
      if (params.warpType === 'ripple') {
        const step = Math.max(1, Math.floor(height / 200)); 
        for (let y = 0; y < height; y += step) {
          const xOffset = Math.sin(y / 40 + phiGlobal * 2) * params.warpIntensity;
          this.ctx.drawImage(this.warpCanvas, 0, y, width, step, xOffset, y, width, step);
        }
      } else if (params.warpType === 'bulge') {
         const centerX = width / 2;
         const centerY = height / 2;
         const step = Math.max(2, Math.floor(height / 100));
         for (let y = 0; y < height; y += step) {
            const distY = Math.abs(y - centerY) / centerY;
            const bulge = Math.cos(distY * Math.PI / 2) * (params.warpIntensity / 100) * Math.sin(phiGlobal);
            const scale = 1 + bulge;
            const drawWidth = width * scale;
            const xPos = (width - drawWidth) / 2;
            this.ctx.drawImage(this.warpCanvas, 0, y, width, step, xPos, y, drawWidth, step);
         }
      }
    }

    // 4. Analog Glitch
    if (params.glitchAmount > 0) {
      // Copy current frame to warpCanvas
      this.warpCtx.clearRect(0, 0, width, height);
      this.warpCtx.drawImage(this.canvas, 0, 0);
      
      const glitchTime = time * (params.glitchSpeed + 0.1) * 25.0; // Much faster base drift
      const numTears = 2 + Math.floor(params.glitchAmount * 6); // More potential tears
      
      for (let i = 0; i < numTears; i++) {
         const phase = i * 1.618; // Golden ratio for better distribution
         const drift = (Math.sin(glitchTime * 0.15 + phase) + Math.cos(glitchTime * 0.08 - phase)) * 0.5 + 0.5;
         
         const tearY = drift * height;
         const tearHeight = params.glitchSize * height * (0.1 + Math.max(0, Math.sin(glitchTime * 0.4 + phase)) * 0.3); 
         
         // Threshold to activate tear - skewed to be more active as amount increases
         const threshold = 1.2 - (params.glitchAmount * 1.8);
         const active = Math.sin(glitchTime * 1.2 + phase * 2.5) > threshold;
         
         if (active) {
            // Broad horizontal shift
            const shiftX = Math.sin(glitchTime * 2.0 + phase) * params.glitchAmount * width * 0.2;
            
            this.ctx.drawImage(this.warpCanvas, 
               0, tearY, width, tearHeight, 
               shiftX, tearY, width, tearHeight);
            
            // Smear logic
            if (Math.abs(shiftX) > 1) {
              this.ctx.globalAlpha = 0.3;
              if (shiftX > 0) {
                this.ctx.drawImage(this.warpCanvas, 0, tearY, 2, tearHeight, 0, tearY, shiftX, tearHeight);
              } else {
                this.ctx.drawImage(this.warpCanvas, width - 2, tearY, 2, tearHeight, width + shiftX, tearY, -shiftX, tearHeight);
              }
              this.ctx.globalAlpha = 1.0;
            }
         }
      }
      
      // Vertical rolling jitter
      const rollThreshold = (1.1 - (params.glitchAmount * 0.9)) / (params.glitchRollAmount + 0.01);
      const rollActive = Math.sin(glitchTime * (0.5 * params.glitchRollSpeed)) > rollThreshold;
      if (rollActive && params.glitchRollAmount > 0) {
          const rollShift = Math.sin(glitchTime * (4.0 * params.glitchRollSpeed)) * params.glitchAmount * params.glitchRollAmount * height * 0.08; // Substantial displacement
          
          this.warpCtx.clearRect(0, 0, width, height);
          this.warpCtx.drawImage(this.canvas, 0, 0);
          this.ctx.clearRect(0, 0, width, height);

          this.ctx.drawImage(this.warpCanvas, 0, rollShift, width, height);
          if (rollShift > 0) {
             this.ctx.drawImage(this.warpCanvas, 0, height - rollShift, width, rollShift, 0, 0, width, rollShift);
          } else if (rollShift < 0) {
             this.ctx.drawImage(this.warpCanvas, 0, 0, width, -rollShift, 0, height + rollShift, width, -rollShift);
          }
      }
    }

    // 5. Bleed (Temporal feedback)
    if (params.bleedIntensity > 0) {
      this.ctx.globalAlpha = params.bleedIntensity;
      this.ctx.globalCompositeOperation = 'screen';
      this.ctx.drawImage(this.prevCanvas, 0, 0);
      this.ctx.globalAlpha = 1.0;
      this.ctx.globalCompositeOperation = 'source-over';
    }

    // 6. CRT Scanlines (Post-process)
    if (params.vhsCodecQuality < 0.8) {
       this.ctx.globalCompositeOperation = 'source-atop';
       this.ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
       for (let y = 0; y < height; y += 4) {
          this.ctx.fillRect(0, y, width, 1);
       }
       this.ctx.globalCompositeOperation = 'source-over';
    }

    // Save for next frame
    this.prevCtx.clearRect(0, 0, width, height);
    this.prevCtx.drawImage(this.canvas, 0, 0);

    return this.canvas;
  }

  getBlob(format: string): Promise<Blob> {
    return new Promise((resolve) => {
      this.canvas.toBlob((blob) => resolve(blob!), `image/${format}`);
    });
  }
}

export const fxProcessor = new FXProcessor();
