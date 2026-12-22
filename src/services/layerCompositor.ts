import { FXProcessor } from './fxEngine';
import type { FXParams } from '../types';

export interface ArtworkLayer {
  id: string;
  name: string;
  source: HTMLImageElement;
  visible: boolean;
  opacity: number;
  params: FXParams;
}

export class LayerCompositor {
  private canvas = document.createElement('canvas');
  private processors = new Map<string, FXProcessor>();
  constructor(private layers: ArtworkLayer[]) {}
  setLayers(layers: ArtworkLayer[]) {
    this.layers = layers;
    for (const id of this.processors.keys()) {
      if (!layers.some(layer => layer.id === id)) this.processors.delete(id);
    }
  }
  process(_params: FXParams, time: number): HTMLCanvasElement {
    const width = Math.max(1, ...this.layers.map(l => l.source.naturalWidth));
    const height = Math.max(1, ...this.layers.map(l => l.source.naturalHeight));
    const scale = Math.min(1, 1200 / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    const ctx = this.canvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    for (const layer of this.layers) {
      if (!layer.visible) continue;
      let processor = this.processors.get(layer.id);
      if (!processor) {
        processor = new FXProcessor();
        processor.setSource(layer.source);
        this.processors.set(layer.id, processor);
      }
      const frame = processor.process(layer.params, time);
      ctx.globalAlpha = layer.opacity;
      ctx.drawImage(frame, 0, 0, layer.source.naturalWidth * scale, layer.source.naturalHeight * scale);
    }
    ctx.globalAlpha = 1;
    return this.canvas;
  }
}
