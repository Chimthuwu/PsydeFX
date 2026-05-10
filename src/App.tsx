/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Upload, 
  Settings2, 
  Download, 
  Play, 
  Pause, 
  RefreshCcw, 
  Zap, 
  Layers, 
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  XCircle,
  Smartphone,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { PRESETS } from './constants';
import { FXParams, ExportSettings, ExportFormat } from './types';
import { fxProcessor } from './services/fxEngine';
import { videoExportService } from './videoExportService';
import confetti from 'canvas-confetti';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function EffectModule({ 
  label, 
  active, 
  intensity, 
  onToggle, 
  onIntensityChange,
  expanded,
  onExpand,
  children 
}: { 
  label: string; 
  active: boolean; 
  intensity: number; 
  onToggle: () => void; 
  onIntensityChange: (v: number) => void;
  expanded: boolean;
  onExpand: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("border border-white/10 rounded-2xl p-4 transition-all", active ? "bg-[#1f1f1f] border-white/30" : "bg-black/20")}>
      <div className="flex items-center gap-3">
        <button 
          onClick={onToggle}
          className={cn("w-10 h-10 rounded-full flex items-center justify-center transition-all", active ? "bg-yellow-400 text-black shadow-[0_0_15px_rgba(250,204,21,0.5)]" : "bg-white/5 text-white")}
        >
          <Zap className={cn("w-5 h-5", active && "animate-pulse")} />
        </button>
        <div className="flex-1">
          <div className="flex justify-between items-center">
            <span className={cn("font-bold text-sm tracking-tight", active ? "text-white" : "text-white/50")}>{label}</span>
            <button onClick={onExpand} className="text-[10px] text-white/30 uppercase tracking-widest">{expanded ? 'Close' : 'Edit'}</button>
          </div>
          <input 
            type="range" 
            min={0} max={1} step={0.05}
            value={intensity}
            onChange={(e) => onIntensityChange(parseFloat(e.target.value))}
            className="w-full h-1 mt-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-yellow-400 focus:outline-none"
          />
        </div>
      </div>
      {expanded && <div className="mt-4 pt-4 border-t border-white/10 space-y-4 animate-in fade-in slide-in-from-top-2">{children}</div>}
    </div>
  );
}

