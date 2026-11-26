import React, { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { PlanAnswers, Analysis, Roadmap } from './types';
import { STAGE_OPTIONS } from './constants';
import logo from './yenko-logo.png';

// ==========================================
// TWO-PAGE PDF: "Your 2026, read back" + "Your Q1 plan"
// The same page components are shown in the preview and captured for download,
// so the preview is exactly what downloads. Inline styles only (no Tailwind),
// so the capture never depends on the CDN.
// ==========================================

const PAGE_W = 794; // A4 at 96dpi
const PAGE_H = 1123;
const TEAL = '#10788b';
const INK = '#0f172a';
const BODY = '#334155';
const MUTED = '#64748b';
const LINE = '#e2e8f0';
const TINT = '#f1f8f9';
const FONT = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

const page: React.CSSProperties = {
  width: PAGE_W,
  height: PAGE_H,
  background: '#ffffff',
  color: INK,
  fontFamily: FONT,
  position: 'relative',
  overflow: 'hidden',
  boxSizing: 'border-box',
};
const body: React.CSSProperties = { padding: '28px 52px 0' };
const label: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 800,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: TEAL,
  margin: '0 0 8px',
};
const text: React.CSSProperties = { fontSize: 14, lineHeight: 1.6, color: BODY, margin: 0 };
const box: React.CSSProperties = { border: `1px solid ${LINE}`, borderRadius: 16, padding: '16px 18px' };

const Header: React.FC<{ title: string; answers: PlanAnswers; pageNo: number }> = ({ title, answers, pageNo }) => {
  const stage = STAGE_OPTIONS.find((s) => s.value === answers.stage)?.label;
  const meta = [answers.industry, stage].filter(Boolean).join('  |  ');
  return (
    <div style={{ background: TEAL, color: '#fff', padding: '26px 52px 24px', display: 'flex', alignItems: 'center', gap: 20 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: '6px 10px', display: 'flex', alignItems: 'center' }}>
        <img src={logo} alt="Yenko" style={{ height: 38, width: 'auto', display: 'block' }} />
      </div>
      <div style={{ flex: 1 }}>
        <p style={{ margin: 0, fontSize: 11, fontWeight: 800, letterSpacing: '0.1em', opacity: 0.85 }}>
          YLS3 · THE 2027 PRE-LOCK IN · PAGE {pageNo} OF 2
        </p>
        <p style={{ margin: '4px 0 0', fontSize: 26, fontWeight: 800, letterSpacing: '-0.01em' }}>{title}</p>
        {meta && <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.9 }}>{meta}</p>}
      </div>
    </div>
  );
};

const Footer: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      left: 52,
      right: 52,
      bottom: 26,
      borderTop: `1px solid ${LINE}`,
      paddingTop: 10,
      display: 'flex',
      justifyContent: 'space-between',
      fontSize: 11,
      color: MUTED,
    }}
  >
    <span>yenkoapp.com · @yenkoapp</span>
    <span>Made at Yenko Lab Sessions 03 · 15 December 2026</span>
  </div>
);

export const PdfPageOne: React.FC<{ answers: PlanAnswers; analysis: Analysis }> = ({ answers, analysis }) => (
  <div style={page} className="pdf-page">
    <Header title={`${answers.name ? `${answers.name}, here's` : "Here's"} your 2026, read back`} answers={answers} pageNo={1} />
    <div style={body}>
      <div style={{ ...box, background: TINT, borderColor: '#cfe6ea', marginBottom: 18 }}>
        <p style={label}>What we noticed</p>
        <p style={{ ...text, fontSize: 15, color: INK }}>{analysis.noticed}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 18 }}>
        <div style={box}>
          <p style={label}>Your strengths</p>
          {analysis.strengths.map((s, i) => (
            <div key={i} style={{ marginBottom: i < analysis.strengths.length - 1 ? 12 : 0 }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: INK }}>{s.title}</p>
              <p style={{ ...text, fontSize: 13 }}>{s.evidence}</p>
            </div>
          ))}
        </div>
        <div style={box}>
          <p style={label}>What could hold you back</p>
          {analysis.holdBack.length ? (
            analysis.holdBack.map((h, i) => (
              <p key={i} style={{ ...text, fontSize: 13, marginBottom: i < analysis.holdBack.length - 1 ? 12 : 0 }}>
                {h}
              </p>
            ))
          ) : (
            <p style={{ ...text, fontSize: 13 }}>Nothing major stood out. Keep an eye on your energy and hours as Q1 gets busy.</p>
          )}
        </div>
      </div>

      <p style={label}>Where this could take you</p>
      <div style={{ display: 'grid', gap: 10 }}>
        {analysis.opportunities.map((o, i) => (
          <div key={o.id} style={{ ...box, padding: '14px 18px', display: 'grid', gridTemplateColumns: '28px 1fr', gap: 12 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: TEAL, lineHeight: 1 }}>{i + 1}</div>
            <div>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: INK }}>
                {o.title}
                {o.basedOn && <span style={{ fontWeight: 500, color: MUTED }}> · builds on {o.basedOn}</span>}
              </p>
              <p style={{ ...text, fontSize: 13 }}>{o.why}</p>
              <p style={{ ...text, fontSize: 13, color: TEAL, marginTop: 4 }}>By March: {o.byMarch}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
    <Footer />
  </div>
);

