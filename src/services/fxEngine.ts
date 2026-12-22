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
export function evaluateAutomation(params: FXParams, time: number): FXParams {
  const result = { ...params };
  for (const [key, auto] of Object.entries(params.automations || {})) {
    const k = key as keyof FXParams;
    const base = params[k] ?? ({blurRadius:0,pixelSize:1,solarize:0,posterize:0,redGain:1,greenGain:1,blueGain:1,layerAlpha:1} as Record<string,number>)[key];
    if (typeof base !== 'number') continue;
    const value = base + getLFO(auto.type, time, auto.speed) * auto.depth;
    Object.assign(result, { [key]: key === 'hue' ? ((value % 360) + 360) % 360 : value });
  }
  return result;
}

export class FXProcessor {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private layerCanvas: HTMLCanvasElement;
  private layerCtx: CanvasRenderingContext2D;
  private tempCanvas: HTMLCanvasElement;
  private tempCtx: CanvasRenderingContext2D;
  private feedbackCanvas: HTMLCanvasElement;
  private feedbackCtx: CanvasRenderingContext2D;
  private prevFrameCanvas: HTMLCanvasElement;
  private prevFrameCtx: CanvasRenderingContext2D;
  private sourceImage: HTMLImageElement | HTMLVideoElement | null = null;
  private time = 0;
  private currentScale = 1.0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    
    this.layerCanvas = document.createElement('canvas');
    this.layerCtx = this.layerCanvas.getContext('2d', { willReadFrequently: true })!;
    
    this.tempCanvas = document.createElement('canvas');
    this.tempCtx = this.tempCanvas.getContext('2d', { willReadFrequently: true })!;
    
    this.feedbackCanvas = document.createElement('canvas');
    this.feedbackCtx = this.feedbackCanvas.getContext('2d', { willReadFrequently: true })!;
    
