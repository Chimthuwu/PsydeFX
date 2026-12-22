/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { ExportSettings } from './types';
import { FXProcessor } from './services/fxEngine';
import { FXParams } from './types';

export class VideoExportService {
  private ffmpeg: FFmpeg | null = null;
  private isLoaded = false;

  async load() {
    if (this.isLoaded) return;
    this.ffmpeg = new FFmpeg();
    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
    await this.ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });
    this.isLoaded = true;
  }

  async export(
    processor: Pick<FXProcessor, 'process'>,
    params: FXParams,
    settings: ExportSettings,
    onProgress: (progress: number) => void,
    signal?: AbortSignal
  ): Promise<Blob> {
    if (!this.ffmpeg) throw new Error('FFmpeg not loaded');
    
    if (signal?.aborted) throw new Error('Export aborted');

    onProgress(0.01);
    
    const totalFrames = Math.floor(settings.duration * settings.fps);
    const frameNames: string[] = [];

    // 1. Generate frames
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) {
        // Cleanup intermediate frames before throwing
        for (const name of frameNames) {
          try { await this.ffmpeg.deleteFile(name); } catch(e) {}
        }
        throw new Error('Export aborted');
      }
      
      const t = i / totalFrames;
      const canvas = processor.process(params, t * settings.duration);
      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
      const frameName = `frame_${i.toString().padStart(5, '0')}.png`;
      await this.ffmpeg.writeFile(frameName, await fetchFile(blob));
      frameNames.push(frameName);
      onProgress(0.1 + (i / totalFrames) * 0.7);
    }

    // 2. Encode
    const outputName = `output.${settings.format}`;
    const scaleFilter = settings.scale && settings.scale !== 1 
      ? `scale=iw*${settings.scale}:-1` 
      : null;
    
    if (settings.format === 'gif') {
      // Optimized GIF generation with configurable palette and dithering
      const maxColors = settings.gifColors || 256;
      const dither = settings.gifDither || 'sierra2';
      
      const paletteFilters = [
        scaleFilter,
        `palettegen=reserve_transparent=1:max_colors=${maxColors}`
      ].filter(Boolean).join(',');

      await this.ffmpeg.exec([
        '-i', 'frame_%05d.png',
        '-vf', paletteFilters,
        'palette.png'
      ]);

      const useFilters = [
        scaleFilter,
        `paletteuse=alpha_threshold=128:dither=${dither}`
      ].filter(Boolean).join(',');

      await this.ffmpeg.exec([
        '-framerate', settings.fps.toString(),
        '-i', 'frame_%05d.png',
        '-i', 'palette.png',
        '-lavfi', useFilters,
        outputName
      ]);
      await this.ffmpeg.deleteFile('palette.png');
    } else {
      const outputArgs = settings.format === 'mp4' 
        ? ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', settings.quality.toString()]
        : [];
      
      const filters = scaleFilter ? ['-vf', scaleFilter] : [];

      await this.ffmpeg.exec([
        '-framerate', settings.fps.toString(),
        '-i', 'frame_%05d.png',
        ...filters,
        ...outputArgs,
        outputName
      ]);
    }

    const data = await this.ffmpeg.readFile(outputName);
    onProgress(1);

    // Cleanup
    for (const name of frameNames) {
      await this.ffmpeg.deleteFile(name);
    }
    await this.ffmpeg.deleteFile(outputName);

    return new Blob([(data as Uint8Array).buffer], { type: settings.format === 'gif' ? 'image/gif' : 'video/mp4' });
  }
}

export const videoExportService = new VideoExportService();
