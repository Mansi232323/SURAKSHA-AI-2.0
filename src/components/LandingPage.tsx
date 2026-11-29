import React from 'react';
import { ArrowRight, ShieldCheck, Eye, Radar, FileText } from 'lucide-react';
import type { NavSection } from '../types/surveillance';

interface LandingPageProps {
  onLaunch: (target?: NavSection) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onLaunch }) => {
  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-800/80 bg-[#070B14]/95 sticky top-0 z-30 backdrop-blur-sm">
        <div className="max-w-[1360px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SURAKSHA AI 2.0
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a href="#capabilities" className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#architecture" className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#stack" className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Technology
            </a>
            <a href="#responsible-use" className="hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Responsible Use
            </a>
          </nav>

          <div className="shrink-0">
            <button
              onClick={() => onLaunch('command-center')}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Monitoring
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section id="top" className="max-w-[1360px] mx-auto px-6 pt-12 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="text-xs font-mono text-cyan-400 tracking-wide mb-4">
              Research Prototype · Computer Vision · Explainable Situational Awareness
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance] mb-5">
              Intelligent perimeter surveillance with verifiable rule logic.
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-xl mb-8">
              SURAKSHA AI 2.0 combines live optical object detection, multi-object tracking, luminance motion analysis,
              and deterministic spatial zones inside an audit-ready command dashboard engineered for technical defence
              and deep-tech evaluation.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                onClick={() => onLaunch('live-surveillance')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors cursor-pointer"
              >
                Start Monitoring
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onLaunch('about')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-200 border border-slate-700 hover:border-slate-500 rounded-md transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 text-slate-400" />
                View Technical Report
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] rounded-lg overflow-hidden border border-slate-800 bg-[#0E1525] relative">
              <img
                src="./src/assets/images/suraksha_command_hero_1795934158565.jpg"
                alt="SURAKSHA AI 2.0 surveillance research workstation"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#070B14] via-[#070B14]/75 to-transparent">
                <div className="text-xs font-mono text-slate-300">
                  Optical Input · TensorFlow.js COCO-SSD · Two-Stage Tracker · SQLite Audit Store
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Column Capability Strip */}
        <div id="capabilities" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800">
            <Eye className="w-5 h-5 text-cyan-400 mb-3" />
            <h3 className="text-sm font-semibold text-white mb-1.5">Real-Time Neural Detection</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Live webcam, video file, and test-frame inference detecting people, vehicles, bicycles, and carryables
              with configurable confidence gates.
            </p>
          </div>
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800">
            <Radar className="w-5 h-5 text-emerald-400 mb-3" />
            <h3 className="text-sm font-semibold text-white mb-1.5">Multi-Object Tracking</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Two-stage IoU and centroid association assigns persistent Track IDs, movement trails, and velocity metrics
              with occlusion recovery.
            </p>
          </div>
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800">
            <ShieldCheck className="w-5 h-5 text-amber-400 mb-3" />
            <h3 className="text-sm font-semibold text-white mb-1.5">Virtual Zones & Tripwires</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Interactive polygonal restricted zones, loitering timers, directional entry/exit line crossings, and
              experimental stationary-object alerts.
            </p>
          </div>
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800">
            <FileText className="w-5 h-5 text-cyan-400 mb-3" />
            <h3 className="text-sm font-semibold text-white mb-1.5">Evidence & Reporting</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              SQLite incident persistence, scrypt-hashed operator login, audit trails, JPEG evidence capture, and
              formatted CSV/PDF exports.
            </p>
          </div>
        </div>
      </section>

      {/* Architecture Pipeline Section */}
      <section id="architecture" className="max-w-[1360px] mx-auto px-6 py-12 border-t border-slate-800/80">
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold text-white mb-2">End-to-End Processing Pipeline</h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Modular separation between optical ingestion, computer-vision inference, geometric rule evaluation, and
            authenticated persistence.
          </p>
        </div>

        <div className="p-6 rounded-lg bg-[#0E1525] border border-slate-800 overflow-x-auto">
          <div className="min-w-[760px] grid grid-cols-5 gap-3 items-center text-xs">
            <div className="p-4 rounded border border-slate-700 bg-[#070B14]">
              <div className="font-mono text-cyan-400 mb-1">01. Ingestion</div>
              <div className="font-semibold text-white mb-1">Optical Sources</div>
              <div className="text-slate-400">Webcam WebRTC · MP4/WebM · Sample CCTV Frames</div>
            </div>
            <div className="p-4 rounded border border-slate-700 bg-[#070B14]">
              <div className="font-mono text-cyan-400 mb-1">02. Perception</div>
              <div className="font-semibold text-white mb-1">CV + Motion</div>
              <div className="text-slate-400">COCO-SSD WebGL · 160x90 Frame Differencing</div>
            </div>
            <div className="p-4 rounded border border-slate-700 bg-[#070B14]">
              <div className="font-mono text-emerald-400 mb-1">03. Association</div>
              <div className="font-semibold text-white mb-1">Multi-Object Tracker</div>
              <div className="text-slate-400">2-Stage IoU · Persistent IDs · Velocity Trails</div>
            </div>
            <div className="p-4 rounded border border-slate-700 bg-[#070B14]">
              <div className="font-mono text-amber-400 mb-1">04. Reasoning</div>
              <div className="font-semibold text-white mb-1">Spatial Rule Engine</div>
              <div className="text-slate-400">Ray-Cast Zones · Line Crossing · Dwell Timers</div>
            </div>
            <div className="p-4 rounded border border-slate-700 bg-[#070B14]">
              <div className="font-mono text-cyan-400 mb-1">05. Governance</div>
              <div className="font-semibold text-white mb-1">SQLite & Reporting</div>
              <div className="text-slate-400">scrypt Auth · Audit Log · Evidence · CSV / PDF</div>
            </div>
          </div>
        </div>
      </section>

      {/* iDEX & ECE Co-Design Section */}
      <section className="max-w-[1360px] mx-auto px-6 py-12 border-t border-slate-800/80">
        <div className="mb-6">
          <div className="text-xs font-mono text-cyan-400 mb-1">
            Innovative Defense Excellence (iDEX) · AI + Computer Vision + Electronics Co-Design
          </div>
          <h2 className="font-display text-2xl font-bold text-white mb-2">
            Engineered for Defence Perimeter & Multi-Sensor Evaluation
          </h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Bridges software computer vision with tactical sensor fusion, real-time EO/IR pixel DSP enhancement, and
            edge-deployable low-SWaP hardware architecture.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-2">
            <div className="font-mono text-xs text-cyan-400">01. Multi-Spectral DSP Modes</div>
            <h3 className="text-sm font-semibold text-white">Thermal Ironbow, NVG & Sobel Edge</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Real-time pixel shaders apply Ironbow thermal LUT mapping, NVG green phosphor luminance gain, and 3×3
              Sobel structural edge extraction directly inside the live inference viewport.
            </p>
          </div>
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-2">
            <div className="font-mono text-xs text-emerald-400">02. 360° Polar Radar Scope</div>
            <h3 className="text-sm font-semibold text-white">Optical-to-Bearing Track Projection</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Projects active COCO-SSD Track IDs into camera sector FOV wedges on a live 360° polar perimeter scope,
              highlighting restricted-zone intrusions and bearing geometry in real time.
            </p>
          </div>
          <div className="p-5 rounded-lg bg-[#0E1525] border border-slate-800 space-y-2">
            <div className="font-mono text-xs text-amber-400">03. Edge NPU & RoE Governance</div>
            <h3 className="text-sm font-semibold text-white">TRL-3/4 Prototype to Edge Deployment</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Designed for Jetson Orin / Hailo-8 edge camera nodes paired with human-in-the-loop Rules of Engagement,
              scrypt authentication, and verifiable audit trails.
            </p>
          </div>
        </div>
      </section>

      {/* Technology Stack & Responsible Use */}
      <section id="stack" className="max-w-[1360px] mx-auto px-6 py-12 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h2 className="font-display text-xl font-bold text-white mb-3">Verified Runtime Stack</h2>
          <p className="text-sm text-slate-400 mb-4">
            Built for deterministic execution in browser + Node.js with documented Python 3.15.2 compatibility guidance.
          </p>
          <div className="border border-slate-800 rounded-lg divide-y divide-slate-800 bg-[#0E1525] text-xs">
            <div className="px-4 py-3 flex justify-between gap-4">
              <span className="text-slate-300 font-medium">Computer Vision Inference</span>
              <span className="font-mono text-cyan-300">TensorFlow.js + COCO-SSD (lite_mobilenet_v2)</span>
            </div>
            <div className="px-4 py-3 flex justify-between gap-4">
              <span className="text-slate-300 font-medium">Tracking & Spatial Math</span>
              <span className="font-mono text-slate-300">TypeScript IoU Tracker · Ray-Cast · Cross-Product</span>
            </div>
            <div className="px-4 py-3 flex justify-between gap-4">
              <span className="text-slate-300 font-medium">Backend & Storage</span>
              <span className="font-mono text-slate-300">Express · SQLite (better-sqlite3 WAL) · scrypt</span>
            </div>
            <div className="px-4 py-3 flex justify-between gap-4">
              <span className="text-slate-300 font-medium">Reporting & Visualization</span>
              <span className="font-mono text-slate-300">jsPDF · RFC-4180 CSV · Custom SVG Telemetry</span>
            </div>
          </div>
        </div>

        <div id="responsible-use" className="p-6 rounded-lg bg-[#0E1525] border border-slate-800">
          <h2 className="font-display text-xl font-bold text-white mb-3">Research Limitations & Responsible Use</h2>
          <ul className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
            <li>
              <strong className="text-white">Educational Research Prototype:</strong> Designed strictly for internship
              demonstration and algorithmic evaluation—not operational military deployment.
            </li>
            <li>
              <strong className="text-white">No Facial Recognition or Identity Inference:</strong> Tracking IDs are
              ephemeral spatial tokens; the system never identifies individuals or infers criminal intent.
            </li>
            <li>
              <strong className="text-white">Advisory Human-in-the-Loop:</strong> Zero autonomous targeting or
              actuation; every alert records both the raw CV observation and the explicit rule that triggered it.
            </li>
            <li>
              <strong className="text-white">Authorized Media Only:</strong> Intended exclusively for authorized
              local webcams, synthetic/sample test frames, and user-supplied test videos.
            </li>
          </ul>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-6 px-6 text-center text-xs text-slate-500">
        SURAKSHA AI 2.0 · Intelligent Surveillance & Threat Monitoring Research Prototype
      </footer>
    </div>
  );
};