export const PdfPageTwo: React.FC<{ answers: PlanAnswers; roadmap: Roadmap }> = ({ answers, roadmap }) => (
  <div style={page} className="pdf-page">
    <Header title="Your Q1 plan: January to March 2027" answers={answers} pageNo={2} />
    <div style={body}>
      <div style={{ ...box, borderColor: TEAL, background: TINT, marginBottom: 16 }}>
        <p style={label}>Your one bet for Q1 · by 31st March 2027</p>
        <p style={{ margin: 0, fontSize: 21, fontWeight: 800, lineHeight: 1.3, color: INK }}>{roadmap.focus}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <div style={box}>
          <p style={label}>What has to be true</p>
          <p style={text}>{roadmap.assumption}</p>
          <p style={{ ...label, marginTop: 14 }}>Test it in January</p>
          <p style={{ ...text, fontSize: 13 }}>{roadmap.testThisJanuary}</p>
        </div>
        <div style={box}>
          <p style={label}>One number to watch</p>
          <p style={{ ...text, fontWeight: 700, color: INK }}>{roadmap.metric.metric}</p>
          <p style={{ ...text, fontSize: 13, marginTop: 8 }}>
            <strong style={{ color: INK }}>Keep it honest with: </strong>
            {roadmap.metric.counter}
          </p>
          <p style={{ ...text, fontSize: 12, color: MUTED, marginTop: 10 }}>{roadmap.metric.why}</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <div style={box}>
          <p style={label}>First step this week · {roadmap.firstStep.timeEstimate}</p>
          <p style={text}>{roadmap.firstStep.action}</p>
          <p style={{ ...label, marginTop: 14 }}>Your if-then plan</p>
          <p style={{ ...text, fontSize: 13 }}>{roadmap.ifThen}</p>
        </div>
        <div style={box}>
          <p style={label}>Watch-outs</p>
          {roadmap.watchOuts.length ? (
            roadmap.watchOuts.map((w, i) => (
              <p key={i} style={{ ...text, fontSize: 13, marginBottom: 10 }}>
                {w}
              </p>
            ))
          ) : (
            <p style={{ ...text, fontSize: 13 }}>Your plan fits your time and energy. Protect it.</p>
          )}
        </div>
      </div>

      <div style={{ ...box, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, padding: '14px 18px' }}>
        {['January', 'February', 'March'].map((m, i) => (
          <div key={m}>
            <p style={{ ...label, marginBottom: 4 }}>{m}</p>
            <p style={{ ...text, fontSize: 12 }}>
              {i === 0
                ? 'Run your test and take your first step.'
                : i === 1
                ? `Check your number. Double down or adjust.`
                : 'Push to your finish line and review the quarter.'}
            </p>
          </div>
        ))}
      </div>

      <div style={{ ...box, marginTop: 16, padding: '14px 18px' }}>
        <p style={{ ...label, marginBottom: 4 }}>Track your number each week</p>
        <p style={{ ...text, fontSize: 12, color: MUTED, marginBottom: 10 }}>{roadmap.metric.metric}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} style={{ border: `1px solid ${LINE}`, borderRadius: 10, height: 52, padding: '5px 8px' }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: MUTED }}>Week {i + 1}</span>
            </div>
          ))}
        </div>
      </div>

      {roadmap.checkInDate && (
        <p style={{ ...text, fontSize: 13, color: MUTED, marginTop: 16 }}>
          We'll check in on <strong style={{ color: INK }}>{roadmap.checkInDate}</strong>. Fresh starts help.
        </p>
      )}
    </div>
    <Footer />
  </div>
);

/** Full-screen preview of both pages, with a download made from the same pages. */
export const PdfPreview: React.FC<{
  answers: PlanAnswers;
  analysis: Analysis;
  roadmap: Roadmap;
  onClose: () => void;
}> = ({ answers, analysis, roadmap, onClose }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.45);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / PAGE_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const download = async () => {
    if (!captureRef.current || busy) return;
    setBusy(true);
    try {
      await document.fonts?.ready;
      const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
      const pages: HTMLElement[] = Array.from(captureRef.current.querySelectorAll<HTMLElement>('.pdf-page'));
      for (let i = 0; i < pages.length; i++) {
        const canvas = await html2canvas(pages[i], { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
        if (i > 0) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
      }
      const safeName = (answers.name || 'Founder').replace(/[^a-zA-Z0-9]/g, '-');
      pdf.save(`${safeName}-Yenko-Q1-Roadmap.pdf`);
    } finally {
      setBusy(false);
    }
  };

  const Scaled: React.FC<React.PropsWithChildren> = ({ children }) => (
    <div style={{ width: PAGE_W * scale, height: PAGE_H * scale }} className="mx-auto rounded-lg overflow-hidden shadow-lg ring-1 ring-black/5">
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: PAGE_W }}>{children}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm overflow-y-auto animate-fade-in" role="dialog" aria-modal="true">
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-sm sm:text-base truncate">Your PDF preview</p>
            <p className="text-xs text-slate-500">2 pages · exactly what downloads</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={download}
              disabled={busy}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#10788b] text-white hover:bg-[#0d6373] disabled:bg-slate-300 cursor-pointer"
            >
              {busy ? 'Preparing...' : 'Download PDF'}
            </button>
          </div>
        </div>
      </div>
      <div ref={wrapRef} className="max-w-3xl mx-auto px-4 py-6 space-y-5">
        <Scaled>
          <PdfPageOne answers={answers} analysis={analysis} />
        </Scaled>
        <Scaled>
          <PdfPageTwo answers={answers} roadmap={roadmap} />
        </Scaled>
      </div>
      {/* Full-size copy used for the download capture (off-screen). */}
      <div ref={captureRef} aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
        <PdfPageOne answers={answers} analysis={analysis} />
        <PdfPageTwo answers={answers} roadmap={roadmap} />
      </div>
    </div>
  );
};
