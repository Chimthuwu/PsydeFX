/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from "react";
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
  Sparkles,
  Sun,
  Moon,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { PRESETS, DEFAULT_PARAMS } from "./constants";
import { FXParams, ExportSettings, ExportFormat } from "./types";
import { fxProcessor } from "./services/fxEngine";
import { videoExportService } from "./videoExportService";
import confetti from "canvas-confetti";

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
  children,
  isDayMode,
}: {
  label: string;
  active: boolean;
  intensity: number;
  onToggle: () => void;
  onIntensityChange: (v: number) => void;
  expanded: boolean;
  onExpand: () => void;
  children: React.ReactNode;
  isDayMode: boolean;
}) {
  return (
    <div
      className={cn(
        "border rounded-[20px] p-5 transition-all duration-500 relative overflow-hidden group",
        active
          ? isDayMode
            ? "bg-white border-pink-200 shadow-[0_10px_40px_rgba(236,72,153,0.15)]"
            : "bg-[#161616] border-yellow-400/20 shadow-[0_10px_40px_rgba(0,0,0,0.8)]"
          : isDayMode
            ? "bg-white/40 border-white hover:bg-white hover:shadow-xl hover:shadow-pink-500/5 backdrop-blur-md"
            : "bg-[#0a0a0a] border-white/5 hover:border-white/10 hover:bg-[#111]",
      )}
    >
      {active && (
        <div
          className={cn(
            "absolute top-0 right-0 w-40 h-40 blur-[40px] pointer-events-none transition-all duration-1000 -mr-20 -mt-20",
            isDayMode
              ? "bg-gradient-to-bl from-pink-300/40 to-purple-300/40"
              : "bg-gradient-to-bl from-yellow-400/10 to-orange-500/10",
          )}
        />
      )}

      <div className="flex items-center gap-5 relative z-10">
        <div className="flex flex-col items-center gap-2 shrink-0">
          <button
            onClick={onToggle}
            className={cn(
              "w-14 h-14 rounded-[16px] flex items-center justify-center transition-all duration-300 shadow-xl active:scale-95",
              active
                ? isDayMode
                  ? "bg-gradient-to-br from-pink-400 to-purple-500 text-white shadow-[0_0_20px_rgba(236,72,153,0.4)]"
                  : "bg-yellow-400 text-black shadow-[0_0_20px_rgba(250,204,21,0.3)]"
                : isDayMode
                  ? "bg-white border border-slate-100 text-slate-300 hover:text-pink-400 shadow-sm"
                  : "bg-[#1a1a1a] border border-white/5 text-white/30 hover:text-white/80",
            )}
          >
            <Zap className={cn("w-6 h-6", active && "animate-pulse")} />
          </button>
          <span
            className={cn(
              "text-[8px] uppercase tracking-[0.2em] font-black",
              active
                ? isDayMode
                  ? "text-pink-500"
                  : "text-yellow-400"
                : isDayMode
                  ? "text-slate-300"
                  : "text-white/20",
            )}
          >
            {active ? "ON" : "OFF"}
          </span>
        </div>

        <div className="flex-1 min-w-0 py-1">
          <div className="flex justify-between items-start mb-3">
            <h3
              className={cn(
                "font-black text-[15px] tracking-tight uppercase italic",
                active
                  ? isDayMode
                    ? "text-slate-800"
                    : "text-white"
                  : isDayMode
                    ? "text-slate-400"
                    : "text-white/40",
              )}
            >
              {label}
            </h3>
            <button
              onClick={onExpand}
              className={cn(
                "p-2 rounded-xl transition-all",
                isDayMode ? "hover:bg-slate-100" : "hover:bg-white/5",
              )}
            >
              <Settings2
                className={cn(
                  "w-4 h-4 transition-transform duration-500",
                  expanded
                    ? isDayMode
                      ? "rotate-90 text-pink-500"
                      : "rotate-90 text-yellow-400"
                    : isDayMode
                      ? "text-slate-300"
                      : "text-white/20",
                )}
              />
            </button>
          </div>

          <div className="relative h-6 flex items-center group/slider">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={intensity}
              onChange={(e) => onIntensityChange(parseFloat(e.target.value))}
              className={cn(
                "w-full h-2 rounded-full appearance-none cursor-pointer focus:outline-none transition-all duration-300 shadow-inner",
                active
                  ? isDayMode
                    ? "bg-pink-100 accent-pink-500"
                    : "bg-white/20 accent-yellow-400"
                  : isDayMode
                    ? "bg-slate-100 accent-slate-300"
                    : "bg-white/5 accent-white/20",
              )}
            />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div
              className={cn(
                "mt-6 pt-6 border-t space-y-6",
                isDayMode ? "border-slate-100/60" : "border-white/5",
              )}
            >
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [params, setParams] = useState<FXParams>(DEFAULT_PARAMS);
  const [isPlaying, setIsPlaying] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [activePreset, setActivePreset] = useState<string>("");
  const [showSettings, setShowSettings] = useState(
    () => window.innerWidth >= 768,
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [isDayMode, setIsDayMode] = useState(() => {
    const saved = localStorage.getItem("vibe-fx-theme");
    return saved ? saved === "day" : true;
  });

  useEffect(() => {
    localStorage.setItem("vibe-fx-theme", isDayMode ? "day" : "night");
    document.documentElement.className = isDayMode ? "light" : "dark";
  }, [isDayMode]);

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
    if (activePreset === id) {
      setParams(DEFAULT_PARAMS);
      setActivePreset("");
      return;
    }
    const preset = PRESETS.find((p) => p.id === id);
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
        setParams(DEFAULT_PARAMS);
        setActivePreset("");
        fxProcessor.setSource(img);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Main Loop
  const animate = useCallback(
    (time: number) => {
      if (isPlaying && image && canvasRef.current) {
        const elapsed = (time - startTimeRef.current) / 1000;
        const resultCanvas = fxProcessor.process(params, elapsed);
        if (canvasRef.current.width !== resultCanvas.width)
          canvasRef.current.width = resultCanvas.width;
        if (canvasRef.current.height !== resultCanvas.height)
          canvasRef.current.height = resultCanvas.height;

        const ctx = canvasRef.current.getContext("2d");
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.clearRect(0, 0, resultCanvas.width, resultCanvas.height);
          ctx.drawImage(resultCanvas, 0, 0);
        }
      }
      requestRef.current = requestAnimationFrame(animate);
    },
    [isPlaying, image, params],
  );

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
        quality: 23,
      };

      const blob = await videoExportService.export(
        fxProcessor,
        params,
        settings,
        (p) => setExportProgress(p),
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `vibefx-export-${Date.now()}.${format}`;
      a.click();

      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch (err) {
      console.error(err);
      alert(
        "Export failed. FFmpeg in browser can be picky—try a different file or check DevTools.",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col md:flex-row h-screen font-sans overflow-hidden transition-colors duration-1000",
        isDayMode ? "bg-[#fdfbfd] text-slate-800" : "bg-[#050505] text-white",
      )}
    >
      {/* Sidebar Controls */}
      <motion.aside
        initial={{ x: -384 }}
        animate={{ x: showSettings ? 0 : -384 }}
        className={cn(
          "w-full md:w-[400px] flex flex-col z-20 absolute md:relative h-full transition-all duration-700",
          isDayMode
            ? "bg-[rgba(255,255,255,0.85)] backdrop-blur-3xl border-r border-pink-100/50 shadow-[20px_0_60px_rgba(236,72,153,0.06)]"
            : "bg-[#0a0a0a] border-r border-white/5 shadow-[20px_0_50px_rgba(0,0,0,0.8)]",
        )}
      >
        <div
          className={cn(
            "p-6 md:p-8 flex items-center justify-between z-10 relative border-b",
            isDayMode
              ? "bg-white/50 border-pink-100/50"
              : "bg-transparent border-white/10",
          )}
        >
          <div className="flex items-center gap-4">
            <img
              src="https://i.ibb.co/67FywxPK/Untitled.png"
              alt="Logo"
              className={cn(
                "w-16 h-16 object-cover rounded-2xl shadow-lg",
                isDayMode
                  ? "shadow-[0_4px_15px_rgba(236,72,153,0.25)]"
                  : "shadow-[0_0_20px_rgba(250,204,21,0.2)]",
              )}
            />
            <div className="flex flex-col justify-center mt-1">
              <h1 className="font-black tracking-tighter text-3xl italic leading-none">
                PsydeFX
              </h1>
              <span
                className={cn(
                  "text-[10px] uppercase font-bold tracking-[0.2em] mt-1",
                  isDayMode ? "text-pink-500/70" : "text-white/40",
                )}
              >
                Psychedelic Image to GIF
              </span>
            </div>
          </div>
          <button
            onClick={() => setShowSettings(false)}
            className={cn(
              "md:hidden p-2 rounded-full",
              isDayMode
                ? "bg-slate-100 text-slate-400"
                : "bg-white/5 text-white/50",
            )}
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-12 custom-scrollbar">
          {/* Quick Play Presets */}
          <section>
            <div className="grid grid-cols-3 gap-3">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id)}
                  className={cn(
                    "aspect-square rounded-[20px] border flex flex-col items-center justify-center gap-3 transition-all duration-300",
                    activePreset === p.id
                      ? isDayMode
                        ? "bg-gradient-to-br from-pink-50 to-purple-50 text-pink-600 border-pink-300 shadow-[0_8px_20px_rgba(236,72,153,0.15)] scale-105 z-10"
                        : "bg-yellow-400/10 text-yellow-500 border-yellow-400/50 shadow-[0_0_20px_rgba(250,204,21,0.2)] scale-105 z-10"
                      : isDayMode
                        ? "bg-white border-slate-100 text-slate-400 hover:border-pink-200 hover:shadow-lg hover:shadow-pink-500/5 hover:text-pink-500"
                        : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/20",
                  )}
                >
                  <div
                    className={cn(
                      "p-2 rounded-xl transition-colors",
                      activePreset === p.id
                        ? isDayMode
                          ? "bg-pink-100"
                          : "bg-yellow-400/20"
                        : isDayMode
                          ? "bg-slate-50"
                          : "bg-black/40",
                    )}
                  >
                    <Layers
                      className={cn(
                        "w-5 h-5",
                        activePreset === p.id && "animate-pulse",
                      )}
                    />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-center px-1 leading-none">
                    {p.name}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Master Controls */}
          <section className="space-y-6">
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-black tracking-tighter uppercase italic">
                  Control Rack
                </h2>
                <div
                  className={cn(
                    "flex gap-2 px-3 py-1.5 rounded-full border items-center shadow-inner",
                    isDayMode
                      ? "bg-slate-50 border-slate-200"
                      : "bg-black/50 border-white/10",
                  )}
                >
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full animate-pulse shadow-lg",
                      isDayMode
                        ? "bg-pink-500 shadow-pink-500/50"
                        : "bg-green-500 shadow-green-500/50",
                    )}
                  ></span>
                  <span
                    className={cn(
                      "text-[9px] uppercase font-bold tracking-[0.2em] leading-none",
                      isDayMode ? "text-slate-500" : "text-white/40",
                    )}
                  >
                    Live
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  setParams(DEFAULT_PARAMS);
                  setActivePreset("");
                }}
                className={cn(
                  "w-full py-2.5 rounded-xl border flex items-center justify-center gap-2 text-[10px] uppercase font-bold tracking-[0.2em] transition-all active:scale-95",
                  isDayMode
                    ? "bg-white border-slate-200 text-slate-400 hover:text-pink-500 hover:border-pink-200"
                    : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:text-white",
                )}
              >
                <RefreshCcw className="w-3 h-3" />
                Clear All FX
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5">
              <EffectModule
                isDayMode={isDayMode}
                label="Analog Glitch"
                active={params.glitchAmount > 0}
                intensity={params.glitchAmount}
                onToggle={() =>
                  setParams({
                    ...params,
                    glitchAmount: params.glitchAmount > 0 ? 0 : 0.5,
                  })
                }
                onIntensityChange={(v) =>
                  setParams({ ...params, glitchAmount: v })
                }
                expanded={expandedId === "glitch"}
                onExpand={() =>
                  setExpandedId(expandedId === "glitch" ? null : "glitch")
                }
              >
                <div className="space-y-4">
                  <span
                    className={cn(
                      "text-[10px] italic leading-relaxed block p-3 rounded-xl border",
                      isDayMode
                        ? "bg-pink-50 text-slate-500 border-pink-100"
                        : "bg-white/5 text-white/40 border-white/5",
                    )}
                  >
                    Destructive frame fragmentation based on signal noise.
                    Intensity controls frequency and displacement depth.
                  </span>
                  <ControlSlider
                    isDayMode={isDayMode}
                    label="Signal Instability (Speed)"
                    value={params.glitchSpeed}
                    min={0}
                    max={2}
                    step={0.05}
                    onChange={(v: number) =>
                      setParams({ ...params, glitchSpeed: v })
                    }
                    suffix="x"
                  />
                  <ControlSlider
                    isDayMode={isDayMode}
                    label="Tear Scale (Size)"
                    value={params.glitchSize}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(v: number) =>
                      setParams({ ...params, glitchSize: v })
                    }
                  />
                  <ControlSlider
                    isDayMode={isDayMode}
                    label="V-Sync Roll Amount"
                    value={params.glitchRollAmount}
                    min={0}
                    max={2}
                    step={0.1}
                    onChange={(v: number) =>
                      setParams({ ...params, glitchRollAmount: v })
                    }
                  />
                  <ControlSlider
                    isDayMode={isDayMode}
                    label="V-Sync Roll Speed"
                    value={params.glitchRollSpeed}
                    min={0}
                    max={3}
                    step={0.1}
                    onChange={(v: number) =>
                      setParams({ ...params, glitchRollSpeed: v })
                    }
                    suffix="x"
                  />
                  <div
                    className={cn(
                      "flex items-center justify-between px-3 py-2 rounded-lg border",
                      isDayMode
                        ? "bg-white border-slate-100"
                        : "bg-black/20 border-white/5",
                    )}
                  >
                    <span
                      className={cn(
                        "text-[10px] font-mono uppercase",
                        isDayMode ? "text-slate-400" : "text-white/40",
                      )}
                    >
                      Buffer State
                    </span>
                    <span
                      className={cn(
                        "text-[10px] font-mono uppercase",
                        params.glitchAmount > 0.7
                          ? "text-red-500"
                          : "text-green-500",
                      )}
                    >
                      {params.glitchAmount > 0.7 ? "UNSTABLE" : "STABLE"}
                    </span>
                  </div>
                </div>
              </EffectModule>

              <EffectModule
                isDayMode={isDayMode}
                label="Spatial RGB"
                active={params.chanShift > 0}
                intensity={params.chanShift / 50}
                onToggle={() =>
                  setParams({
                    ...params,
                    chanShift: params.chanShift > 0 ? 0 : 25,
                  })
                }
                onIntensityChange={(v) =>
                  setParams({ ...params, chanShift: v * 50 })
                }
                expanded={expandedId === "spatial"}
                onExpand={() =>
                  setExpandedId(expandedId === "spatial" ? null : "spatial")
                }
              >
                <ControlSlider
                  isDayMode={isDayMode}
                  label="Shift Distance"
                  value={params.chanShift}
                  min={0}
                  max={50}
                  onChange={(v: number) =>
                    setParams({ ...params, chanShift: v })
                  }
                  suffix="px"
                />
              </EffectModule>

              <EffectModule
                isDayMode={isDayMode}
                label="VHS Decode"
                active={params.vhsCodecQuality < 1}
                intensity={1 - params.vhsCodecQuality}
                onToggle={() =>
                  setParams({
                    ...params,
                    vhsCodecQuality: params.vhsCodecQuality < 1 ? 1 : 0.5,
                  })
                }
                onIntensityChange={(v) =>
                  setParams({ ...params, vhsCodecQuality: 1 - v })
                }
                expanded={expandedId === "vhs"}
                onExpand={() =>
                  setExpandedId(expandedId === "vhs" ? null : "vhs")
                }
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "text-xs font-semibold tracking-tight",
                        isDayMode ? "text-slate-600" : "text-white/70",
                      )}
                    >
                      Spectral Inversion
                    </span>
                    <Toggle
                      isDayMode={isDayMode}
                      active={params.invert}
                      onChange={() =>
                        setParams({ ...params, invert: !params.invert })
                      }
                    />
                  </div>
                  <div className="flex gap-2">
                    {[1, 0.75, 0.5, 0.25, 0.1].map((q) => (
                      <button
                        key={q}
                        onClick={() =>
                          setParams({ ...params, vhsCodecQuality: q })
                        }
                        className={cn(
                          "flex-1 py-2 text-[10px] font-bold rounded-lg border transition-all",
                          params.vhsCodecQuality === q
                            ? isDayMode
                              ? "bg-pink-500 text-white border-pink-500"
                              : "bg-white text-black border-white"
                            : isDayMode
                              ? "bg-white border-slate-200 text-slate-400 hover:border-pink-200"
                              : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10",
                        )}
                      >
                        {Math.round(q * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              </EffectModule>

              <EffectModule
                isDayMode={isDayMode}
                label="Liquid Dream"
                active={params.warpType !== "none"}
                intensity={params.warpIntensity / 50}
                onToggle={() =>
                  setParams({
                    ...params,
                    warpType: params.warpType !== "none" ? "none" : "ripple",
                    warpIntensity: 25,
                  })
                }
                onIntensityChange={(v) =>
                  setParams({ ...params, warpIntensity: v * 50 })
                }
                expanded={expandedId === "warp"}
                onExpand={() =>
                  setExpandedId(expandedId === "warp" ? null : "warp")
                }
              >
                <div className="space-y-4">
                  <div className="flex gap-2">
                    {["none", "ripple", "bulge"].map((type) => (
                      <button
                        key={type}
                        onClick={() =>
                          setParams({ ...params, warpType: type as any })
                        }
                        className={cn(
                          "flex-1 py-2 text-[10px] font-bold rounded-xl border transition-all uppercase",
                          params.warpType === type
                            ? isDayMode
                              ? "bg-pink-500 text-white border-pink-500"
                              : "bg-yellow-400 text-black border-yellow-400"
                            : isDayMode
                              ? "bg-white border-slate-200 text-slate-400 hover:border-pink-200"
                              : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10",
                        )}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                  <ControlSlider
                    isDayMode={isDayMode}
                    label="LFO Frequency"
                    value={params.speed}
                    min={0}
                    max={5}
                    step={0.1}
                    onChange={(v: number) => setParams({ ...params, speed: v })}
                    suffix="Hz"
                  />
                </div>
              </EffectModule>

              <EffectModule
                isDayMode={isDayMode}
                label="Bleed / Acid"
                active={params.bleedIntensity > 0}
                intensity={params.bleedIntensity}
                onToggle={() =>
                  setParams({
                    ...params,
                    bleedIntensity: params.bleedIntensity > 0 ? 0 : 0.5,
                  })
                }
                onIntensityChange={(v) =>
                  setParams({ ...params, bleedIntensity: v })
                }
                expanded={expandedId === "bleed"}
                onExpand={() =>
                  setExpandedId(expandedId === "bleed" ? null : "bleed")
                }
              >
                <div className="space-y-4">
                  <ControlSlider
                    isDayMode={isDayMode}
                    label="Hue Amplitude"
                    value={params.hueShift}
                    min={0}
                    max={360}
                    onChange={(v: number) =>
                      setParams({ ...params, hueShift: v })
                    }
                    suffix="°"
                  />
                  <div
                    className={cn(
                      "flex items-center justify-between p-3 rounded-xl border",
                      isDayMode
                        ? "bg-white border-slate-100 shadow-sm"
                        : "bg-white/5 border-white/5",
                    )}
                  >
                    <span
                      className={cn(
                        "text-xs font-semibold tracking-tight",
                        isDayMode ? "text-slate-600" : "text-white/70",
                      )}
                    >
                      Molecular Pulse
                    </span>
                    <Toggle
                      isDayMode={isDayMode}
                      active={params.fadePulse}
                      onChange={() =>
                        setParams({ ...params, fadePulse: !params.fadePulse })
                      }
                    />
                  </div>
                </div>
              </EffectModule>
            </div>
          </section>
        </div>

        <div
          className={cn(
            "p-6 border-t space-y-3 flex-shrink-0",
            isDayMode ? "border-pink-100/50 bg-white/30" : "border-white/10",
          )}
        >
          {!image ? (
            <label
              className={cn(
                "w-full font-bold py-3 px-4 rounded-[16px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg active:scale-95",
                isDayMode
                  ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-pink-500/25 hover:shadow-pink-500/40"
                  : "bg-white text-black hover:bg-white/90",
              )}
            >
              <Upload className="w-5 h-5" />
              Load Media
              <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
            </label>
          ) : (
            <>
              <button
                disabled={exporting}
                onClick={() => handleExport("mp4")}
                className={cn(
                  "w-full font-bold py-3 px-4 rounded-[16px] flex items-center justify-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-lg active:scale-95",
                  isDayMode
                    ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-pink-500/25 hover:shadow-pink-500/40"
                    : "bg-white text-black hover:bg-white/90",
                )}
              >
                {exporting ? (
                  <Loader2 className="animate-spin w-4 h-4" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Export MP4
              </button>
              <button
                disabled={exporting}
                onClick={() => handleExport("gif")}
                className={cn(
                  "w-full font-medium py-3 px-4 rounded-[16px] border flex items-center justify-center gap-2 transition-all text-sm active:scale-95 disabled:opacity-30",
                  isDayMode
                    ? "bg-white border-slate-200 text-slate-600 hover:border-pink-200 hover:text-pink-600 shadow-sm"
                    : "bg-[#1a1a1a] border-white/10 text-white hover:bg-white/5",
                )}
              >
                Save as GIF
              </button>
            </>
          )}
        </div>
      </motion.aside>

      {/* Main Preview Area */}
      <main
        className={cn(
          "flex-1 relative flex flex-col items-center justify-center p-2 md:p-8 overflow-hidden transition-all duration-1000",
          isDayMode ? "bg-[#faf9fb]" : "bg-[#050505]",
        )}
      >
        {isDayMode && (
          <div
            className="absolute inset-0 opacity-[0.4] pointer-events-none"
            style={{
              backgroundImage:
                "radial-gradient(circle at 2px 2px, #e2e8f0 1px, transparent 0)",
              backgroundSize: "32px 32px",
            }}
          ></div>
        )}
        {/* Top Control Bar */}
        <div className="absolute top-6 left-0 w-full px-6 md:px-12 flex items-center justify-between z-20 pointer-events-none">
          <div className="flex items-center gap-4 pointer-events-auto">
            <button
              onClick={() => setShowSettings(true)}
              className={cn(
                "p-3 hover:scale-105 rounded-full border md:hidden transition-all",
                isDayMode
                  ? "bg-white/90 border-pink-100 shadow-sm text-slate-600"
                  : "bg-white/5 hover:bg-white/10 border-white/10 text-white",
                showSettings ? "opacity-0 pointer-events-none" : "opacity-100",
              )}
            >
              <Settings2 className="w-5 h-5" />
            </button>
            {image && (
              <div
                className={cn(
                  "px-3 py-1.5 border rounded-full text-[10px] uppercase font-bold tracking-widest flex items-center gap-2 backdrop-blur-sm shadow-sm",
                  isDayMode
                    ? "bg-white/80 border-slate-200 text-slate-500"
                    : "bg-white/5 border-white/10 text-white/50",
                )}
              >
                <span
                  className={cn(
                    "w-2 h-2 rounded-full animate-pulse shadow-sm",
                    isDayMode
                      ? "bg-green-400 shadow-green-400/50"
                      : "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]",
                  )}
                />
                {image.width}x{image.height}
              </div>
            )}
          </div>
          <div className="pointer-events-auto">
            <button
              onClick={() => setIsDayMode(!isDayMode)}
              className={cn(
                "p-3 rounded-[16px] shadow-lg transition-all duration-300 hover:scale-105 active:scale-95 flex items-center gap-2",
                isDayMode
                  ? "bg-gradient-to-r from-pink-400 to-amber-400 text-white shadow-pink-500/20"
                  : "bg-indigo-900 border border-indigo-500/30 text-indigo-200 shadow-indigo-900/50",
              )}
            >
              {isDayMode ? (
                <Sun className="w-5 h-5 fill-current" />
              ) : (
                <Moon className="w-5 h-5 fill-current" />
              )}
            </button>
          </div>
        </div>

        <div className="w-full h-full flex items-center justify-center relative mt-16 md:mt-0 p-2 md:p-4">
          <AnimatePresence mode="wait">
            {!image ? (
              <motion.div
                key="upload"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="max-w-md w-full px-6"
              >
                <label
                  className={cn(
                    "group relative block p-12 border-2 border-dashed rounded-[32px] transition-all cursor-pointer text-center space-y-4 shadow-2xl overflow-hidden",
                    isDayMode
                      ? "bg-white/60 border-pink-200 hover:bg-white hover:border-pink-400 shadow-pink-500/10 backdrop-blur-xl"
                      : "bg-[#111] border-white/10 hover:bg-white/5 hover:border-white/30",
                  )}
                >
                  <div
                    className={cn(
                      "absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-1000",
                      isDayMode
                        ? "bg-gradient-to-br from-pink-100/50 via-transparent to-purple-100/50"
                        : "bg-gradient-to-br from-white/5 to-transparent",
                    )}
                  ></div>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={handleUpload}
                  />
                  <div
                    className={cn(
                      "w-24 h-24 rounded-3xl flex items-center justify-center mx-auto group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-500 shadow-xl relative z-10",
                      isDayMode
                        ? "bg-gradient-to-tr from-pink-400 to-amber-300 shadow-pink-500/25 text-white"
                        : "bg-white/5 text-white/40 group-hover:text-white",
                    )}
                  >
                    <Upload className="w-10 h-10 transition-colors" />
                  </div>
                  <div className="space-y-2 relative z-10">
                    <h3
                      className={cn(
                        "text-3xl font-black tracking-tighter",
                        isDayMode ? "text-slate-800" : "text-white",
                      )}
                    >
                      Load Media
                    </h3>
                    <p
                      className={cn(
                        "text-sm font-medium",
                        isDayMode ? "text-slate-500" : "text-white/30",
                      )}
                    >
                      Select a static photo to begin distortion
                    </p>
                  </div>
                  <div
                    className={cn(
                      "pt-8 flex flex-wrap items-center justify-center gap-4 text-[10px] uppercase font-bold tracking-widest relative z-10",
                      isDayMode ? "text-slate-500" : "text-white/20",
                    )}
                  >
                    <div
                      className={cn(
                        "flex items-center gap-2 px-3 py-1.5 rounded-lg border",
                        isDayMode
                          ? "bg-white border-pink-100 shadow-sm"
                          : "bg-white/5 border-transparent",
                      )}
                    >
                      <Smartphone
                        className={cn(
                          "w-3.5 h-3.5",
                          isDayMode ? "text-pink-400" : "text-current",
                        )}
                      />{" "}
                      PWA Ready
                    </div>
                    <div
                      className={cn(
                        "flex items-center gap-2 px-3 py-1.5 rounded-lg border",
                        isDayMode
                          ? "bg-white border-pink-100 shadow-sm"
                          : "bg-white/5 border-transparent",
                      )}
                    >
                      <Sparkles
                        className={cn(
                          "w-3.5 h-3.5",
                          isDayMode ? "text-pink-400" : "text-current",
                        )}
                      />{" "}
                      High Res Preview
                    </div>
                  </div>
                </label>
              </motion.div>
            ) : (
              <motion.div
                key="preview"
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative w-full h-full flex flex-col items-center justify-center"
              >
                <div
                  ref={containerRef}
                  className={cn(
                    "relative group rounded-[32px] overflow-hidden border flex items-center justify-center transition-all shrink-0",
                    isDayMode
                      ? "bg-white border-pink-200/50 shadow-[0_20px_80px_rgba(236,72,153,0.15)] ring-8 ring-white/50"
                      : "bg-black border-white/20 shadow-[0_0_80px_rgba(0,0,0,1)] ring-0",
                  )}
                  style={{
                    aspectRatio: image
                      ? `${image.width} / ${image.height}`
                      : "auto",
                    maxWidth: "100%",
                    maxHeight: "min(calc(100vh - 160px), 85vh)",
                    width: "auto",
                    height: "auto",
                  }}
                >
                  <canvas
                    ref={canvasRef}
                    className="w-full h-full object-cover block ring-1 ring-white/10"
                  />

                  {/* Digital HUD Frame */}
                  <div
                    className={cn(
                      "absolute inset-0 pointer-events-none border shadow-[inset_0_0_100px_rgba(0,0,0,0.5)]",
                      isDayMode ? "border-black/5" : "border-white/5",
                    )}
                  >
                    <div
                      className={cn(
                        "absolute top-6 left-6 w-6 h-6 border-t font-mono text-[9px] translate-x-2 translate-y-2 opacity-50",
                        isDayMode
                          ? "border-l border-white text-white"
                          : "border-l border-white/30",
                      )}
                    />
                    <div
                      className={cn(
                        "absolute bottom-6 right-6 w-6 h-6 border-b font-mono text-[9px] -translate-x-2 -translate-y-2 opacity-50",
                        isDayMode
                          ? "border-r border-white text-white"
                          : "border-r border-white/30",
                      )}
                    />
                  </div>

                  {/* Floating HUD controls on top of image */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/10 opacity-0 group-hover:opacity-100 transition-all duration-500 flex flex-col justify-between p-8 backdrop-blur-[2px]">
                    <div className="flex justify-between items-start text-white">
                      <span className="text-[10px] bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/20 uppercase tracking-widest font-mono font-bold shadow-lg">
                        Signal: Valid
                      </span>
                      <span className="text-[10px] bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/20 uppercase tracking-widest font-mono font-bold shadow-lg">
                        Mode: Realtime
                      </span>
                    </div>
                    <div className="flex justify-center gap-6">
                      <button
                        onClick={() => setIsPlaying(!isPlaying)}
                        className={cn(
                          "w-16 h-16 rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all text-white backdrop-blur-md",
                          isDayMode
                            ? "bg-pink-500 hover:bg-pink-400"
                            : "bg-white/20 border border-white/30 hover:bg-white/30",
                        )}
                      >
                        {isPlaying ? (
                          <Pause className="fill-current w-7 h-7" />
                        ) : (
                          <Play className="fill-current w-7 h-7" />
                        )}
                      </button>
                      <button
                        onClick={() => setImage(null)}
                        className={cn(
                          "w-16 h-16 rounded-full flex items-center justify-center border hover:scale-110 active:scale-95 transition-all text-white backdrop-blur-md",
                          isDayMode
                            ? "bg-slate-900/50 border-white/20 hover:bg-slate-900/70"
                            : "bg-white/10 border-white/20 hover:bg-white/20",
                        )}
                      >
                        <RefreshCcw className="w-7 h-7" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Cinematic Branding */}
        <div
          className={cn(
            "absolute inset-x-0 bottom-12 pointer-events-none flex flex-col items-center justify-center select-none uppercase font-black overflow-hidden whitespace-nowrap",
            isDayMode
              ? "opacity-[0.02] text-pink-900"
              : "opacity-[0.03] text-white",
          )}
        >
          <div className="text-[25vw] leading-[0.8] shrink-0 tracking-tighter">
            DISTORTION
          </div>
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
                    <circle
                      cx="80"
                      cy="80"
                      r="76"
                      stroke="currentColor"
                      strokeWidth="2"
                      fill="transparent"
                      className="text-white/5"
                    />
                    <circle
                      cx="80"
                      cy="80"
                      r="76"
                      stroke="currentColor"
                      strokeWidth="2"
                      fill="transparent"
                      strokeDasharray={477}
                      strokeDashoffset={477 * (1 - exportProgress)}
                      className="text-white transition-all duration-300 shadow-[0_0_20px_white]"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-black tabular-nums tracking-tighter">
                      {Math.round(exportProgress * 100)}%
                    </span>
                    <span className="text-[9px] uppercase tracking-[0.2em] opacity-40 font-bold mt-1">
                      Synthesis
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="text-3xl font-bold tracking-tight">
                    Molecular Reordering
                  </h2>
                  <p className="text-sm text-white/40 leading-relaxed max-w-xs mx-auto">
                    Encoding frames within the browser's secured sandbox.
                    Precision synthesis in progress.
                  </p>
                </div>

                <div className="flex items-center justify-center gap-8 text-[10px] font-mono text-white/20 uppercase tracking-widest">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4" /> V-Buffer
                  </div>
                  <div className="flex items-center gap-3 w-px h-4 bg-white/10" />
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4" /> Core-WASM
                  </div>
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

function ControlSlider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  suffix = "",
  isDayMode,
}: any) {
  return (
    <div className="group space-y-3">
      <div
        className={cn(
          "flex justify-between items-center text-[10px] font-bold uppercase tracking-widest transition-colors",
          isDayMode ? "text-slate-400" : "text-white/40",
        )}
      >
        <span
          className={cn(
            "transition-colors",
            isDayMode
              ? "group-hover:text-pink-500"
              : "group-hover:text-white/60",
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            "font-mono px-1.5 py-0.5 rounded shadow-sm",
            isDayMode
              ? "bg-white text-slate-600 border border-slate-100"
              : "bg-white/5 text-white",
          )}
        >
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={cn(
          "w-full h-[4px] rounded-lg appearance-none cursor-pointer transition-all outline-none",
          isDayMode
            ? "bg-pink-100 accent-pink-500 hover:accent-pink-400"
            : "bg-white/10 accent-white hover:accent-yellow-400",
        )}
      />
    </div>
  );
}

function Toggle({ active, onChange, isDayMode }: any) {
  return (
    <button
      onClick={onChange}
      className={cn(
        "w-[40px] h-6 rounded-full transition-all relative border",
        isDayMode
          ? active
            ? "bg-pink-500 border-pink-500 shadow-[0_0_10px_rgba(236,72,153,0.3)]"
            : "bg-slate-200 border-slate-200"
          : active
            ? "bg-white border-white/10"
            : "bg-transparent border-white/10",
      )}
    >
      <div
        className={cn(
          "absolute top-[3px] left-[3px] w-[16px] h-[16px] rounded-full transition-all duration-300 shadow-sm",
          isDayMode
            ? active
              ? "translate-x-4 bg-white"
              : "bg-white"
            : active
              ? "translate-x-4 bg-black"
              : "bg-white/40",
        )}
      />
    </button>
  );
}
