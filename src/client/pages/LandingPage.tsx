import { ArrowRight, CheckCircle2, Code2, Cpu, GitBranch, Layers, ShieldCheck, Workflow } from 'lucide-react';
import { useState } from 'react';

interface LandingPageProps {
  onLaunchWorkspace: () => void;
}

export function LandingPage({ onLaunchWorkspace }: LandingPageProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-slate-900">
      {/* Top Bar Contract: [Brand title] — [4 nav links] — [1 primary CTA] */}
      <header className="sticky top-0 z-40 bg-[#FAF9F7]/95 backdrop-blur-sm border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MonoShift AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#architecture" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#stack" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Stack
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onLaunchWorkspace}
              className="px-4 py-2 rounded-lg bg-indigo-700 text-white text-sm font-medium hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
            >
              Launch Workspace
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="max-w-[1280px] mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-indigo-700">
              PS31 Application Modernization · Build with GraftCode
            </p>
            <h1
              className="mt-4 font-display font-bold tracking-tight text-slate-950 leading-[1.08]"
              style={{ fontSize: 'clamp(2.35rem, 4vw, 3.75rem)', textWrap: 'balance' }}
            >
              Modernize Without Rewriting.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              MonoShift AI demonstrates how the tightly coupled CoreBiz monolith separates into
              independently executable Billing, Inventory, and Notification modules through
              GraftCode Gateway—switching between local in-process calls and remote microservice
              execution via GraftConfig without changing a single line of business logic.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onLaunchWorkspace}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 transition-colors whitespace-nowrap"
              >
                <span>Launch Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#workflow"
                className="inline-flex items-center px-5 py-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                See Three-Step Flow
              </a>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span>Zero REST/gRPC Boilerplate</span>
              <span aria-hidden="true">·</span>
              <span>Preserved Method Signatures</span>
              <span aria-hidden="true">·</span>
              <span>Real SQLite Business State</span>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-stretch">
            <div className="w-full rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between">
              {!imgError ? (
                <img
                  src="/src/assets/images/monoshift_architecture_hero_1796030995470.jpg"
                  alt="Isometric architectural diagram showing a single monolith block splitting into three modular services connected through a central gateway prism"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full min-h-[300px] max-h-[420px] object-cover"
                />
              ) : (
                <div className="w-full min-h-[320px] bg-gradient-to-br from-indigo-50 via-white to-violet-50 flex flex-col items-center justify-center p-8 text-center">
                  <Layers className="h-12 w-12 text-indigo-700 mb-3" />
                  <p className="font-display font-semibold text-slate-900">
                    CoreBiz Monolith to GraftCode Gateway
                  </p>
                  <p className="text-sm text-slate-500 mt-1 max-w-sm">
                    BillingModule · InventoryModule · NotificationModule
                  </p>
                </div>
              )}
              <div className="px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-white">
                <span>CoreBiz Architecture Shift</span>
                <span className="font-mono text-indigo-700">GraftConfig.host → Hypertube</span>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column quantitative proof strip below hero */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">Extracted CoreBiz Modules</p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">3 Domains</p>
            <p className="mt-1 text-xs text-slate-500">Billing · Inventory · Notifications</p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">Business Logic Rewrites</p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">0 Lines</p>
            <p className="mt-1 text-xs text-slate-500">Public static signatures preserved</p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">Execution Modes</p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">Local / Remote</p>
            <p className="mt-1 text-xs text-slate-500">Controlled by GraftConfig</p>
          </div>
          <div className="p-6">
            <p className="text-xs font-medium text-slate-500">Transport Layer</p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-950">GraftCode Gateway</p>
            <p className="mt-1 text-xs text-slate-500">Strongly typed @graft/* clients</p>
          </div>
        </div>
      </section>

      {/* Architecture Transformation Illustration */}
      <section id="architecture" className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-indigo-700">Architectural Transformation</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
              Before and After CoreBiz Modernization
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Keep domain code intact while decoupling deployment boundaries through GraftCode
              Gateway and configuration-driven routing.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Before */}
            <div className="rounded-xl border border-slate-200 bg-[#FAF9F7] p-8">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Before Modernization</span>
                <span className="font-mono">Single Process</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                Tightly Coupled CoreBiz Monolith
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                `CoreBizMonolith.processOrder()` invokes Billing, Inventory, and Notifications
                directly inside one shared boundary. Scaling or isolating any module forces full
                monolith redeployment.
              </p>
              <div className="mt-6 space-y-3">
                <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 font-mono text-xs text-slate-800">
                  CoreBizMonolith.ts → direct import BillingModule
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 font-mono text-xs text-slate-800">
                  CoreBizMonolith.ts → direct import InventoryModule
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 font-mono text-xs text-slate-800">
                  CoreBizMonolith.ts → direct import NotificationModule
                </div>
              </div>
            </div>

            {/* After */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-8">
              <div className="flex items-center justify-between text-xs text-indigo-700">
                <span>After Modernization</span>
                <span className="font-mono">GraftConfig + Gateway</span>
              </div>
              <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                Modular Services via GraftCode Gateway
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Public static module methods are discovered by GraftCode Gateway (`gg`) and routed
                through `GraftConfig`. Switch between in-process local calls and remote Hypertube
                services with zero code rewrites.
              </p>
              <div className="mt-6 space-y-3">
                <div className="rounded-lg border border-indigo-200 bg-white px-4 py-3 font-mono text-xs text-slate-900 flex items-center justify-between">
                  <span>GraftConfig.host = &quot;wss://gateway/ws&quot;</span>
                  <span className="text-indigo-700">Config Switch</span>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-white px-4 py-3 font-mono text-xs text-slate-900 flex items-center justify-between">
                  <span>BillingModule.createInvoice(input)</span>
                  <span className="text-blue-600">Remote Ready</span>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-white px-4 py-3 font-mono text-xs text-slate-900 flex items-center justify-between">
                  <span>InventoryModule &amp; NotificationModule</span>
                  <span className="text-violet-700">Signature Preserved</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights (Asymmetric Bento Grid) */}
      <section id="capabilities" className="max-w-[1280px] mx-auto px-6 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-indigo-700">Platform Capabilities</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
            Built for Real Incremental Extraction
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-white p-8">
            <Workflow className="h-6 w-6 text-indigo-700" />
            <h3 className="mt-4 font-display text-xl font-bold text-slate-900">
              GraftConfig Local &amp; Remote Switching
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
              Execute every CoreBiz business method in-process for low-latency local development or
              route calls through GraftCode Gateway using your installed `@graft/*` package.
              Side-by-side comparison verifies exact output parity and exposes real latency or
              configuration errors honestly.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-8">
            <GitBranch className="h-6 w-6 text-blue-600" />
            <h3 className="mt-4 font-display text-xl font-bold text-slate-900">
              Dependency Analyzer
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Inspect SQLite table coupling, inbound callers, and extraction priority scores across
              Billing, Inventory, and Notifications.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-8">
            <Code2 className="h-6 w-6 text-violet-700" />
            <h3 className="mt-4 font-display text-xl font-bold text-slate-900">
              Live Execution Playground
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Invoke any public static method with structured JSON inputs, inspect millisecond
              latency, and audit persisted SQLite logs.
            </p>
          </div>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-white p-8">
            <ShieldCheck className="h-6 w-6 text-indigo-700" />
            <h3 className="mt-4 font-display text-xl font-bold text-slate-900">
              Server-Side Security &amp; AI Architecture Advisor
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
              `GC_PROJECT_KEY` and `GEMINI_API_KEY` remain strictly on the Node.js server. Use the
              Gemini-powered Architecture Advisor to evaluate coupling risks and generate
              exportable modernization reports while keeping AI advice distinct from live execution.
            </p>
          </div>
        </div>
      </section>

      {/* Three-Step Workflow */}
      <section id="workflow" className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-indigo-700">How It Works</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
              Three Steps from Monolith to Modular Services
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="border-t-2 border-indigo-700 pt-6">
              <p className="font-display text-sm font-semibold text-indigo-700">01. Analyze &amp; Isolate</p>
              <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
                Map CoreBiz Coupling
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Scan `BillingModule`, `InventoryModule`, and `NotificationModule` to identify
                table boundaries and prioritize low-risk extraction targets first.
              </p>
            </div>

            <div className="border-t-2 border-blue-600 pt-6">
              <p className="font-display text-sm font-semibold text-blue-600">02. Expose via Gateway</p>
              <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
                Publish Public Static Contracts
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Host the TypeScript module through GraftCode Gateway (`gg`) using `GC_PROJECT_KEY`
                and install the generated `@graft/*` client package.
              </p>
            </div>

            <div className="border-t-2 border-violet-700 pt-6">
              <p className="font-display text-sm font-semibold text-violet-700">03. Switch via GraftConfig</p>
              <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
                Route Local or Remote Live
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Toggle execution mode through `GraftConfig.host` and verify identical business
                outputs across in-process and remote execution.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Technology Stack & Footer */}
      <section id="stack" className="max-w-[1280px] mx-auto px-6 py-16">
        <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div>
            <h3 className="font-display text-xl font-bold text-slate-900">
              Production Stack Built for PS31
            </h3>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-indigo-700" />
                React 19 + Vite + TypeScript
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-indigo-700" />
                Node.js + Express + SQLite
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-indigo-700" />
                GraftCode Gateway + GraftConfig
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-indigo-700" />
                React Flow + Recharts + Gemini API
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onLaunchWorkspace}
            className="px-5 py-2.5 rounded-lg bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
          >
            Launch Workspace
          </button>
        </div>
      </section>

      <footer className="border-t border-slate-200/80 py-8">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-indigo-700" />
            <span className="font-medium text-slate-700">MonoShift AI</span>
            <span aria-hidden="true">·</span>
            <span>Modernize Without Rewriting</span>
          </div>
          <div>
            Build with GraftCode · Track PS31 Application Modernization
          </div>
        </div>
      </footer>
    </div>
  );
}
