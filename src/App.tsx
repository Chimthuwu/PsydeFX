import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Upload, Settings2, Download, Play, Pause, RefreshCcw, Zap, Layers,
  ImageIcon, Loader2, CheckCircle2, XCircle, Smartphone, Sparkles, Sun, Moon,
  Sliders, Monitor, Cpu, Radio, AlignLeft, LayoutPanelLeft, Workflow, Wand2,
  Video, Palette, Contrast, Droplet, Wind, CassetteTape, Waves, Ghost, Activity
} from "lucide-react";
import { motion, AnimatePresence, Reorder } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { PRESETS, DEFAULT_PARAMS, GRADIENTS } from "./constants";
import { FXParams, ExportSettings, ExportFormat, BlendMode, MaskType } from "./types";
import { fxProcessor, FXProcessor } from "./services/fxEngine";
import { LayerCompositor, type ArtworkLayer } from "./services/layerCompositor";
import { videoExportService } from "./videoExportService";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Compact, framer-like inspector slider
function InspectorSlider({ label, value, paramKey, params, setParams, min, max, step = 0.01, onChange, suffix = "", isDayMode }: any) {
  const [showAuto, setShowAuto] = React.useState(false);
  const percentage = ((value - min) / (max - min)) * 100;
  const auto = params?.automations?.[paramKey];

  return (
    <div className="flex flex-col gap-2 w-full">
      <div className={cn("flex justify-between items-center text-[10px] font-black tracking-widest uppercase", isDayMode ? "text-indigo-950/60" : "text-fuchsia-300/60")}>
        <div className="flex items-center gap-2">
           <span>{label}</span>
           {paramKey && (
             <button 
               onClick={() => setShowAuto(!showAuto)} 
               className={cn("p-1 rounded opacity-50 hover:opacity-100 transition-all", auto ? "opacity-100 text-cyan-400 drop-shadow-md" : "")}
               title="Automate with LFO"
             >
                <Activity className="w-3 h-3" />
             </button>
           )}
        </div>
        <span className="font-mono">
          {typeof value === 'number' ? value.toFixed(2) : value}{suffix}
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className={cn(
            "w-full h-1.5 rounded-full appearance-none cursor-pointer outline-none transition-all",
            isDayMode 
               ? "bg-indigo-100/50 [&::-webkit-slider-thumb]:bg-indigo-600" 
               : "bg-fuchsia-950/50 [&::-webkit-slider-thumb]:bg-cyan-400"
          )}
          style={{
            background: isDayMode 
               ? `linear-gradient(to right, #4f46e5 ${percentage}%, rgba(79, 70, 229, 0.1) ${percentage}%)`
               : `linear-gradient(to right, #22d3ee ${percentage}%, rgba(34, 211, 238, 0.1) ${percentage}%)`
          }}
        />
        {/* Animated indicator showing the LFO offset */}
        {auto && (
          <motion.div
             className={cn("absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full pointer-events-none shadow-lg", isDayMode ? "bg-pink-500" : "bg-white")}
             initial={{ 
               left: `calc(${Math.max(0, percentage - (auto.depth / (max - min)) * 100)}%)`
             }}
             animate={{ 
               left: `calc(${Math.min(100, percentage + (auto.depth / (max - min)) * 100)}%)`
             }}
             transition={{
                duration: (1 / auto.speed) / 2, // Half cycle since it reverses
                repeat: Infinity,
                repeatType: (auto.type === 'sine' || auto.type === 'triangle') ? 'reverse' : 'loop',
                ease: auto.type === 'sine' ? 'easeInOut' : 'linear'
             }}
          />
        )}
      </div>
      
      <AnimatePresence>
        {showAuto && paramKey && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }} 
            animate={{ opacity: 1, height: 'auto' }} 
            exit={{ opacity: 0, height: 0 }} 
            className="flex flex-col gap-3 p-3 mt-1 rounded-xl border overflow-hidden"
            style={{
              borderColor: isDayMode ? 'rgba(79,70,229,0.1)' : 'rgba(217,70,239,0.2)',
              backgroundColor: isDayMode ? 'rgba(79,70,229,0.03)' : 'rgba(0,0,0,0.2)'
            }}
          >
             <div className="flex items-center justify-between mb-1">
                <span className={cn("text-[9px] uppercase font-black tracking-widest", isDayMode ? "text-indigo-900" : "text-fuchsia-300")}>LFO Automation</span>
                <InspectorToggle 
                   active={!!auto} 
                   onChange={() => {
                     const newAuto = { ...(params.automations || {}) };
                     if (auto) delete newAuto[paramKey];
                     else newAuto[paramKey] = { type: 'sine', speed: 1.0, depth: (max - min) * 0.2 };
                     setParams({ ...params, automations: newAuto });
                   }} 
                   isDayMode={isDayMode} 
                />
             </div>
             {auto && (
               <div className="flex flex-col gap-3 pl-2 border-l-2" style={{ borderColor: isDayMode ? 'rgba(79,70,229,0.2)' : 'rgba(34,211,238,0.3)'}}>
                 <InspectorSelect label="Waveform" value={auto.type} options={['sine', 'triangle', 'saw', 'square']} onChange={(v:any) => setParams({...params, automations: {...params.automations, [paramKey]: {...auto, type: v}}})} isDayMode={isDayMode} />
                 <InspectorSlider label="Speed" value={auto.speed} min={0.1} max={10} step={0.1} suffix=" Hz" onChange={(v:any) => setParams({...params, automations: {...params.automations, [paramKey]: {...auto, speed: v}}})} isDayMode={isDayMode} />
                 <InspectorSlider label="Amplitude" value={auto.depth} min={0} max={(max - min)} onChange={(v:any) => setParams({...params, automations: {...params.automations, [paramKey]: {...auto, depth: v}}})} isDayMode={isDayMode} />
               </div>
             )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function InspectorSelect({ label, value, options, onChange, isDayMode }: any) {
  return (
    <div className="flex flex-col gap-2 w-full">
       <span className={cn("text-[10px] font-black tracking-widest uppercase", isDayMode ? "text-indigo-950/60" : "text-fuchsia-300/60")}>{label}</span>
       <div className="grid grid-cols-2 gap-1">
          {options.map((opt: string) => (
            <button
              key={opt}
              onClick={() => onChange(opt)}
              className={cn(
                "py-1.5 text-[9px] font-black uppercase tracking-tighter rounded-md border transition-all",
                value === opt
                  ? (isDayMode ? "bg-indigo-600 text-white border-indigo-600 shadow-md" : "bg-cyan-400 text-black border-cyan-400 shadow-glow-cyan")
                  : (isDayMode ? "bg-white border-indigo-100 text-indigo-950/40 hover:border-indigo-200" : "bg-fuchsia-950/40 border-fuchsia-500/10 text-fuchsia-300/40 hover:border-fuchsia-500/30")
              )}
            >
              {opt.replace('-', ' ')}
            </button>
          ))}
       </div>
    </div>
  );
}

function InspectorColorPicker({ label, value, onChange, isDayMode }: any) {
  return (
    <div className="flex items-center justify-between w-full">
      <span className={cn("text-xs font-black tracking-wide", isDayMode ? "text-indigo-950" : "text-fuchsia-200")}>{label}</span>
      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] opacity-60 uppercase">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-8 rounded-lg overflow-hidden cursor-pointer border-none p-0 bg-transparent"
        />
      </div>
    </div>
  );
}

function InspectorToggle({ active, onChange, isDayMode }: any) {
  return (
    <button
      onClick={onChange}
      className={cn(
        "w-12 h-6 rounded-full transition-all relative border-2",
        active 
          ? (isDayMode ? "bg-indigo-950 border-transparent kawaii-shadow" : "bg-cyan-500 border-transparent synthwave-shadow") 
          : (isDayMode ? "bg-white/20 border-white/40" : "bg-fuchsia-950/50 border-fuchsia-500/20")
      )}
    >
      <div
        className={cn(
          "absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all shadow-md",
          active ? "left-[calc(100%-2px-1rem)]" : "left-[2px]"
        )}
      />
    </button>
  );
}

// Redesigned Effect Module for the Right Inspector
function InspectorModule({
  icon: Icon,
  label,
  active,
  onToggle,
  expanded,
  onExpand,
  children,
  isDayMode,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onToggle: () => void;
  expanded: boolean;
  onExpand: () => void;
  children: React.ReactNode;
  isDayMode: boolean;
}) {
  return (
    <div className={cn(
      "border-b transition-colors",
      isDayMode ? "border-white/50" : "border-fuchsia-500/20",
      expanded && (isDayMode ? "bg-white/20" : "bg-fuchsia-900/10")
    )}>
      <div className="flex items-center justify-between p-4 select-none">
        <button 
          className="flex flex-1 items-center gap-3 text-left group"
          onClick={onExpand}
        >
          <div className={cn(
            "p-2 rounded-xl transition-all shadow-sm",
            active 
              ? (isDayMode ? "bg-white text-indigo-950 border border-white" : "bg-cyan-900/50 text-cyan-300 border border-cyan-500/30")
              : (isDayMode ? "bg-white/40 text-indigo-900/60 border border-white/40 group-hover:scale-105" : "bg-fuchsia-950/50 text-fuchsia-400 border border-fuchsia-500/20 group-hover:scale-105")
          )}>
            <Icon className="w-4 h-4" />
          </div>
          <span className={cn(
            "text-sm font-bold tracking-tight transition-colors",
            active 
              ? (isDayMode ? "text-indigo-950" : "text-cyan-300")
              : (isDayMode ? "text-indigo-900/60" : "text-fuchsia-300")
          )}>
            {label}
          </span>
        </button>
        <div className="flex items-center gap-2">
          <InspectorToggle active={active} onChange={onToggle} isDayMode={isDayMode} />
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
            <div className="p-4 pt-1 space-y-5">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  const [image, setImage] = useState<HTMLImageElement | HTMLVideoElement | null>(null);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const [singleParams, setSingleParams] = useState<FXParams>(DEFAULT_PARAMS);
  const [layers, setLayers] = useState<ArtworkLayer[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const selected = layers.find(l => l.id === selectedId);
  const params = selected?.params ?? singleParams;
  const setParams = (next: FXParams) => {
    if (selected) setLayers(old => old.map(l => l.id === selected.id ? {...l, params: next} : l));
    else setSingleParams(next);
  };
  const compositor = useRef<LayerCompositor | null>(null);
  const [duration, setDuration] = useState(4);
  const [exportFps, setExportFps] = useState(24);
  const addLayers = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      const added = await Promise.all(Array.from(files).map(async file => {
        const url = URL.createObjectURL(file);
        const source = new Image();
        try { source.src = url; await source.decode(); }
        finally { URL.revokeObjectURL(url); }
        return {id: crypto.randomUUID(), name: file.name, source, visible: true, opacity: 1, params: structuredClone(DEFAULT_PARAMS)};
      }));
      const base = !layers.length && image instanceof HTMLImageElement
        ? [{id: crypto.randomUUID(), name: 'Original', source: image, visible: true, opacity: 1, params: structuredClone(params)}] : layers;
      setLayers([...base, ...added]);
      setSelectedId(added[added.length - 1].id);
      setImage(added[0].source);
      setIsPlaying(true);
      setActivePreset('');
      stopWebcam();
    } catch (error) { alert('Could not import image layers: ' + String(error)); }
  };
  const moveLayer = (id: string, delta: number) => setLayers(old => {
    const i = old.findIndex(l => l.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= old.length) return old;
    const next = [...old]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });
  const [isPlaying, setIsPlaying] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState<string>("");
  const [exportError, setExportError] = useState<string | null>(null);
  const [gifQuality, setGifQuality] = useState<'none' | 'high' | 'medium' | 'low'>('none');
  const [activePreset, setActivePreset] = useState<string>("");
  const [expandedId, setExpandedId] = useState<string | null>("glitch");
  const [leftRailOpen, setLeftRailOpen] = useState(() => window.innerWidth >= 1024);
  const [rightRailOpen, setRightRailOpen] = useState(() => window.innerWidth >= 1024);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [gifConfigsVisible, setGifConfigsVisible] = useState(false);

  const [isDayMode, setIsDayMode] = useState(() => {
    const saved = localStorage.getItem("psydefx-theme");
    return saved ? saved === "day" : false; // Default to dark mode for pro app
  });

  const toggleTheme = () => {
    const newMode = !isDayMode;
    setIsDayMode(newMode);
    localStorage.setItem("psydefx-theme", newMode ? "day" : "night");
  };

  useEffect(() => {
    document.documentElement.className = isDayMode ? "light" : "dark";
  }, [isDayMode]);

  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const imageUrl = searchParams.get('image');
    if (imageUrl) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        setImage(img);
        setParams(DEFAULT_PARAMS);
        setActivePreset("");
        
        const MAX_DIM = 1200;
        let w = img.width;
        let h = img.height;
        if (w > MAX_DIM || h > MAX_DIM) {
           const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
           w = Math.floor(w * ratio);
           h = Math.floor(h * ratio);
        }
        
        const canvas = canvasRef.current;
        if (canvas) {
           canvas.width = w;
           canvas.height = h;
        }

        fxProcessor.resize(w, h);
        fxProcessor.setSource(img);
      };
      img.src = imageUrl;
    }
  }, []);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pipCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [inspectorTab, setInspectorTab] = useState('adjustments');
  const [leftTab, setLeftTab] = useState('layers');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({x:0,y:0});
  const dragOrigin = useRef<{x:number,y:number,px:number,py:number}|null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const requestRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(performance.now());
  const abortControllerRef = useRef<AbortController | null>(null);

  // Stop Webcam
  const stopWebcam = useCallback(() => {
    if (webcamStream) {
      webcamStream.getTracks().forEach(track => track.stop());
      setWebcamStream(null);
    }
  }, [webcamStream]);

  // Handle Preset Change
  const applyPreset = (id: string) => {
    if (activePreset === id) {
      setParams({ ...DEFAULT_PARAMS, renderScale: params.renderScale, effectOrder: params.effectOrder });
      setActivePreset("");
      return;
    }
    const preset = PRESETS.find((p) => p.id === id);
    if (preset) {
      setParams({ ...preset.params, renderScale: params.renderScale, effectOrder: params.effectOrder });
      setActivePreset(id);
    }
  };

  const handleWebcamToggle = async () => {
    if (webcamStream) {
      stopWebcam();
      setImage(null); setLayers([]); setSelectedId(""); compositor.current = null;
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
        setWebcamStream(stream);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          
          const handleReady = () => {
             if (videoRef.current && videoRef.current.videoWidth > 0) {
                 videoRef.current.play().catch(e => console.error("Webcam play error", e));
                 setImage(videoRef.current);
                 setParams({ ...DEFAULT_PARAMS, renderScale: params.renderScale, effectOrder: params.effectOrder });
                 setActivePreset("");
                 
                 let w = videoRef.current.videoWidth;
                 let h = videoRef.current.videoHeight;
                 const MAX_DIM = 1200;
                 if (w > MAX_DIM || h > MAX_DIM) {
                   const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
                   w = Math.floor(w * ratio);
                   h = Math.floor(h * ratio);
                 }
                 if (canvasRef.current) {
                    canvasRef.current.width = w;
                    canvasRef.current.height = h;
                 }
                 fxProcessor.resize(w, h);
                 fxProcessor.setSource(videoRef.current);
                 
                 videoRef.current.removeEventListener('loadeddata', handleReady);
                 videoRef.current.removeEventListener('playing', handleReady);
             }
          };

          videoRef.current.addEventListener('loadeddata', handleReady);
          videoRef.current.addEventListener('playing', handleReady);
        }
      } catch (err) {
        console.error("Error accessing webcam", err);
        alert("Failed to access webcam.");
      }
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
        stopWebcam();
        setImage(img);
        setParams({ ...DEFAULT_PARAMS, renderScale: params.renderScale, effectOrder: params.effectOrder });
        setActivePreset("");
        
        // Define bounded resolution for fxProcessor
        const MAX_DIM = 1200;
        let w = img.width;
        let h = img.height;
        if (w > MAX_DIM || h > MAX_DIM) {
           const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
           w = Math.floor(w * ratio);
           h = Math.floor(h * ratio);
        }
        
        const canvas = canvasRef.current;
        if (canvas) {
           canvas.width = w;
           canvas.height = h;
        }

        fxProcessor.resize(w, h);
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
        
        if (layers.length) {
          if (!compositor.current) compositor.current = new LayerCompositor(layers);
          compositor.current.setLayers(layers);
        }
        const resultCanvas = layers.length ? compositor.current!.process(params, elapsed) : fxProcessor.process(params, elapsed);
        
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

        if (pipCanvasRef.current) {
          if (pipCanvasRef.current.width !== resultCanvas.width)
            pipCanvasRef.current.width = resultCanvas.width;
          if (pipCanvasRef.current.height !== resultCanvas.height)
            pipCanvasRef.current.height = resultCanvas.height;

          const pipCtx = pipCanvasRef.current.getContext("2d");
          if (pipCtx) {
            pipCtx.imageSmoothingEnabled = true;
            pipCtx.clearRect(0, 0, resultCanvas.width, resultCanvas.height);
            pipCtx.drawImage(resultCanvas, 0, 0);
          }
        }
      }
      requestRef.current = requestAnimationFrame(animate);
    },
    [isPlaying, image, params, layers]
  );

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [animate]);

  // Export Logic
  const handleCancelExport = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setExporting(false);
      setExportStatus("Aborted");
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && exporting) {
        handleCancelExport();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exporting, handleCancelExport]);

  const handleExport = async (format: ExportFormat) => {
    const durationSetting = duration;
    if (!image) return;
    
    // Initialize AbortController
    const controller = new AbortController();
    abortControllerRef.current = controller;
    
    setExporting(true);
    setExportProgress(0);
    setExportStatus("Initializing Exporter...");
    setExportError(null);

    try {
      setExportStatus("Loading FFmpeg Core...");
      await videoExportService.load();
      
      setExportStatus("Generating Frames...");
      
      const isGif = format === 'gif';
      
      let duration = Math.max(0.5, Math.min(30, Number.isFinite(durationSetting) ? durationSetting : 4));
      let fps = Math.max(1, Math.min(60, Math.round(exportFps || 24)));
      
      // Limit to max 200 frames for GIF
      if (isGif && (duration * fps) > 200) {
          duration = Math.floor(200 / fps);
      }

      const settings: ExportSettings = {
        format,
        duration,
        fps,
        scale: isGif ? (gifQuality === 'low' ? 0.5 : gifQuality === 'medium' ? 0.75 : 1) : 1,
        quality: 23,
        gifColors: gifQuality === 'low' ? 64 : gifQuality === 'medium' ? 128 : 256,
        gifDither: gifQuality === 'none' ? 'sierra2' : (gifQuality === 'low' ? 'bayer' : 'sierra2'),
      };

      const exportProcessor = new FXProcessor();
      exportProcessor.setSource(image);
      const blob = await videoExportService.export(
        layers.length ? new LayerCompositor(layers.map(l => ({...l, params: structuredClone(l.params)}))) : exportProcessor,
        structuredClone(params),
        settings,
        (p) => {
          setExportProgress(p);
          if (p < 0.8) setExportStatus("Rendering Frames...");
          else if (p < 1) setExportStatus("Encoding File...");
          else setExportStatus("Complete!");
        },
        controller.signal
      );

      setExportStatus("Downloading...");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `PsydeFX-${Date.now()}.${format}`;
      a.click();
      
      setTimeout(() => {
        if (!controller.signal.aborted) setExporting(false);
      }, 1000);
    } catch (err) {
      if (err instanceof Error && err.message === 'Export aborted') {
        console.log("Export cancelled by user");
        return;
      }
      console.error(err);
      setExportError(err instanceof Error ? err.message : "An unknown error occurred during export.");
      setExportStatus("Failed");
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleExportStill = () => {
    if (!canvasRef.current || !image) return;
    try {
      const dataUrl = canvasRef.current.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `PsydeFX-Still-${Date.now()}.png`;
      a.click();
      setShowExportOptions(false);
    } catch (err) {
      console.error(err);
    }
  };

  const isDayModeState = isDayMode; // for use in motion components

  return (
    <div
      className={cn(
        "flex h-screen w-full overflow-hidden transition-colors duration-300 relative",
        isDayMode ? "light-gradient-bg text-indigo-950 font-sans" : "dark-gradient-bg text-fuchsia-50 font-mono"
      )}
    >
      {/* Floating PIP Window */}
      <AnimatePresence>
        {false && image && (leftRailOpen || rightRailOpen) && (
          <motion.div
            drag
            dragMomentum={false}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className={cn(
              "absolute bottom-6 z-[100] w-32 rounded-2xl border-2 overflow-hidden shadow-2xl origin-bottom-left backdrop-blur-xl pointer-events-auto cursor-grab active:cursor-grabbing",
              isDayMode ? "border-pink-200 bg-white/40 kawaii-shadow" : "border-cyan-400/50 bg-fuchsia-950/40 synthwave-shadow"
            )}
            style={{
              left: !isMobile && leftRailOpen ? 260 + 24 : 24,
              aspectRatio: `${'videoWidth' in image ? image.videoWidth : image.width} / ${'videoHeight' in image ? image.videoHeight : image.height}`,
              transition: 'left 0.3s ease-in-out, background-color 0.3s, border-color 0.3s'
            }}
          >
            <canvas ref={pipCanvasRef} className="w-full h-full block object-contain pointer-events-none" />
          </motion.div>
        )}
      </AnimatePresence>

      <video ref={videoRef} style={{ position: 'absolute', opacity: 0, width: 1, height: 1, pointerEvents: 'none' }} autoPlay playsInline muted />

      {/* Left Tool Rail - Presets */}
      <AnimatePresence initial={false}>
        {leftRailOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLeftRailOpen(false)}
              className="absolute inset-0 z-40 bg-black/20 backdrop-blur-sm lg:hidden pointer-events-auto"
            />
            <motion.aside
              initial={{ x: -260, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -260, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={cn(
                "w-[260px] h-full flex flex-col flex-shrink-0 z-50 transition-colors absolute lg:relative left-0 inset-y-0 shadow-2xl lg:shadow-none",
                isDayMode ? "glass-panel-light border-r border-white/50" : "glass-panel-dark border-r border-fuchsia-500/20"
              )}
            >
            <div className={cn(
              "h-16 px-6 flex items-center gap-3 border-b shrink-0",
              isDayMode ? "border-white/50" : "border-fuchsia-500/20"
            )}>
              <div className="flex items-center gap-2">
                <div className={cn(
                  "w-32 h-10 rounded-xl flex items-center justify-center overflow-hidden relative group cursor-pointer transition-all hover:scale-105 active:scale-95",
                  isDayMode ? "bg-white/40" : "bg-transparent"
                )}>
                  <span className="font-black tracking-widest text-lg">PSYDEFX</span>
                </div>
              </div>
            </div>

            {/* Presets List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-6">
              <div className="flex gap-2 text-xs font-bold">{["layers","presets"].map(t=><button key={t} onClick={()=>setLeftTab(t)} className={cn("flex-1 p-2 border rounded",leftTab===t && "border-cyan-400 text-cyan-400")}>{t.toUpperCase()}</button>)}</div>
              <section hidden={leftTab !== "layers"} className="space-y-2 text-xs">
                <h2 className="font-bold uppercase tracking-widest">Layers (bottom to top)</h2>
                <label className="block cursor-pointer border rounded-lg p-2">+ Add image layers<input type="file" accept="image/*" multiple className="hidden" onChange={e => { void addLayers(e.target.files); e.target.value = ''; }} /></label>
                {layers.map(l => <div key={l.id} className={cn("border rounded-lg p-2 space-y-1", selectedId === l.id && "border-cyan-400")}>
                  <button className="w-full text-left truncate font-bold" onClick={() => {setSelectedId(l.id); setActivePreset('');}}>{l.name}</button>
                  <input aria-label="Layer name" className="w-full bg-transparent border rounded" value={l.name} onChange={e => setLayers(old => old.map(x => x.id === l.id ? {...x, name:e.target.value} : x))}/>
                  <div className="flex gap-2 items-center">
                    <input aria-label="Layer visibility" type="checkbox" checked={l.visible} onChange={e => setLayers(old => old.map(x => x.id === l.id ? {...x, visible:e.target.checked} : x))}/>
                    <button title="Move down" onClick={() => moveLayer(l.id,-1)}>↓</button>
                    <button title="Move up" onClick={() => moveLayer(l.id,1)}>↑</button>
                    <button onClick={() => { const id = crypto.randomUUID(); setLayers(old => [...old,{...l,id,name:l.name+' copy',params:structuredClone(l.params)}]);setSelectedId(id); }}>Copy</button>
                    <button disabled={layers.length === 1} onClick={() => { const next=layers.filter(x=>x.id!==l.id);setLayers(next);if(selectedId===l.id)setSelectedId(next[0]?.id || ''); }}>Delete</button>
                  </div>
                  <label>Opacity <input type="range" min="0" max="1" step="0.01" value={l.opacity} onChange={e => setLayers(old => old.map(x => x.id === l.id ? {...x, opacity:Number(e.target.value)} : x))}/></label>
                </div>)}
                <label className="block">Duration (s) <input className="w-16 bg-transparent border" type="number" min="0.5" max="30" step="0.5" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label>
                <label className="block">FPS <input className="w-16 bg-transparent border" type="number" min="1" max="60" value={exportFps} onChange={e=>setExportFps(Number(e.target.value))}/></label>
              </section>
              <div hidden={leftTab !== "presets"}>
                <div className="px-5 mb-4 mt-2">
                  <span className={cn(
                    "text-xs uppercase tracking-widest font-black opacity-60",
                    isDayMode ? "text-indigo-950" : "text-fuchsia-300"
                  )}>
                    Library
                  </span>
                </div>
                <div className="space-y-0.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => applyPreset(p.id)}
                      className={cn(
                        "w-full flex items-center gap-4 px-4 py-3 rounded-2xl text-sm font-bold transition-all group",
                        activePreset === p.id
                          ? (isDayMode ? "bg-white text-indigo-950 kawaii-shadow scale-[1.02]" : "bg-fuchsia-900/40 border border-fuchsia-500/50 text-cyan-300 synthwave-shadow scale-[1.02]")
                          : (isDayMode ? "text-indigo-950/70 hover:bg-white/40 hover:text-indigo-950" : "text-fuchsia-200/60 hover:bg-fuchsia-900/30 hover:text-fuchsia-100")
                      )}
                    >
                      <Layers className={cn(
                        "w-5 h-5 transition-transform group-hover:scale-110", 
                        activePreset === p.id 
                          ? (isDayMode ? "text-pink-500" : "text-cyan-400")
                          : "opacity-70"
                      )} />
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer / Utilities */}
            <div className={cn(
              "p-4 border-t",
              isDayMode ? "border-white/50" : "border-fuchsia-500/20"
            )}>
              <button
                onClick={toggleTheme}
                className={cn(
                  "w-full flex justify-center items-center gap-3 px-4 py-3 rounded-full text-sm font-bold transition-all",
                  isDayMode ? "bg-white/30 text-indigo-950 hover:bg-white/50 hover:kawaii-shadow" : "bg-fuchsia-900/30 text-fuchsia-100 hover:bg-fuchsia-800/50 hover:synthwave-shadow border border-fuchsia-500/20"
                )}
              >
                {isDayMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                {isDayMode ? "Night Mode" : "Light Mode"}
              </button>
            </div>
          </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Central Infinite Canvas */}
      <main className="flex-1 relative flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top toolbar */}
        <div className="absolute top-0 inset-x-0 h-14 px-4 flex items-center justify-between z-10 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              onClick={() => setLeftRailOpen(!leftRailOpen)}
              className={cn(
                "p-1.5 rounded-md transition-colors border",
                isDayMode ? "bg-white/80 border-slate-200 text-slate-500 hover:bg-slate-50" : "bg-black/20 border-white/10 text-slate-400 hover:bg-white/10 backdrop-blur-md"
              )}
            >
              <LayoutPanelLeft className="w-4 h-4" />
            </button>
          </div>
          
          <div className="pointer-events-auto flex items-center gap-2">
            {image && (
              <div className={cn(
                "px-2.5 py-1 rounded-md text-[10px] font-mono tracking-wide flex items-center gap-2 border shadow-sm",
                isDayMode ? "bg-white/80 border-slate-200 text-slate-500" : "bg-black/20 border-white/10 text-slate-400 backdrop-blur-md"
              )}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {'videoWidth' in image ? image.videoWidth : image.width} × {'videoHeight' in image ? image.videoHeight : image.height}
              </div>
            )}
            <button
              onClick={() => setRightRailOpen(!rightRailOpen)}
              className={cn(
                "p-1.5 rounded-md transition-colors border backdrop-blur-md",
                isDayMode ? "bg-white/80 border-slate-200 text-slate-500 hover:bg-slate-50" : "bg-black/20 border-white/10 text-slate-400 hover:bg-white/10"
              )}
            >
              <Settings2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Canvas Area Pattern */}
        <div 
          className="absolute inset-0 bg-[radial-gradient(var(--dot-color)_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none"
          style={{ "--dot-color": isDayMode ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.03)" } as React.CSSProperties}
        />

        <div className="w-full h-full flex items-center justify-center p-6 md:p-12 relative z-0">
          <AnimatePresence mode="wait">
            {!image ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="w-full max-w-sm relative"
              >
                {/* Glow effect back */}
                <div className={cn(
                  "absolute inset-0 opacity-40 blur-[80px] rounded-full transition-opacity duration-500 group-hover:opacity-60",
                  !isDayMode ? "bg-cyan-500/40" : "bg-pink-400/40"
                )} />
                <label className={cn(
                  "relative flex flex-col items-center justify-center p-16 rounded-[2.5rem] border-2 border-dashed transition-all duration-300 cursor-pointer group backdrop-blur-xl",
                  isDayMode 
                    ? "border-pink-200 bg-white/60 hover:border-pink-400 hover:bg-white/90 kawaii-shadow" 
                    : "border-fuchsia-500/30 bg-fuchsia-950/40 hover:border-cyan-400/60 hover:bg-fuchsia-900/60 synthwave-shadow"
                )}>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    multiple
                    onChange={(e) => e.target.files && e.target.files.length > 1 ? void addLayers(e.target.files) : handleUpload(e)}
                  />
                  <div className={cn(
                    "w-20 h-20 rounded-[2rem] flex items-center justify-center mb-6 transition-all duration-500 group-hover:-translate-y-2 group-hover:scale-110 shadow-lg",
                    isDayMode ? "bg-gradient-to-tr from-pink-300 to-amber-200 text-white" : "bg-gradient-to-tr from-cyan-500 to-fuchsia-600 text-white"
                  )}>
                    <Upload className="w-8 h-8" />
                  </div>
                  <h3 className={cn(
                    "text-2xl font-black mb-2 tracking-tight",
                    isDayMode ? "text-indigo-950" : "text-cyan-300 neon-text-dark"
                  )}>Upload Media</h3>
                  <p className={cn(
                    "text-sm text-center font-medium opacity-80",
                    isDayMode ? "text-indigo-900/80" : "text-fuchsia-200"
                  )}>
                    Drag and drop or click to browse
                  </p>
                </label>
                
                <button
                  onClick={handleWebcamToggle}
                  className={cn(
                    "mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-2xl border-2 font-black tracking-wide transition-all shadow-md",
                    isDayMode 
                      ? "border-pink-200 bg-white hover:bg-pink-50 text-pink-600 kawaii-shadow"
                      : "border-cyan-500/30 bg-fuchsia-950/40 hover:bg-cyan-900/40 text-cyan-400 synthwave-shadow"
                  )}
                >
                  <Video className="w-5 h-5" />
                  Use Webcam
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="canvas"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="w-full h-full flex flex-col items-center justify-center relative"
              >
                <div
                  ref={containerRef}
                  onWheel={e=>setZoom(z=>Math.max(0.1,Math.min(16,z*Math.exp(-e.deltaY*0.001))))}
                  onPointerDown={e=>{if(e.button!==0)return;dragOrigin.current={x:e.clientX,y:e.clientY,px:pan.x,py:pan.y};e.currentTarget.setPointerCapture(e.pointerId);}}
                  onPointerMove={e=>{const d=dragOrigin.current;if(d)setPan({x:d.px+e.clientX-d.x,y:d.py+e.clientY-d.y});}}
                  onPointerUp={()=>{dragOrigin.current=null;}}
                  onPointerCancel={()=>{dragOrigin.current=null;}}
                  className={cn(
                    "relative overflow-hidden flex items-center justify-center w-full h-full shrink-1 transition-all border-4 rounded-[2rem]",
                    isDayMode ? "border-white/60 kawaii-shadow bg-white/40" : "border-fuchsia-500/30 synthwave-shadow bg-fuchsia-950/20"
                  )}
                >
                  <canvas ref={canvasRef} className="max-w-full max-h-full block object-contain pointer-events-none" style={{transform:`translate(${pan.x}px,${pan.y}px) scale(${zoom})`,backgroundImage:"conic-gradient(#777 25%, #aaa 0 50%, #777 0 75%, #aaa 0)",backgroundSize:"20px 20px"}} />
                </div>
                
                <div className="absolute top-3 left-1/2 -translate-x-1/2 flex gap-3 items-center rounded-lg bg-black/70 text-white px-3 py-2 text-xs">
                  <button onClick={()=>setZoom(z=>Math.max(.1,z/1.25))}>−</button><span>{Math.round(zoom*100)}% fit</span><button onClick={()=>setZoom(z=>Math.min(16,z*1.25))}>+</button><button onClick={()=>{setZoom(1);setPan({x:0,y:0});}}>Fit</button>
                </div>
                {/* Play controls float below canvas */}
                <div className={cn(
                  "absolute bottom-6 flex items-center gap-3 p-2 rounded-full shadow-2xl border-2 backdrop-blur-xl",
                  isDayMode ? "bg-white/80 border-white kawaii-shadow" : "bg-fuchsia-950/60 border-fuchsia-500/30 synthwave-shadow"
                )}>
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center transition-all scale-100 hover:scale-110",
                      isDayMode ? "bg-pink-100 text-pink-600 hover:bg-pink-200" : "bg-cyan-900/50 text-cyan-300 hover:bg-cyan-800/80"
                    )}
                  >
                    {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                  </button>
                  <div className={cn("w-1 h-1 rounded-full", isDayMode ? "bg-pink-200" : "bg-fuchsia-500/50")} />
                  <button
                    onClick={() => {
                        stopWebcam();
                        setImage(null);
                        setParams({ ...DEFAULT_PARAMS, renderScale: params.renderScale, effectOrder: params.effectOrder });
                        setActivePreset("");
                    }}
                    className={cn(
                      "w-12 h-12 rounded-full flex items-center justify-center transition-all scale-100 hover:scale-110",
                      isDayMode ? "bg-indigo-50 text-indigo-500 hover:bg-indigo-100" : "bg-fuchsia-900/40 text-fuchsia-300 hover:bg-fuchsia-800/60"
                    )}
                    title="Clear Image"
                  >
                    <RefreshCcw className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Export Overlay */}
        <AnimatePresence>
          {exporting && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md"
            >
              <div className={cn(
                "flex flex-col items-center p-8 rounded-3xl border shadow-2xl w-full max-w-sm mx-4",
                isDayMode ? "bg-white border-slate-200" : "bg-[#0a0a0c] border-white/10"
              )}>
                 {exportError ? (
                   <>
                     <XCircle className="w-12 h-12 text-pink-500 mb-4" />
                     <h3 className={cn("font-black text-lg mb-2", isDayMode ? "text-slate-900" : "text-white")}>
                       Export Failed
                     </h3>
                     <p className={cn("text-xs text-center mb-6 opacity-70", isDayMode ? "text-slate-500" : "text-slate-400")}>
                       {exportError.includes("SharedArrayBuffer") 
                         ? "This browser requires 'Open in new tab' to export video/GIF due to security restrictions." 
                         : exportError}
                     </p>
                     <button
                       onClick={() => setExporting(false)}
                       className={cn(
                         "px-6 py-2 rounded-xl text-sm font-black transition-all",
                         isDayMode ? "bg-indigo-950 text-white" : "bg-cyan-400 text-black shadow-[0_0_15px_rgba(34,211,238,0.5)]"
                       )}
                     >
                       Close
                     </button>
                   </>
                 ) : (
                   <>
                     <Loader2 className={cn("w-10 h-10 animate-spin mb-4", isDayMode ? "text-indigo-600" : "text-cyan-400")} />
                     <h3 className={cn("font-black text-lg mb-1 uppercase tracking-wider", isDayMode ? "text-slate-900" : "text-white")}>
                       {exportStatus}
                     </h3>
                     <p className={cn("text-[10px] font-bold uppercase tracking-widest mb-6 opacity-50", isDayMode ? "text-slate-500" : "text-slate-400")}>
                       {Math.round(exportProgress * 100)}% Complete
                     </p>
                     
                     <div className="w-full h-2 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden mb-2">
                        <motion.div 
                          className={cn("h-full rounded-full transition-all duration-300", isDayMode ? "bg-indigo-600" : "bg-cyan-400")} 
                          animate={{ width: `${exportProgress * 100}%` }}
                        />
                     </div>
                     <p className="text-[9px] text-center opacity-40 leading-relaxed mb-6">
                       Psychedelics are complex. <br/>
                       Please do not close this tab.
                     </p>
                     
                     <button
                       onClick={handleCancelExport}
                       className={cn(
                         "w-full py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 transition-all",
                         isDayMode 
                           ? "border-pink-200 text-pink-600 hover:bg-pink-50" 
                           : "border-fuchsia-500/30 text-fuchsia-400 hover:bg-fuchsia-900/30"
                       )}
                     >
                       Cancel Export (Esc)
                     </button>
                   </>
                 )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* Right Inspector - Controls */}
      <AnimatePresence initial={false}>
        {rightRailOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRightRailOpen(false)}
              className="absolute inset-0 z-40 bg-black/20 backdrop-blur-sm lg:hidden pointer-events-auto"
            />
            <motion.aside
              initial={{ x: 280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 280, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={cn(
                "w-[280px] h-full flex flex-col flex-shrink-0 z-50 transition-colors absolute lg:relative right-0 inset-y-0 shadow-2xl lg:shadow-none",
                isDayMode ? "glass-panel-light border-l border-white/50" : "glass-panel-dark border-l border-fuchsia-500/20"
              )}
            >
            {/* Header */}
            <div className={cn(
              "h-16 px-6 flex items-center justify-between border-b shrink-0",
              isDayMode ? "border-white/50" : "border-fuchsia-500/20"
            )}>
              <span className={cn("text-base font-black tracking-widest uppercase", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Inspector</span>
              <button
                onClick={() => setParams(DEFAULT_PARAMS)}
                className={cn(
                  "text-[10px] uppercase font-bold tracking-widest px-3 py-1.5 rounded-full transition-all border-2",
                  isDayMode 
                    ? "text-indigo-950 hover:bg-white/40 border-indigo-950/20 hover:border-indigo-950/40 kawaii-shadow" 
                    : "text-fuchsia-400 hover:text-cyan-300 hover:bg-fuchsia-900/50 border-fuchsia-500/30 hover:border-cyan-400/50 synthwave-shadow"
                )}
              >
                Reset
              </button>
            </div>

            <div className="flex gap-1 p-2 border-b text-xs">{["adjustments","effects","settings"].map(t=><button key={t} onClick={()=>setInspectorTab(t)} className={cn("flex-1 rounded p-2 capitalize",inspectorTab===t && "bg-cyan-500/20 text-cyan-400")}>{t}</button>)}</div>
            <div className="px-3 py-2 text-xs opacity-70">{selected?.name ?? "Current image"}</div>
            {/* Modules */}
            <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
              
<div hidden={inspectorTab !== "settings"}>              <div className="p-4 pt-6">
                <InspectorSlider
                   label="Render Scale (Performance)" value={params.renderScale} paramKey="renderScale" params={params} setParams={setParams} min={0.1} max={1} step={0.05}
                   onChange={(v: number) => setParams({ ...params, renderScale: v })} isDayMode={isDayMode}
                />
              </div>

</div><div hidden={inspectorTab !== "effects"}>              <InspectorModule
                icon={Workflow}
                label="Effect Chain Order"
                active={true}
                onToggle={() => {}}
                expanded={expandedId === "order"}
                onExpand={() => setExpandedId(expandedId === "order" ? null : "order")}
                isDayMode={isDayMode}
              >
                <Reorder.Group 
                  axis="y" 
                  values={params.effectOrder} 
                  onReorder={(newOrder) => setParams({ ...params, effectOrder: newOrder })} 
                  className="flex flex-col gap-2"
                >
                  {params.effectOrder.map((effect) => (
                    <Reorder.Item 
                      key={effect} 
                      value={effect} 
                      className={cn(
                        "flex items-center justify-between p-2 rounded-lg border text-xs font-bold uppercase tracking-widest cursor-grab active:cursor-grabbing",
                        isDayMode ? "bg-white border-indigo-100 text-indigo-950" : "bg-fuchsia-950/40 border-fuchsia-500/20 text-fuchsia-100"
                      )}
                    >
                      <span>{effect.replace('bgRemove', 'Chroma').replace('warp', 'Liquify')}</span>
                      <div className="flex gap-1 opacity-50">
                        <Workflow className="w-4 h-4" />
                      </div>
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              </InspectorModule>

</div><div hidden={inspectorTab !== "adjustments"}>              <InspectorModule
                icon={Contrast}
                label="Base Image"
                active={params.brightness !== 1 || params.contrast !== 1 || params.saturation !== 1 || params.hue !== 0}
                onToggle={() => setParams({ ...params, brightness: 1, contrast: 1, saturation: 1, hue: 0 })}
                expanded={expandedId === "base"}
                onExpand={() => setExpandedId(expandedId === "base" ? null : "base")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Brightness" value={params.brightness} paramKey="brightness" params={params} setParams={setParams} min={0} max={2}
                    onChange={(v: number) => setParams({ ...params, brightness: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Contrast" value={params.contrast} paramKey="contrast" params={params} setParams={setParams} min={0} max={2}
                    onChange={(v: number) => setParams({ ...params, contrast: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Saturation" value={params.saturation} paramKey="saturation" params={params} setParams={setParams} min={0} max={2}
                    onChange={(v: number) => setParams({ ...params, saturation: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Color Hue" value={params.hue} paramKey="hue" params={params} setParams={setParams} min={-180} max={180} step={1} suffix="°"
                    onChange={(v: number) => setParams({ ...params, hue: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule icon={Contrast} label="Extra FX / Blur & Colour" active={true} onToggle={() => setParams({...params, blurRadius:0,pixelSize:1,solarize:0,posterize:0,redGain:1,greenGain:1,blueGain:1,layerAlpha:1})} expanded={expandedId === "extraFX"} onExpand={() => setExpandedId(expandedId === "extraFX" ? null : "extraFX")} isDayMode={isDayMode}>
                <InspectorSlider label="Gaussian Blur" value={params.blurRadius ?? 0} paramKey="blurRadius" params={params} setParams={setParams} min={0} max={30} step={0.01} onChange={(v:number)=>setParams({...params,blurRadius:v})} isDayMode={isDayMode}/>
                <InspectorSlider label="Pixelation" value={params.pixelSize ?? 1} paramKey="pixelSize" params={params} setParams={setParams} min={1} max={64} step={1} onChange={(v:number)=>setParams({...params,pixelSize:v})} isDayMode={isDayMode}/>
                <InspectorSlider label="Solarisation" value={params.solarize ?? 0} paramKey="solarize" params={params} setParams={setParams} min={0} max={1} step={0.01} onChange={(v:number)=>setParams({...params,solarize:v})} isDayMode={isDayMode}/>
                <InspectorSlider label="Colour Quantisation" value={params.posterize ?? 0} paramKey="posterize" params={params} setParams={setParams} min={0} max={32} step={1} onChange={(v:number)=>setParams({...params,posterize:v})} isDayMode={isDayMode}/>
                <InspectorSlider label="Red Gain" value={params.redGain ?? 1} paramKey="redGain" params={params} setParams={setParams} min={0} max={2} step={0.01} onChange={(v:number)=>setParams({...params,redGain:v})} isDayMode={isDayMode}/>
                <InspectorSlider label="Green Gain" value={params.greenGain ?? 1} paramKey="greenGain" params={params} setParams={setParams} min={0} max={2} step={0.01} onChange={(v:number)=>setParams({...params,greenGain:v})} isDayMode={isDayMode}/>
                <InspectorSlider label="Blue Gain" value={params.blueGain ?? 1} paramKey="blueGain" params={params} setParams={setParams} min={0} max={2} step={0.01} onChange={(v:number)=>setParams({...params,blueGain:v})} isDayMode={isDayMode}/>
                <InspectorSlider label="Opacity" value={params.layerAlpha ?? 1} paramKey="layerAlpha" params={params} setParams={setParams} min={0} max={1} step={0.01} onChange={(v:number)=>setParams({...params,layerAlpha:v})} isDayMode={isDayMode}/>
              </InspectorModule>

</div><div hidden={inspectorTab !== "effects"}>              <InspectorModule
                icon={Sparkles}
                label="Spectral Bloom"
                active={params.bloomEnable}
                onToggle={() => setParams({ ...params, bloomEnable: !params.bloomEnable })}
                expanded={expandedId === "bloom"}
                onExpand={() => setExpandedId(expandedId === "bloom" ? null : "bloom")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Intensity" value={params.bloomIntensity} paramKey="bloomIntensity" params={params} setParams={setParams} min={0} max={2}
                    onChange={(v: number) => setParams({ ...params, bloomIntensity: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Radius" value={params.bloomRadius} paramKey="bloomRadius" params={params} setParams={setParams} min={0} max={100}
                    onChange={(v: number) => setParams({ ...params, bloomRadius: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Threshold" value={params.bloomThreshold} paramKey="bloomThreshold" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, bloomThreshold: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Chromatic" value={params.bloomChromatic} paramKey="bloomChromatic" params={params} setParams={setParams} min={0} max={20}
                    onChange={(v: number) => setParams({ ...params, bloomChromatic: v })} isDayMode={isDayMode}
                 />
                 <InspectorSelect
                    label="Blend Mode" value={params.bloomBlend}
                    options={['screen', 'add', 'overlay', 'color-dodge']}
                    onChange={(v: any) => setParams({ ...params, bloomBlend: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Waves}
                label="Liquid Refraction"
                active={params.refractEnable}
                onToggle={() => setParams({ ...params, refractEnable: !params.refractEnable })}
                expanded={expandedId === "refract"}
                onExpand={() => setExpandedId(expandedId === "refract" ? null : "refract")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Intensity" value={params.refractIntensity} paramKey="refractIntensity" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, refractIntensity: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Flow Scale" value={params.refractFlowScale} paramKey="refractFlowScale" params={params} setParams={setParams} min={0.1} max={5}
                    onChange={(v: number) => setParams({ ...params, refractFlowScale: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Motion Speed" value={params.refractSpeed} paramKey="refractSpeed" params={params} setParams={setParams} min={0} max={2}
                    onChange={(v: number) => setParams({ ...params, refractSpeed: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={CassetteTape}
                label="Analog Tape"
                active={params.tapeEnable}
                onToggle={() => setParams({ ...params, tapeEnable: !params.tapeEnable })}
                expanded={expandedId === "tape"}
                onExpand={() => setExpandedId(expandedId === "tape" ? null : "tape")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Signal Decay" value={params.tapeIntensity} paramKey="tapeIntensity" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, tapeIntensity: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Chroma Bleed" value={params.tapeBleed} paramKey="tapeBleed" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, tapeBleed: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="RF Shimmer" value={params.tapeShimmer} paramKey="tapeShimmer" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, tapeShimmer: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Tape Noise" value={params.tapeNoise} paramKey="tapeNoise" params={params} setParams={setParams} min={0} max={0.5}
                    onChange={(v: number) => setParams({ ...params, tapeNoise: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Layers}
                label="Gradient Mapping"
                active={params.gradientEnable}
                onToggle={() => setParams({ ...params, gradientEnable: !params.gradientEnable })}
                expanded={expandedId === "gradient"}
                onExpand={() => setExpandedId(expandedId === "gradient" ? null : "gradient")}
                isDayMode={isDayMode}
              >
                 <div className="space-y-3">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Palette</span>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.keys(GRADIENTS).map((name) => (
                        <button
                          key={name}
                          onClick={() => setParams({ ...params, gradientPalette: name })}
                          className={cn(
                            "py-2 px-1 rounded-lg border-2 transition-all flex flex-col items-center gap-1",
                            params.gradientPalette === name
                              ? (isDayMode ? "bg-white border-indigo-900 shadow-md" : "bg-cyan-900/50 border-cyan-400 text-cyan-300 shadow-glow-cyan")
                              : (isDayMode ? "bg-white/40 border-indigo-100 text-indigo-950/40 hover:border-indigo-200" : "bg-fuchsia-950/40 border-fuchsia-500/10 text-fuchsia-400/40 hover:border-fuchsia-500/30")
                          )}
                        >
                          <div className="w-full h-1.5 rounded-full overflow-hidden flex">
                            {GRADIENTS[name].map((color, idx) => (
                              <div key={idx} className="flex-1 h-full" style={{ backgroundColor: color }} />
                            ))}
                          </div>
                          <span className="text-[9px] font-black uppercase tracking-widest">{name.replace('_', ' ')}</span>
                        </button>
                      ))}
                    </div>
                 </div>
                 <InspectorSelect
                    label="Blend Mode" value={params.gradientBlend}
                    options={['source-over', 'overlay', 'soft-light', 'color-dodge']}
                    onChange={(v: any) => setParams({ ...params, gradientBlend: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Zap}
                label="Aura Edge Field"
                active={params.auraEnable}
                onToggle={() => setParams({ ...params, auraEnable: !params.auraEnable })}
                expanded={expandedId === "aura"}
                onExpand={() => setExpandedId(expandedId === "aura" ? null : "aura")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Intensity" value={params.auraIntensity} paramKey="auraIntensity" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, auraIntensity: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Flow Amount" value={params.auraFlow} paramKey="auraFlow" params={params} setParams={setParams} min={0} max={2}
                    onChange={(v: number) => setParams({ ...params, auraFlow: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Ghost}
                label="Dream Smear"
                active={params.smearEnable}
                onToggle={() => setParams({ ...params, smearEnable: !params.smearEnable })}
                expanded={expandedId === "smear"}
                onExpand={() => setExpandedId(expandedId === "smear" ? null : "smear")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Persistence" value={params.smearAmount} paramKey="smearAmount" params={params} setParams={setParams} min={0} max={0.95}
                    onChange={(v: number) => setParams({ ...params, smearAmount: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Wind}
                label="Pearlescent"
                active={params.pearlEnable}
                onToggle={() => setParams({ ...params, pearlEnable: !params.pearlEnable })}
                expanded={expandedId === "pearl"}
                onExpand={() => setExpandedId(expandedId === "pearl" ? null : "pearl")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Iridescence" value={params.pearlIntensity} paramKey="pearlIntensity" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, pearlIntensity: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Chrome Reflect" value={params.pearlChrome} paramKey="pearlChrome" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, pearlChrome: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Droplet}
                label="RGB Halation"
                active={params.halationEnable}
                onToggle={() => setParams({ ...params, halationEnable: !params.halationEnable })}
                expanded={expandedId === "halation"}
                onExpand={() => setExpandedId(expandedId === "halation" ? null : "halation")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Glow Strength" value={params.halationIntensity} paramKey="halationIntensity" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, halationIntensity: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Radius" value={params.halationRadius} paramKey="halationRadius" params={params} setParams={setParams} min={0} max={50}
                    onChange={(v: number) => setParams({ ...params, halationRadius: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <div className={cn("h-px mx-4 my-2 opacity-10", isDayMode ? "bg-indigo-950" : "bg-white")} />
              <div className="px-6 py-2">
                <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-40", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Legacy Effects</span>
              </div>

              <InspectorModule
                icon={Radio}
                label="Analog Glitch"
                active={params.glitchAmount > 0}
                onToggle={() => setParams({ ...params, glitchAmount: params.glitchAmount > 0 ? 0 : 0.5 })}
                expanded={expandedId === "glitch"}
                onExpand={() => setExpandedId(expandedId === "glitch" ? null : "glitch")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Intensity" value={params.glitchAmount} paramKey="glitchAmount" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, glitchAmount: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Speed" value={params.glitchSpeed} paramKey="glitchSpeed" params={params} setParams={setParams} min={0} max={2} suffix="x"
                    onChange={(v: number) => setParams({ ...params, glitchSpeed: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Tear Scale" value={params.glitchSize} paramKey="glitchSize" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, glitchSize: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={AlignLeft}
                label="Echo Vision"
                active={params.chanShift > 0}
                onToggle={() => setParams({ ...params, chanShift: params.chanShift > 0 ? 0 : 25 })}
                expanded={expandedId === "spatial"}
                onExpand={() => setExpandedId(expandedId === "spatial" ? null : "spatial")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Shift Distance" value={params.chanShift} paramKey="chanShift" params={params} setParams={setParams} min={0} max={50} suffix="px"
                    onChange={(v: number) => setParams({ ...params, chanShift: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Monitor}
                label="VHS Decode"
                active={params.vhsCodecQuality < 1}
                onToggle={() => setParams({ ...params, vhsCodecQuality: params.vhsCodecQuality < 1 ? 1 : 0.5 })}
                expanded={expandedId === "vhs"}
                onExpand={() => setExpandedId(expandedId === "vhs" ? null : "vhs")}
                isDayMode={isDayMode}
              >
                 <div className="space-y-3">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Codec Quality</span>
                    <div className="flex gap-2">
                      {[1, 0.75, 0.5, 0.25].map((q) => (
                        <button
                          key={q}
                          onClick={() => setParams({ ...params, vhsCodecQuality: q })}
                          className={cn(
                            "flex-1 py-1.5 text-[10px] font-black rounded-lg border-2 transition-all",
                            params.vhsCodecQuality === q
                              ? (isDayMode ? "bg-white border-indigo-900 shadow-md" : "bg-cyan-900/50 border-cyan-400 text-cyan-300 shadow-glow-cyan")
                              : (isDayMode ? "bg-white/40 border-indigo-100 text-indigo-950/40 hover:border-indigo-200" : "bg-fuchsia-950/40 border-fuchsia-500/10 text-fuchsia-400/40 hover:border-fuchsia-500/30")
                          )}
                        >
                          {Math.round(q * 100)}%
                        </button>
                      ))}
                    </div>
                 </div>
                 <div className="flex items-center justify-between mt-4">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Invert Spectrum</span>
                    <InspectorToggle active={params.invert} onChange={() => setParams({...params, invert: !params.invert})} isDayMode={isDayMode} />
                 </div>
              </InspectorModule>

              <InspectorModule
                icon={Wand2}
                label="Liquid Dream"
                active={params.warpType !== "none"}
                onToggle={() => setParams({ ...params, warpType: params.warpType !== "none" ? "none" : "ripple", warpIntensity: 25 })}
                expanded={expandedId === "warp"}
                onExpand={() => setExpandedId(expandedId === "warp" ? null : "warp")}
                isDayMode={isDayMode}
              >
                 <div className="space-y-3">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Topology</span>
                    <div className="flex gap-2">
                      {["none", "ripple", "bulge"].map((type) => (
                        <button
                          key={type}
                          onClick={() => setParams({ ...params, warpType: type as any })}
                          className={cn(
                            "flex-1 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg border-2 transition-all",
                            params.warpType === type
                              ? (isDayMode ? "bg-white border-indigo-900 shadow-md" : "bg-cyan-900/50 border-cyan-400 text-cyan-300 shadow-glow-cyan")
                              : (isDayMode ? "bg-white/40 border-indigo-100 text-indigo-950/40 hover:border-indigo-200" : "bg-fuchsia-950/40 border-fuchsia-500/10 text-fuchsia-400/40 hover:border-fuchsia-500/30")
                          )}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                 </div>
                 <InspectorSlider label="Warp Intensity" value={params.warpIntensity} paramKey="warpIntensity" params={params} setParams={setParams} min={0} max={50}
                    onChange={(v: number) => setParams({ ...params, warpIntensity: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="LFO Frequency" value={params.speed} paramKey="speed" params={params} setParams={setParams} min={0} max={5} step={0.1} suffix="Hz"
                    onChange={(v: number) => setParams({ ...params, speed: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Palette}
                label="RGB Colour Shift"
                active={params.bleedIntensity > 0 || params.hueShift > 0}
                onToggle={() => setParams({ ...params, bleedIntensity: params.bleedIntensity > 0 ? 0 : 0.5, hueShift: params.hueShift > 0 ? 0 : 180 })}
                expanded={expandedId === "bleed"}
                onExpand={() => setExpandedId(expandedId === "bleed" ? null : "bleed")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="LFO Amplitude" value={params.hueShift} paramKey="hueShift" params={params} setParams={setParams} min={0} max={360} suffix="°"
                    onChange={(v: number) => setParams({ ...params, hueShift: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="LFO Frequency" value={params.colorSpeed} paramKey="colorSpeed" params={params} setParams={setParams} min={0} max={5} step={0.1} suffix="Hz"
                    onChange={(v: number) => setParams({ ...params, colorSpeed: v })} isDayMode={isDayMode}
                 />
                 
                 <div className="space-y-3">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>LFO Waveform</span>
                    <div className="grid grid-cols-3 gap-2">
                      {["sine", "triangle", "saw", "square", "sh"].map((shape) => (
                        <button
                          key={shape}
                          onClick={() => setParams({ ...params, lfoShape: shape as any })}
                          className={cn(
                            "py-1.5 text-[9px] font-black uppercase tracking-widest rounded-lg border-2 transition-all",
                            params.lfoShape === shape
                              ? (isDayMode ? "bg-white border-indigo-900 shadow-md" : "bg-cyan-900/50 border-cyan-400 text-cyan-300 shadow-glow-cyan")
                              : (isDayMode ? "bg-white/40 border-indigo-100 text-indigo-950/40 hover:border-indigo-200" : "bg-fuchsia-950/40 border-fuchsia-500/10 text-fuchsia-400/40 hover:border-fuchsia-500/30")
                          )}
                        >
                          {shape}
                        </button>
                      ))}
                    </div>
                 </div>

                 <div className="pt-2">
                    <InspectorSlider label="Temporal Bleed" value={params.bleedIntensity} paramKey="bleedIntensity" params={params} setParams={setParams} min={0} max={1} step={0.01}
                        onChange={(v: number) => setParams({ ...params, bleedIntensity: v })} isDayMode={isDayMode}
                    />
                 </div>

                 <div className="flex items-center justify-between mt-2">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Molecular Pulse</span>
                    <InspectorToggle active={params.fadePulse} onChange={() => setParams({...params, fadePulse: !params.fadePulse})} isDayMode={isDayMode} />
                 </div>
              </InspectorModule>

              <InspectorModule
                icon={Droplet}
                label="Background Removal"
                active={params.bgRemoveEnable}
                onToggle={() => setParams({ ...params, bgRemoveEnable: !params.bgRemoveEnable })}
                expanded={expandedId === "bgremove"}
                onExpand={() => setExpandedId(expandedId === "bgremove" ? null : "bgremove")}
                isDayMode={isDayMode}
              >
                 <InspectorColorPicker
                    label="Key Color" value={params.bgKeyColor}
                    onChange={(v: string) => setParams({ ...params, bgKeyColor: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Threshold" value={params.bgThreshold} paramKey="bgThreshold" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, bgThreshold: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Smoothing" value={params.bgSmoothing} paramKey="bgSmoothing" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, bgSmoothing: v })} isDayMode={isDayMode}
                 />
              </InspectorModule>

              <InspectorModule
                icon={Ghost}
                label="Asmageddon FX"
                active={params.asmKaleidoEnable || params.asmRGBTricksEnable || params.asmHueRedEnable || params.asmChanShiftEnable || params.asmChanMultEnable}
                onToggle={() => {
                  const state = !(params.asmKaleidoEnable || params.asmRGBTricksEnable || params.asmHueRedEnable || params.asmChanShiftEnable || params.asmChanMultEnable);
                  setParams({ 
                     ...params, 
                     asmKaleidoEnable: state, 
                     asmRGBTricksEnable: state,
                     asmHueRedEnable: state,
                     asmChanShiftEnable: state,
                     asmChanMultEnable: state
                  });
                }}
                expanded={expandedId === "asmageddon"}
                onExpand={() => setExpandedId(expandedId === "asmageddon" ? null : "asmageddon")}
                isDayMode={isDayMode}
              >
                 <div className="flex items-center justify-between mt-2 mb-1">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Kaleidoscope</span>
                    <InspectorToggle active={params.asmKaleidoEnable} onChange={() => setParams({...params, asmKaleidoEnable: !params.asmKaleidoEnable})} isDayMode={isDayMode} />
                 </div>
                 {params.asmKaleidoEnable && (
                     <InspectorSlider label="Amount" value={params.asmKaleidoAmount} paramKey="asmKaleidoAmount" params={params} setParams={setParams} min={0} max={200} onChange={(v: number) => setParams({ ...params, asmKaleidoAmount: v })} isDayMode={isDayMode} />
                 )}

                 <div className="flex items-center justify-between mt-4 mb-1">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>RGB Tricks</span>
                    <InspectorToggle active={params.asmRGBTricksEnable} onChange={() => setParams({...params, asmRGBTricksEnable: !params.asmRGBTricksEnable})} isDayMode={isDayMode} />
                 </div>
                 {params.asmRGBTricksEnable && (
                     <InspectorSlider label="Amount" value={params.asmRGBTricksAmount} paramKey="asmRGBTricksAmount" params={params} setParams={setParams} min={0} max={255} onChange={(v: number) => setParams({ ...params, asmRGBTricksAmount: v })} isDayMode={isDayMode} />
                 )}

                 <div className="flex items-center justify-between mt-4 mb-1">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Hue Red Psychodelic</span>
                    <InspectorToggle active={params.asmHueRedEnable} onChange={() => setParams({...params, asmHueRedEnable: !params.asmHueRedEnable})} isDayMode={isDayMode} />
                 </div>
                 {params.asmHueRedEnable && (
                     <InspectorSlider label="Amount" value={params.asmHueRedAmount} paramKey="asmHueRedAmount" params={params} setParams={setParams} min={0} max={200} onChange={(v: number) => setParams({ ...params, asmHueRedAmount: v })} isDayMode={isDayMode} />
                 )}

                 <div className="flex items-center justify-between mt-4 mb-1">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Channel Shift</span>
                    <InspectorToggle active={params.asmChanShiftEnable} onChange={() => setParams({...params, asmChanShiftEnable: !params.asmChanShiftEnable})} isDayMode={isDayMode} />
                 </div>
                 {params.asmChanShiftEnable && (
                     <InspectorSlider label="Amount" value={params.asmChanShiftAmount} paramKey="asmChanShiftAmount" params={params} setParams={setParams} min={0} max={500} onChange={(v: number) => setParams({ ...params, asmChanShiftAmount: v })} isDayMode={isDayMode} />
                 )}

                 <div className="flex items-center justify-between mt-4 mb-1">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>XOR Multiplier</span>
                    <InspectorToggle active={params.asmChanMultEnable} onChange={() => setParams({...params, asmChanMultEnable: !params.asmChanMultEnable})} isDayMode={isDayMode} />
                 </div>
                 {params.asmChanMultEnable && (
                     <InspectorSlider label="Amount" value={params.asmChanMultAmount} paramKey="asmChanMultAmount" params={params} setParams={setParams} min={0} max={255} onChange={(v: number) => setParams({ ...params, asmChanMultAmount: v })} isDayMode={isDayMode} />
                 )}
              </InspectorModule>

              <InspectorModule
                icon={Sparkles}
                label="Legacy Aesthetic"
                active={params.kirlianIntensity > 0 || params.noiseIntensity > 0}
                onToggle={() => setParams({ ...params, kirlianIntensity: params.kirlianIntensity > 0 ? 0 : 0.3, noiseIntensity: params.noiseIntensity > 0 ? 0 : 0.2, noiseType: 'grain' })}
                expanded={expandedId === "aesthetic"}
                onExpand={() => setExpandedId(expandedId === "aesthetic" ? null : "aesthetic")}
                isDayMode={isDayMode}
              >
                 <InspectorSlider label="Kirlian Aurora" value={params.kirlianIntensity} paramKey="kirlianIntensity" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, kirlianIntensity: v })} isDayMode={isDayMode}
                 />
                 <InspectorSlider label="Noise Intensity" value={params.noiseIntensity} paramKey="noiseIntensity" params={params} setParams={setParams} min={0} max={1}
                    onChange={(v: number) => setParams({ ...params, noiseIntensity: v })} isDayMode={isDayMode}
                 />
                 <div className="space-y-3">
                    <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>Noise Mode</span>
                    <div className="flex gap-2">
                      {["none", "grain", "tv"].map((type) => (
                        <button
                          key={type}
                          onClick={() => setParams({ ...params, noiseType: type as any })}
                          className={cn(
                            "flex-1 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg border-2 transition-all",
                            params.noiseType === type
                              ? (isDayMode ? "bg-white border-indigo-900 shadow-md" : "bg-cyan-900/50 border-cyan-400 text-cyan-300 shadow-glow-cyan")
                              : (isDayMode ? "bg-white/40 border-indigo-100 text-indigo-950/40 hover:border-indigo-200" : "bg-fuchsia-950/40 border-fuchsia-500/10 text-fuchsia-400/40 hover:border-fuchsia-500/30")
                          )}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                 </div>
              </InspectorModule>

</div>              <div hidden={inspectorTab !== "settings"} className="p-4 pt-8">
                <InspectorSlider label="Engine Ceiling (Safety)" value={params.globalIntensity} paramKey="globalIntensity" params={params} setParams={setParams} min={0.2} max={1}
                   onChange={(v: number) => setParams({ ...params, globalIntensity: v })} isDayMode={isDayMode}
                />
              </div>

            </div>

            {/* Export Actions pinned to bottom */}
            <div className={cn(
              "p-6 border-t shrink-0 bg-inherit relative z-10",
              isDayMode ? "border-white/50" : "border-fuchsia-500/20"
            )}>
              <AnimatePresence>
                {showExportOptions && image && !exporting && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    onViewportLeave={() => setGifConfigsVisible(false)}
                    className={cn(
                      "absolute bottom-full left-4 right-4 mb-4 p-2 rounded-2xl border-2 shadow-2xl flex flex-col gap-1 backdrop-blur-xl",
                      isDayMode ? "bg-white/90 border-white/40 kawaii-shadow" : "bg-fuchsia-950/90 border-cyan-400/50 synthwave-shadow"
                    )}
                  >
                    {!gifConfigsVisible ? (
                      <>
                        <button
                          onClick={() => { setShowExportOptions(false); handleExport("mp4"); }}
                          className={cn(
                            "w-full text-left px-4 py-3 rounded-xl text-sm font-black transition-all",
                            isDayMode ? "hover:bg-pink-100 text-indigo-900" : "hover:bg-cyan-900/50 text-fuchsia-100"
                          )}
                        >
                          Export as MP4 Video
                        </button>
                        <button
                          onClick={() => setGifConfigsVisible(true)}
                          className={cn(
                            "w-full text-left px-4 py-3 rounded-xl text-sm font-black transition-all flex items-center justify-between",
                            isDayMode ? "hover:bg-pink-100 text-indigo-900" : "hover:bg-cyan-900/50 text-fuchsia-100"
                          )}
                        >
                          <span>Export as GIF Animation</span>
                          <Sparkles className="w-3 h-3 text-cyan-400" />
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => setGifConfigsVisible(false)}
                          className={cn(
                            "w-full text-center py-2 text-[10px] font-black uppercase tracking-widest opacity-60 hover:opacity-100",
                            isDayMode ? "text-indigo-950" : "text-fuchsia-300"
                          )}
                        >
                          ← Back to Formats
                        </button>
                        
                        <div className="px-4 py-3 space-y-3">
                           <div className="flex items-center justify-between">
                             <span className={cn("text-[10px] font-black uppercase tracking-widest opacity-60", isDayMode ? "text-indigo-950" : "text-fuchsia-300")}>
                               GIF Optimization
                             </span>
                             <div 
                               onClick={() => setGifQuality(gifQuality === 'none' ? 'high' : 'none')}
                               className={cn(
                                 "w-8 h-4 rounded-full relative cursor-pointer transition-all",
                                 gifQuality !== 'none' ? (isDayMode ? "bg-indigo-600" : "bg-cyan-400") : "bg-white/10"
                               )}
                             >
                               <motion.div 
                                 className="absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow-sm"
                                 animate={{ x: gifQuality !== 'none' ? 16 : 0 }}
                               />
                             </div>
                           </div>
                           
                           <p className={cn("text-[9px] leading-tight opacity-50", isDayMode ? "text-indigo-900" : "text-white/70")}>
                             Reduces resolution, frame rate, and colors to shrink filesize.
                           </p>

                           <AnimatePresence mode="wait">
                             {gifQuality !== 'none' && (
                               <motion.div 
                                 initial={{ opacity: 0, height: 0 }}
                                 animate={{ opacity: 1, height: "auto" }}
                                 exit={{ opacity: 0, height: 0 }}
                                 className="flex gap-1 overflow-hidden"
                               >
                                  {(['high', 'medium', 'low'] as const).map(q => (
                                    <button
                                      key={q}
                                      onClick={() => setGifQuality(q)}
                                      className={cn(
                                        "flex-1 py-1.5 text-[9px] font-black uppercase tracking-tighter rounded-lg border transition-all",
                                        gifQuality === q
                                          ? (isDayMode ? "bg-indigo-950 text-white border-indigo-950" : "bg-cyan-400 text-black border-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.4)]")
                                          : (isDayMode ? "bg-white/40 border-indigo-950/20 text-indigo-950/60" : "bg-white/5 border-white/10 text-white/40")
                                      )}
                                    >
                                      {q}
                                    </button>
                                  ))}
                               </motion.div>
                             )}
                           </AnimatePresence>
                        </div>

                        <button
                          onClick={() => { setShowExportOptions(false); setGifConfigsVisible(false); handleExport("gif"); }}
                          className={cn(
                            "w-full py-4 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                            isDayMode ? "bg-indigo-950 text-white shadow-xl" : "bg-cyan-400 text-black shadow-[0_0_20px_rgba(34,211,238,0.6)]"
                          )}
                        >
                          Start GIF Export
                        </button>
                      </div>
                    )}

                    <div className={cn("h-px my-1", isDayMode ? "bg-indigo-950/10" : "bg-fuchsia-500/20")} />
                    <button
                      onClick={handleExportStill}
                      disabled={isPlaying}
                      className={cn(
                        "w-full text-left px-4 py-3 rounded-xl text-sm font-black transition-all flex items-center justify-between group/still",
                        isPlaying 
                          ? "opacity-50 cursor-not-allowed grayscale" 
                          : (isDayMode ? "hover:bg-pink-100 text-indigo-900" : "hover:bg-cyan-900/50 text-fuchsia-100")
                      )}
                    >
                      <span>Export Still Image</span>
                      {isPlaying && (
                        <span className="text-[10px] uppercase tracking-tighter opacity-70 group-hover/still:opacity-100">
                          Pause to enable
                        </span>
                      )}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                disabled={!image || exporting}
                onClick={() => setShowExportOptions(!showExportOptions)}
                className={cn(
                  "w-full flex justify-center items-center gap-3 py-3 rounded-2xl text-base font-black shadow-lg transition-all disabled:opacity-50 border-2 disabled:scale-100",
                  isDayMode 
                    ? "bg-white border-transparent text-indigo-950 hover:scale-105 kawaii-shadow active:scale-[0.98]" 
                    : "bg-cyan-400 border-transparent text-fuchsia-950 hover:scale-105 synthwave-shadow active:scale-[0.98]"
                )}
              >
                {exporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5 drop-shadow-md" />}
                {exporting ? "Exporting..." : "Export"}
              </button>
            </div>
          </motion.aside>
          </>
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{__html: `
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </div>
  );
}