export default function App() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [params, setParams] = useState<FXParams>(PRESETS[1].params);
  const [isPlaying, setIsPlaying] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [activePreset, setActivePreset] = useState<string>('2');
  const [showSettings, setShowSettings] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(null);
  const startTimeRef = useRef<number>(performance.now());

  // Handle Resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !canvasRef.current || !image) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === container) {
          const { width, height } = entry.contentRect;
          const ratio = Math.min(width / image.width, height / image.height);
          const fittedWidth = Math.floor(image.width * ratio);
          const fittedHeight = Math.floor(image.height * ratio);
          
          const dpr = window.devicePixelRatio || 1;
          
          const canvas = canvasRef.current;
          canvas.width = fittedWidth * dpr;
          canvas.height = fittedHeight * dpr;
          canvas.style.width = `${fittedWidth}px`;
          canvas.style.height = `${fittedHeight}px`;

          fxProcessor.resize(fittedWidth * dpr, fittedHeight * dpr);
        }
      }
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [image]);

  // Handle Preset Change
  const applyPreset = (id: string) => {
    const preset = PRESETS.find(p => p.id === id);
    if (preset) {
      setParams(preset.params);
      setActivePreset(id);
    }
  };

  // Image Upload
  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setImage(img);
        fxProcessor.setSource(img);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Main Loop
  const animate = useCallback((time: number) => {
    if (isPlaying && image && canvasRef.current) {
      const elapsed = (time - startTimeRef.current) / 1000;
      const resultCanvas = fxProcessor.process(params, elapsed);
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        const { width, height } = canvasRef.current;
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(resultCanvas, 0, 0, width, height);
      }
    }
    requestRef.current = requestAnimationFrame(animate);
  }, [isPlaying, image, params]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [animate]);

  // Export Logic
  const handleExport = async (format: ExportFormat) => {
    if (!image) return;
    setExporting(true);
    setExportProgress(0);

    try {
      await videoExportService.load();
      const settings: ExportSettings = {
        format,
        duration: 4,
        fps: 24,
        scale: 1,
        quality: 23
      };

      const blob = await videoExportService.export(
        fxProcessor,
        params,
        settings,
        (p) => setExportProgress(p)
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vibefx-export-${Date.now()}.${format}`;
      a.click();
      
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (err) {
      console.error(err);
      alert('Export failed. FFmpeg in browser can be picky—try a different file or check DevTools.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-[#0a0a0a] text-white font-sans overflow-hidden">
      {/* Sidebar Controls */}
      <motion.aside 
        initial={{ x: -300 }}
        animate={{ x: showSettings ? 0 : -300 }}
        className={cn(
          "w-full md:w-80 bg-[#141414] border-r border-white/10 flex flex-col z-20 absolute md:relative h-full transition-shadow duration-500",
          showSettings ? "shadow-[20px_0_50px_rgba(0,0,0,0.5)]" : ""
        )}
      >
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="text-yellow-400 w-6 h-6" />
            <h1 className="font-bold tracking-tight text-xl">VibeFX <span className="text-white/50">Studio</span></h1>
          </div>
          <button onClick={() => setShowSettings(false)} className="md:hidden opacity-50 hover:opacity-100">
            <XCircle />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
          {/* Status Bar */}
          <section className="bg-black/20 p-4 rounded-xl border border-white/5 space-y-3">
             <div className="flex justify-between items-center">
                <span className="text-[9px] uppercase tracking-widest text-white/30 font-bold">Engine Status</span>
                <span className="flex items-center gap-1.5 text-[9px] font-mono text-green-400">
                   <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                   ONLINE
                </span>
             </div>
             <div className="h-px bg-white/5" />
             <div className="flex justify-between items-center">
                <span className="text-[9px] uppercase tracking-widest text-white/30 font-bold">V-Buffer</span>
                <span className="text-[9px] font-mono text-white/50">{image ? `${image.width}x${image.height}` : 'EMPTY'}</span>
             </div>
          </section>

          {/* Preset Grid */}
          <section>
            <label className="text-[10px] uppercase tracking-widest text-white/40 font-semibold mb-4 block italic">Presets</label>
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map(p => (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id)}
                  className={cn(
                    "px-3 py-2 rounded-lg text-[11px] font-medium border text-left transition-all",
                    activePreset === p.id 
                      ? "bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.3)]" 
                      : "bg-[#1a1a1a] border-white/10 text-white/60 hover:border-white/30"
                  )}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </section>

          {/* Master Controls */}
          <section className="space-y-6">
            <label className="text-[10px] uppercase tracking-widest text-white/40 font-semibold mb-4 block italic">Engine Parameters</label>
            
            <div className="space-y-3">
              <EffectModule 
                label="Analog Glitch"
                active={params.glitchAmount > 0}
                intensity={params.glitchAmount}
                onToggle={() => setParams({...params, glitchAmount: params.glitchAmount > 0 ? 0 : 0.5})}
                onIntensityChange={(v) => setParams({...params, glitchAmount: v})}
                expanded={expandedId === 'glitch'}
                onExpand={() => setExpandedId(expandedId === 'glitch' ? null : 'glitch')}
              >
                 <span className="text-[10px] text-white/50 italic">Depth and speed controlled by master intensity</span>
              </EffectModule>

              <EffectModule 
                label="Spatial"
                active={params.chanShift > 0}
                intensity={params.chanShift / 50}
                onToggle={() => setParams({...params, chanShift: params.chanShift > 0 ? 0 : 25})}
                onIntensityChange={(v) => setParams({...params, chanShift: v * 50})}
                expanded={expandedId === 'spatial'}
                onExpand={() => setExpandedId(expandedId === 'spatial' ? null : 'spatial')}
              >
                <ControlSlider label="RGB Shift" value={params.chanShift} min={0} max={50} onChange={(v: number) => setParams({ ...params, chanShift: v })} suffix="px" />
              </EffectModule>

              <EffectModule 
                label="VHS Decode"
                active={params.vhsCodecQuality < 1}
                intensity={1 - params.vhsCodecQuality}
                onToggle={() => setParams({...params, vhsCodecQuality: params.vhsCodecQuality < 1 ? 1 : 0.5})}
                onIntensityChange={(v) => setParams({...params, vhsCodecQuality: 1 - v})}
                expanded={expandedId === 'vhs'}
                onExpand={() => setExpandedId(expandedId === 'vhs' ? null : 'vhs')}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/70 tracking-tight">Spectral Inversion</span>
                  <Toggle active={params.invert} onChange={() => setParams({ ...params, invert: !params.invert })} />
                </div>
              </EffectModule>

              <EffectModule 
                label="Frame Bleed"
                active={params.bleedIntensity > 0}
                intensity={params.bleedIntensity}
                onToggle={() => setParams({...params, bleedIntensity: params.bleedIntensity > 0 ? 0 : 0.5})}
                onIntensityChange={(v) => setParams({...params, bleedIntensity: v})}
                expanded={expandedId === 'bleed'}
                onExpand={() => setExpandedId(expandedId === 'bleed' ? null : 'bleed')}
              >
                <ControlSlider label="LFO Speed" value={params.speed} min={0} max={5} step={0.1} onChange={(v: number) => setParams({ ...params, speed: v })} suffix="Hz" />
                <ControlSlider label="Hue Amplitude" value={params.hueShift} min={0} max={360} onChange={(v: number) => setParams({ ...params, hueShift: v })} suffix="°" />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/70 tracking-tight">Molecular Pulse</span>
                  <Toggle active={params.fadePulse} onChange={() => setParams({ ...params, fadePulse: !params.fadePulse })} />
                </div>
              </EffectModule>
            </div>
          </section>
        </div>

        <div className="p-6 border-t border-white/10 space-y-3">
          <button 
            disabled={!image || exporting}
            onClick={() => handleExport('mp4')}
            className="w-full bg-white text-black font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 hover:bg-white/90 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
          >
            {exporting ? <Loader2 className="animate-spin w-4 h-4" /> : <Download className="w-4 h-4" />}
            Export MP4
          </button>
          <button 
            disabled={!image || exporting}
            onClick={() => handleExport('gif')}
            className="w-full bg-[#1a1a1a] border border-white/10 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center gap-2 hover:bg-white/5 transition-all text-sm"
          >
            Save as GIF
          </button>
        </div>
      </motion.aside>

      {/* Main Preview Area */}
      <main className="flex-1 relative flex flex-col items-center justify-center p-4 md:p-12 overflow-hidden">
        {/* Top Control Bar */}
        <div className="absolute top-6 left-6 md:left-12 flex items-center gap-4 z-10 w-[calc(100%-3rem)] md:w-auto">
          <button
            onClick={() => setShowSettings(true)}
            className={cn(
              "p-3 bg-white/5 hover:bg-white/10 rounded-full border border-white/10 md:hidden transition-opacity",
              showSettings ? "opacity-0 pointer-events-none" : "opacity-100"
            )}
          >
            <Settings2 className="w-5 h-5 text-white" />
          </button>
          {image && (
            <div className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-full text-[10px] uppercase tracking-tighter text-white/50 flex items-center gap-2 backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)] animate-pulse" />
              Rendering Engine: {image.width}x{image.height}
            </div>
          )}
        </div>

        <div className="w-full h-full flex items-center justify-center relative">
          <AnimatePresence mode="wait">
            {!image ? (
              <motion.div 
                key="upload"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="max-w-md w-full px-6"
              >
                <label className="group relative block p-12 border-2 border-dashed border-white/10 rounded-3xl bg-[#111] hover:bg-white/5 hover:border-white/30 transition-all cursor-pointer text-center space-y-4 shadow-2xl">
                  <input type="file" className="hidden" accept="image/*" onChange={handleUpload} />
                  <div className="w-20 h-20 bg-white/5 rounded-2xl flex items-center justify-center mx-auto group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500">
                    <Upload className="w-10 h-10 text-white/40 group-hover:text-white transition-colors" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-2xl font-bold tracking-tight">Inject Essence</h3>
                    <p className="text-sm text-white/30">Select a static photo to begin molecular distortion</p>
                  </div>
                  <div className="pt-6 flex flex-wrap items-center justify-center gap-4 text-[10px] uppercase font-bold text-white/20 tracking-widest">
                    <div className="flex items-center gap-2 bg-white/5 px-2 py-1 rounded">
                      <Smartphone className="w-3 h-3" /> PWA Ready
                    </div>
                    <div className="flex items-center gap-2 bg-white/5 px-2 py-1 rounded">
                      <Sparkles className="w-3 h-3" /> AI Enhanced
                    </div>
                  </div>
                </label>
              </motion.div>
            ) : (
              <motion.div 
                key="preview"
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative w-full h-full flex flex-col items-center justify-center p-4"
              >
                <div ref={containerRef} className="relative group rounded-3xl overflow-hidden border border-white/20 shadow-[0_0_80px_rgba(0,0,0,1)] bg-black max-w-full max-h-[85vh] aspect-video flex items-center justify-center">
                  <canvas ref={canvasRef} className="w-full h-full object-contain block ring-1 ring-white/10" />
                  
                  {/* Digital HUD Frame */}
                  <div className="absolute inset-0 pointer-events-none border border-white/5 shadow-[inset_0_0_100px_rgba(0,0,0,0.5)]">
                     <div className="absolute top-4 left-4 w-4 h-4 border-t border-l border-white/30" />
                     <div className="absolute top-4 right-4 w-4 h-4 border-t border-r border-white/30" />
                     <div className="absolute bottom-4 left-4 w-4 h-4 border-b border-l border-white/30" />
                     <div className="absolute bottom-4 right-4 w-4 h-4 border-b border-r border-white/30" />
                  </div>

                  {/* Floating HUD controls on top of image */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex flex-col justify-between p-6">
                    <div className="flex justify-between items-start">
                       <span className="text-[10px] bg-white/10 backdrop-blur-md px-2 py-1 rounded border border-white/10 uppercase tracking-widest font-mono">Channel: RGB+</span>
                       <span className="text-[10px] bg-white/10 backdrop-blur-md px-2 py-1 rounded border border-white/10 uppercase tracking-widest font-mono">Mode: Realtime</span>
                    </div>
                    <div className="flex justify-center gap-4">
                       <button 
                          onClick={() => setIsPlaying(!isPlaying)}
                          className="w-14 h-14 bg-white text-black rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all"
                       >
                          {isPlaying ? <Pause className="fill-current w-6 h-6" /> : <Play className="fill-current w-6 h-6" />}
                       </button>
                       <button 
                          onClick={() => setImage(null)}
                          className="w-14 h-14 bg-white/10 backdrop-blur-md text-white rounded-full flex items-center justify-center border border-white/20 hover:bg-white/20 active:scale-95 transition-all"
                       >
                          <RefreshCcw className="w-6 h-6" />
                       </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Cinematic Branding */}
        <div className="absolute inset-x-0 bottom-12 pointer-events-none flex flex-col items-center justify-center opacity-[0.03] select-none uppercase font-black overflow-hidden whitespace-nowrap">
          <div className="text-[25vw] leading-[0.8] shrink-0 tracking-tighter">DISTORTION</div>
        </div>

        {/* Global Progress Overlay */}
        <AnimatePresence>
          {exporting && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/95 backdrop-blur-2xl z-50 flex items-center justify-center p-8 text-center"
            >
              <div className="max-w-md w-full space-y-12">
                <div className="relative w-40 h-40 mx-auto">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="80" cy="80" r="76" stroke="currentColor" strokeWidth="2" fill="transparent" className="text-white/5" />
                      <circle cx="80" cy="80" r="76" stroke="currentColor" strokeWidth="2" fill="transparent" strokeDasharray={477} strokeDashoffset={477 * (1 - exportProgress)} className="text-white transition-all duration-300 shadow-[0_0_20px_white]" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-4xl font-black tabular-nums tracking-tighter">{Math.round(exportProgress * 100)}%</span>
                      <span className="text-[9px] uppercase tracking-[0.2em] opacity-40 font-bold mt-1">Synthesis</span>
                    </div>
                </div>
                
                <div className="space-y-4">
                  <h2 className="text-3xl font-bold tracking-tight">Molecular Reordering</h2>
                  <p className="text-sm text-white/40 leading-relaxed max-w-xs mx-auto">Encoding frames within the browser's secured sandbox. Precision synthesis in progress.</p>
                </div>

                <div className="flex items-center justify-center gap-8 text-[10px] font-mono text-white/20 uppercase tracking-widest">
                   <div className="flex items-center gap-2"><Layers className="w-4 h-4" /> V-Buffer</div>
                   <div className="flex items-center gap-3 w-px h-4 bg-white/10" />
                   <div className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> Core-WASM</div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }
      `}</style>
    </div>
  );
}

function ControlSlider({ label, value, min, max, step = 1, onChange, suffix = '' }: any) {
  return (
    <div className="group space-y-3">
      <div className="flex justify-between items-center text-[10px] font-bold text-white/40 uppercase tracking-widest">
        <span className="group-hover:text-white/60 transition-colors">{label}</span>
        <span className="text-white font-mono bg-white/5 px-1.5 py-0.5 rounded">{value}{suffix}</span>
      </div>
      <input 
        type="range" 
        min={min} max={max} step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-[3px] bg-white/10 rounded-lg appearance-none cursor-pointer accent-white hover:accent-yellow-400 transition-all outline-none"
      />
    </div>
  );
}

function Toggle({ active, onChange }: any) {
  return (
    <button 
      onClick={onChange}
      className={cn(
        "w-9 h-5 rounded-full transition-all relative border border-white/10",
        active ? "bg-white" : "bg-transparent"
      )}
    >
      <div className={cn(
        "absolute top-0.5 left-0.5 w-[14px] h-[14px] rounded-full transition-all duration-300",
        active ? "translate-x-4 bg-black" : "bg-white/40"
      )} />
    </button>
  );
}