    this.prevFrameCanvas = document.createElement('canvas');
    this.prevFrameCtx = this.prevFrameCanvas.getContext('2d', { willReadFrequently: true })!;
  }

  resize(width: number, height: number) {
    [this.canvas, this.layerCanvas, this.tempCanvas, this.feedbackCanvas, this.prevFrameCanvas].forEach(c => {
      if (c.width !== width) c.width = width;
      if (c.height !== height) c.height = height;
    });
  }

  setSource(img: HTMLImageElement | HTMLVideoElement) {
    this.sourceImage = img;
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
    params = evaluateAutomation(params, time);
    
    // Scale optimization
    const targetScale = params.renderScale || 1.0;
    const baseW = 'videoWidth' in this.sourceImage ? this.sourceImage.videoWidth : this.sourceImage.width;
    const baseH = 'videoHeight' in this.sourceImage ? this.sourceImage.videoHeight : this.sourceImage.height;
    // Bound the max resolution based on scale
    const MAX_DIM = 1200;
    let w = baseW;
    let h = baseH;
    if (w > MAX_DIM || h > MAX_DIM) {
        const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
        w = Math.floor(w * ratio);
        h = Math.floor(h * ratio);
    }
    w = Math.max(1, Math.floor(w * targetScale));
    h = Math.max(1, Math.floor(h * targetScale));

    if (this.canvas.width !== w || this.canvas.height !== h) {
       this.resize(w, h);
       this.currentScale = targetScale;
    }

    const { width, height } = this.canvas;

    // Initial State: Draw source
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.globalAlpha = 1.0;
    this.ctx.clearRect(0, 0, width, height);
    this.ctx.drawImage(this.sourceImage, 0, 0, width, height);
    
    // Process Effects in Order
    const order = params.effectOrder || [];
    for (const effect of order) {
        switch(effect) {
            case 'bgRemove': if (params.bgRemoveEnable) this.applyBgRemove(params); break;
            case 'warp': this.applyWarp(params); break;
            case 'color': this.applyColor(params); break;
            case 'gradient': if (params.gradientEnable) this.applyGradient(params); break;
            case 'pearl': if (params.pearlEnable) this.applyPearl(params); break;
            case 'vhs': this.applyVHS(params); break;
            case 'bloom': if (params.bloomEnable) this.applySpectralBloom(params); break;
            case 'halation': if (params.halationEnable) this.applyRGBHalation(params); break;
            case 'aura': if (params.auraEnable) this.applyAuraField(params); break;
            case 'smear': if (params.smearEnable) this.applyDreamSmear(params); break;
            case 'displace': this.applyDisplace(params); break;
        }
    }

    this.applyExtraFX(params);
    // Apply global intensity/pulse at the very end
    if (params.fadePulse || params.globalIntensity !== 1.0 || (params.layerAlpha ?? 1) !== 1) {
        const pulseAlpha = params.fadePulse ? (Math.sin(this.time * 2) * 0.5 + 0.5) : 1.0;
        const finalAlpha = Math.max(0, Math.min(1, params.globalIntensity * pulseAlpha * (params.layerAlpha ?? 1)));
        if (finalAlpha !== 1.0) {
            this.tempCtx.clearRect(0, 0, width, height);
            this.tempCtx.drawImage(this.canvas, 0, 0);
            this.ctx.clearRect(0, 0, width, height);
            this.ctx.globalAlpha = finalAlpha;
            this.ctx.drawImage(this.tempCanvas, 0, 0);
            this.ctx.globalAlpha = 1.0;
        }
    }

    // Temporal Bleed
    if (params.bleedIntensity > 0) {
      this.tempCtx.clearRect(0, 0, width, height);
      this.tempCtx.drawImage(this.canvas, 0, 0);
      
      this.ctx.globalAlpha = params.bleedIntensity;
      this.ctx.drawImage(this.prevFrameCanvas, 0, 0);
      this.ctx.globalAlpha = 1.0;
      
      // Update prev frame with the blent result
      this.prevFrameCtx.clearRect(0, 0, width, height);
      this.prevFrameCtx.drawImage(this.canvas, 0, 0);
    } else {
      this.prevFrameCtx.clearRect(0, 0, width, height);
      this.prevFrameCtx.drawImage(this.canvas, 0, 0);
    }

    return this.canvas;
  }

  private applyExtraFX(p: FXParams) {
    const {width:w,height:h} = this.canvas;
    const clamp = (v:number,min:number,max:number) => Math.max(min,Math.min(max,v));
    const pixel = Math.round(clamp(p.pixelSize ?? 1,1,64));
    const blur = clamp(p.blurRadius ?? 0,0,30);
    if (pixel > 1 || blur > 0) {
      this.tempCtx.clearRect(0,0,w,h);
      this.tempCtx.drawImage(this.canvas,0,0);
      this.ctx.save();
      this.ctx.clearRect(0,0,w,h);
      if (pixel > 1) {
        const sw=Math.max(1,Math.ceil(w/pixel)), sh=Math.max(1,Math.ceil(h/pixel));
        this.layerCtx.clearRect(0,0,w,h);
        this.layerCtx.drawImage(this.tempCanvas,0,0,sw,sh);
        this.ctx.imageSmoothingEnabled=false;
        this.ctx.filter=blur>0 ? 'blur('+blur+'px)' : 'none';
        this.ctx.drawImage(this.layerCanvas,0,0,sw,sh,0,0,w,h);
      } else {
        this.ctx.filter='blur('+blur+'px)';
        this.ctx.drawImage(this.tempCanvas,0,0);
      }
      this.ctx.restore();
    }
    const solar=clamp(p.solarize ?? 0,0,1), levels=Math.round(clamp(p.posterize ?? 0,0,32));
    const gains=[p.redGain ?? 1,p.greenGain ?? 1,p.blueGain ?? 1].map(v=>clamp(v,0,2));
    if (!solar && levels<2 && gains.every(v=>v===1)) return;
    const img=this.ctx.getImageData(0,0,w,h), d=img.data;
    for(let i=0;i<d.length;i+=4) {
      if (!d[i+3]) continue;
      for(let c=0;c<3;c++) {
        let v=clamp(d[i+c]*gains[c],0,255);
        if(solar && v>255*(1-solar)) v=255-v;
        if(levels>=2) v=Math.round(v*(levels-1)/255)*255/(levels-1);
        d[i+c]=v;
      }
    }
    this.ctx.putImageData(img,0,0);
  }

  // --- Modular Passes ---

  private applyBgRemove(params: FXParams) {
    const { width, height } = this.canvas;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const [kr, kg, kb] = hexToRgb(params.bgKeyColor);
    const [kh, ks, kv] = rgbToHsv(kr, kg, kb);

    for (let i = 0; i < data.length; i += 4) {
      if (data[i+3] === 0) continue;
      const [h, s, v] = rgbToHsv(data[i], data[i+1], data[i+2]);
      
      let hueDiff = Math.abs(h - kh);
      if (hueDiff > 0.5) hueDiff = 1.0 - hueDiff;
      const satDiff = Math.abs(s - ks);
      
      const d = Math.sqrt(hueDiff * hueDiff * 4.0 + satDiff * satDiff);
      
      const alpha = Math.max(0, Math.min(1, (d - params.bgThreshold) / Math.max(0.0001, params.bgSmoothing)));
      data[i+3] *= alpha;
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  private applyWarp(params: FXParams) {
    if (!params.refractEnable && params.warpType === 'none' && (!params.asmKaleidoEnable || params.asmKaleidoAmount <= 0)) return;
    
    const { width, height } = this.canvas;
    this.tempCtx.clearRect(0, 0, width, height);
    this.tempCtx.drawImage(this.canvas, 0, 0);
    const srcData = this.tempCtx.getImageData(0, 0, width, height).data;
    const tgtData = this.ctx.createImageData(width, height);
    const dst = tgtData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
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

        sx = Math.max(0, Math.min(width - 1, sx));
        sy = Math.max(0, Math.min(height - 1, sy));
        
        const sIdx = (Math.floor(sy) * width + Math.floor(sx)) * 4;
        const dIdx = (y * width + x) * 4;
        
        dst[dIdx] = srcData[sIdx];
        dst[dIdx+1] = srcData[sIdx+1];
        dst[dIdx+2] = srcData[sIdx+2];
        dst[dIdx+3] = srcData[sIdx+3];
      }
    }
    this.ctx.putImageData(tgtData, 0, 0);
  }

  private applyColor(params: FXParams) {
    const lfoValue = getLFO(params.lfoShape, this.time, params.colorSpeed);
    const totalHueShift = (params.hue / 360) + (lfoValue * params.hueShift / 360);
    
    if (totalHueShift === 0 && params.saturation === 1 && params.brightness === 1 && params.contrast === 1 && !params.invert && !params.asmHueRedEnable && !params.asmChanMultEnable && !params.asmRGBTricksEnable) {
        return;
    }

    const { width, height } = this.canvas;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i+3] === 0) continue;
      
      let r = data[i], g = data[i+1], b = data[i+2];

      let [h, s, v] = rgbToHsv(r, g, b);
      h = ((h + totalHueShift) % 1 + 1) % 1;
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

      data[i] = r; data[i+1] = g; data[i+2] = b;
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  private applyGradient(params: FXParams) {
    const { width, height } = this.canvas;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const palette = GRADIENTS[params.gradientPalette] || GRADIENTS.magma;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i+3] === 0) continue;
      const lum = (0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2]) / 255;
      const [gr, gg, gb] = getGradientColor(lum, palette);
      data[i] = gr; data[i+1] = gg; data[i+2] = gb;
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  private applyPearl(params: FXParams) {
    const { width, height } = this.canvas;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i+3] === 0) continue;
        
        const lum = (0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2]) / 255;
        
        // Base radial angle for iridescence
        const angle = (Math.atan2(y - height/2, x - width/2) / Math.PI + 1) / 2;
        
        // pearlChrome mixes luma-based hue shifting into the radial hue
        const phue = (angle * (1 - params.pearlChrome) + lum * (params.pearlChrome * 3) + this.time * 0.2) % 1;
        
        // For chrome, we want non-linear metallic reflections (sine wave mapping on luma)
        let v = lum;
        if (params.pearlChrome > 0) {
            // Creates dark bands in midtones to simulate metallic reflection
            const reflection = Math.sin(lum * Math.PI * (1 + params.pearlChrome) - Math.PI / 2) * 0.5 + 0.5;
            v = lum * (1 - params.pearlChrome) + reflection * params.pearlChrome;
        }

        // Increase saturation as it gets more chrome
        const sat = 0.4 + params.pearlChrome * 0.6;
        
        // hsvToRgb expects v in 0..1, which it is, but it returns 0..255
        const [pr, pg, pb] = hsvToRgb(phue, sat, v);
        
        data[i] = Math.round(data[i] * (1 - params.pearlIntensity) + pr * params.pearlIntensity);
        data[i+1] = Math.round(data[i+1] * (1 - params.pearlIntensity) + pg * params.pearlIntensity);
        data[i+2] = Math.round(data[i+2] * (1 - params.pearlIntensity) + pb * params.pearlIntensity);
      }
    }
    this.ctx.putImageData(imageData, 0, 0);
  }

  private applyVHS(params: FXParams) {
    const noiseAmount = params.noiseIntensity + (params.tapeEnable ? params.tapeNoise : 0);
    if (params.vhsCodecQuality >= 1 && noiseAmount <= 0) return;

    const { width, height } = this.canvas;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    const q = Math.max(1, Math.floor(params.vhsCodecQuality * 16));
    const step = 256 / q;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i+3] === 0) continue;
      
      let r = data[i], g = data[i+1], b = data[i+2];

      if (params.vhsCodecQuality < 1) {
        r = Math.floor(r / step) * step;
        g = Math.floor(g / step) * step;
        b = Math.floor(b / step) * step;
      }

      if (noiseAmount > 0) {
        const noise = (Math.random() - 0.5) * noiseAmount * 255;
        r = Math.max(0, Math.min(255, r + noise));
        g = Math.max(0, Math.min(255, g + noise));
        b = Math.max(0, Math.min(255, b + noise));
      }

      data[i] = r; data[i+1] = g; data[i+2] = b;
    }
    this.ctx.putImageData(imageData, 0, 0);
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
       data[i] = Math.min(255, data[i] + data[i] * params.halationIntensity * 2);
       data[i+1] = Math.min(255, data[i+1] + data[i+1] * params.halationIntensity * 0.5);
       data[i+2] = Math.min(255, data[i+2] + data[i+2] * params.halationIntensity * 0.2);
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

  private applyDisplace(params: FXParams) {
    const { width, height } = this.canvas;
    let didDisplace = false;

    if (params.chanShift > 0 || params.tapeEnable || (params.asmChanShiftEnable && params.asmChanShiftAmount > 0)) {
      let baseShift = params.chanShift;
      if (baseShift > 0) {
        // Modulate slightly based on time so it feels alive
        baseShift += Math.sin(this.time * 3) * (baseShift * 0.15);
      }
      const shift = baseShift + (params.tapeEnable ? params.tapeBleed * 10 : 0) + (params.asmChanShiftEnable ? params.asmChanShiftAmount : 0);
      
      this.layerCtx.clearRect(0, 0, width, height);
      this.layerCtx.globalCompositeOperation = 'screen';
      this.layerCtx.drawImage(this.canvas, shift, 0);
      this.layerCtx.drawImage(this.canvas, -shift, 0);
      this.layerCtx.globalCompositeOperation = 'source-over';
      this.ctx.drawImage(this.layerCanvas, 0, 0);
      didDisplace = true;
    }
    
    if (params.glitchAmount > 0 && Math.random() > 0.9) {
      const gy = Math.random() * height;
      const gh = Math.random() * 50 * params.glitchSize;
      const gx = (Math.random() - 0.5) * 100 * params.glitchAmount;
      this.ctx.drawImage(this.canvas, 0, gy, width, gh, gx, gy, width, gh);
      didDisplace = true;
    }

    if (params.kirlianIntensity > 0) {
        const imageData = this.ctx.getImageData(0, 0, width, height);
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
