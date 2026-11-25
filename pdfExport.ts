import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { FounderSummary, Pathway } from './types';

export interface PDFExportProps {
  userName: string;
  degreeArea: string;
  conceptAnchor: string;
  summary: FounderSummary;
  pathwayChoice: Pathway;
}

/**
 * Normalizes scores (0-30 scale) into coordinate plane percentage (12% to 88%)
 */
function normalizeScore(score: number): number {
  const clamped = Math.max(0, Math.min(30, score));
  return 12 + (clamped / 30) * 76;
}

/**
 * Generates an executive, professional PDF Founder Profile
 * using Option A (Architectural Light 2x2 Matrix), balanced full-page A4 spacing,
 * and high-contrast, accessible typography.
 */
export async function generateFounderPDF(props: PDFExportProps): Promise<Blob | null> {
  const { userName, degreeArea, conceptAnchor, summary, pathwayChoice } = props;

  const displayName = userName.trim() || 'Founder';
  const cleanArchetype = summary.stageArchetype
    ? summary.stageArchetype.replace(/You match the\s*['"]?|['"]?\s*style\s*.*$/gi, '').trim()
    : summary.profileName;

  // Clean narrative without student name starting it or awkward raw quoting
  let cleanNarrative = summary.stageNarrative
    ? summary.stageNarrative
        .replace(new RegExp(`^${userName},?\\s*`, 'i'), '')
        .replace(/^pairing your background in [^,]+with your [^,]+style gives you/i, 'Pairing your studies with your founder style gives you')
        .replace(/^exploring [^,]+with your background in [^,]+gives you/i, 'Exploring ideas with your background gives you')
        .trim()
    : summary.description;

  // Anti-verbatim cleanup: strip any quoted raw user notes if present
  cleanNarrative = cleanNarrative.replace(/"[^"]*"/g, 'your concept').trim();

  const strengths = summary.stageStrengths || summary.coreStrengths || [
    'Quick at turning ideas into tangible early experiments',
    'Natural curiosity for solving real-world student and market problems',
    'Open to rapid testing, user dialogue, and constructive feedback',
  ];

  const opportunities = (summary.stageOpportunities || summary.stageAreas || [
    `Apply practical methodologies from your ${degreeArea} studies to your concept.`,
    'Validate core assumptions through quick peer conversations.',
    'Test your ideas with a simple prototype this week.',
  ]).slice(0, 3);

  const rawUnlocks = summary.stageMindful && summary.stageMindful.length > 0
    ? summary.stageMindful.map(m =>
        m
          .replace(/^your next unlock:?\s*/i, '')
          .replace(/^(?:watch-out|blind spot|careful|mindful of):?\s*/i, '')
          .replace(/^(?:needs help (?:with|to)|struggles (?:with|to)|lacks|cannot|finds it difficult to)\s*/i, 'Focus on ')
      )
    : [
        'Focus on validating your single riskiest assumption before building extra features.',
        'Share your early thoughts with 3 trusted peers — real conversations accelerate clarity.',
      ];

  const unlocks = rawUnlocks.map(txt => txt.charAt(0).toUpperCase() + txt.slice(1));

  const essentials = summary.classicRoutes || [
    {
      title: 'Rapid Prototype Testing',
      whyItFits: 'Validates genuine user demand before investing heavy build time.',
      firstStep: 'Sketch 3 core screens on paper and ask 3 peers for feedback.',
      resource: 'The Mom Test by Rob Fitzpatrick',
      rationale: 'Validates user demand before heavy build time.',
    },
    {
      title: 'Customer Problem Discovery',
      whyItFits: 'Running open-ended, non-leading conversations to uncover the unvarnished day-to-day frustrations users face. This fits your background by replacing assumptions with authentic user evidence before committing resources.',
      firstStep: 'Conduct 3 brief 15-minute chats around their current workarounds.',
      resource: 'Talking to Humans by Giff Constable',
      rationale: 'Uncover real pain points so you solve genuine friction rather than guessed needs.',
    },
  ];

  const formatPdfCardTitle = (rawTitle?: string) => {
    if (!rawTitle) return "''";
    const clean = rawTitle
      .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
      .replace(/^['"]+|['"]+$/g, '')
      .trim();
    return `'${clean}'`;
  };

  const essentialItem = summary.classicRoutes?.[0] || {
    title: 'Rapid Prototype Testing',
    whyItFits: 'Testing rough, clickable or paper versions of your concept directly with potential users to observe real reactions before writing extensive code. For your project, this bridges your studies with early founder execution by ensuring you build what people actually need.',
    resource: 'The Mom Test by Rob Fitzpatrick',
    rationale: 'Put a 1-page prototype in front of 5 target users this week to see what resonates.',
  };

  const exploreItem = summary.nonLinearRoutes?.[0] || {
    title: 'Everyday Habit Mechanics',
    whyItFits: 'Studying the behavioral triggers, routine actions, and intrinsic feedback loops that make a product an effortless daily habit. For your project, this elevates technical execution by designing intuitive engagement rather than relying on noisy notifications.',
    resource: 'Hooked by Nir Eyal',
    rationale: 'Design subtle feedback loops so users return naturally without intrusive push notifications.',
  };

  const cleanFocusHandle = (
    summary.ventureAnchor ||
    (conceptAnchor
      ? conceptAnchor
          .replace(/^(i am building|i want to build|working on|an idea for|exploring)\s+/i, '')
          .split('.')[0]
          .slice(0, 36)
      : '') ||
    (pathwayChoice === 'builder' ? 'Creative Project' : 'Early Exploration')
  ).trim();

  const todayStr = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Calculate coordinates for Option A (Architectural Light 2x2 Matrix)
  const rawVision = summary.visionScore ?? 15;
  const rawExecution = summary.executionScore ?? 15;
  const xPercent = normalizeScore(rawExecution);
  const yPercent = 100 - normalizeScore(rawVision); // Invert so high vision is at top

  // Preload real Yenko logo as base64 for reliable html2canvas rendering
  const logoUrl = 'https://i.postimg.cc/d3ck0wcp/Yenko-logo-draft-8-1-1.png';
  let logoDataUrl = logoUrl;
  try {
    const res = await fetch(logoUrl, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      logoDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => resolve(logoUrl);
        reader.readAsDataURL(blob);
      });
    }
  } catch {
    logoDataUrl = logoUrl;
  }

  // Create high-res off-screen render container matched exactly to A4 proportions
  // A4 ratio: 210mm x 297mm = 1:1.4142857 -> 820px width x 1160px height
  const container = document.createElement('div');
  container.id = 'yenko-pdf-print-container';
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '820px';
  container.style.height = '1160px';
  container.style.minHeight = '1160px';
  container.style.maxHeight = '1160px';
  container.style.backgroundColor = '#FFFFFF';
  container.style.color = '#0F172A';
  container.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  container.style.padding = '32px 38px';
  container.style.boxSizing = 'border-box';
  container.style.zIndex = '-999';

  container.innerHTML = `
    <div style="width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: space-between; line-height: 1.4; font-size: 12.5px;">
      
      <!-- HEADER: Centred Yenko Logo & Title (Enlarged Logo, No Extra yenko Text) -->
      <div style="text-align: center; border-bottom: 1.5px solid #E2E8F0; padding-bottom: 12px;">
        <div style="display: flex; justify-content: center; align-items: center; margin-bottom: 8px;">
          <img
            src="${logoDataUrl}"
            alt="Yenko"
            crossOrigin="anonymous"
            style="height: 48px; width: auto; max-width: 60px; object-fit: contain; display: block;"
          />
        </div>

        <h1 style="font-size: 21px; font-weight: 800; color: #0F172A; margin: 0 0 4px; letter-spacing: -0.02em;">
          Hey ${displayName}, here's your Yenko Founder Profile
        </h1>
        
        <div style="font-size: 12px; color: #475569;">
          Prepared for <strong style="color: #1E293B;">${displayName}</strong> · ${todayStr} · <span style="color: #10788B; font-weight: 700;">Based on your answers</span>
        </div>
      </div>

      <!-- CONTEXT PILLS: Academic Lens & Clean Focus Handle -->
      <div style="display: flex; gap: 8px; justify-content: center; align-items: center; margin: 4px 0 2px;">
        <div style="background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 9999px; padding: 4px 14px; font-size: 11px; font-weight: 500; color: #475569; letter-spacing: -0.01em;">
          Academic Lens: <strong style="color: #0F172A; font-weight: 700;">${degreeArea || 'All Disciplines'}</strong>
        </div>
        <div style="background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 9999px; padding: 4px 14px; font-size: 11px; font-weight: 500; color: #475569; letter-spacing: -0.01em;">
          Focus: <strong style="color: #0F172A; font-weight: 700;">${cleanFocusHandle}</strong>
        </div>
        <div style="background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 9999px; padding: 4px 14px; font-size: 11px; font-weight: 500; color: #475569; letter-spacing: -0.01em;">
          Path: <strong style="color: #0F172A; font-weight: 700; text-transform: capitalize;">${pathwayChoice} Pathway</strong>
        </div>
      </div>

      <!-- ROW 1: HERO ARCHETYPE CARD + OPTION A ARCHITECTURAL LIGHT 2x2 MATRIX -->
      <div style="display: grid; grid-template-columns: 1fr 220px; gap: 16px; background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 14px 18px; box-shadow: 0 1px 3px rgba(0,0,0,0.02);">
        
        <!-- Left: Hero Archetype & Narrative -->
        <div style="display: flex; flex-direction: column; justify-content: center;">
          <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
            <span style="font-size: 32px; line-height: 1;">${summary.emoji || '🚀'}</span>
            <div>
              <span style="font-size: 10.5px; font-weight: 800; letter-spacing: 0.1em; color: #10788B; text-transform: uppercase;">
                Your Founder Style
              </span>
              <h2 style="font-size: 21px; font-weight: 800; color: #0F172A; margin: 0; letter-spacing: -0.01em;">
                ${cleanArchetype}
              </h2>
            </div>
          </div>

          <p style="font-size: 12.5px; font-weight: 600; color: #334155; margin: 0 0 6px; line-height: 1.4;">
            ${summary.description}
          </p>

          <p style="font-size: 12px; color: #475569; margin: 0; line-height: 1.5;">
            ${cleanNarrative}
          </p>
        </div>

        <!-- Right: 2x2 Matrix Plane -->
        <div style="background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 12px; padding: 8px 8px 6px; display: flex; flex-direction: column; justify-content: space-between; position: relative;">
          <div style="font-size: 9.5px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.08em; text-align: center; margin-bottom: 2px;">
            Vision vs. Execution Grid
          </div>

          <div style="position: relative; width: 170px; height: 110px; margin: 0 auto; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 8px; overflow: hidden;">
            <div style="position: absolute; top: 50%; left: 0; width: 100%; height: 1px; background: #E2E8F0;"></div>
            <div style="position: absolute; left: 50%; top: 0; width: 1px; height: 100%; background: #E2E8F0;"></div>

            <div style="position: absolute; top: 4px; left: 6px; font-size: 8px; font-weight: 700; color: #475569; max-width: 65px; line-height: 1.1;">
              Visionary Pioneer
            </div>
            <div style="position: absolute; top: 4px; right: 6px; font-size: 8px; font-weight: 700; color: #475569; text-align: right; max-width: 65px; line-height: 1.1;">
              Strategic Innovator
            </div>
            <div style="position: absolute; bottom: 4px; left: 6px; font-size: 8px; font-weight: 700; color: #475569; max-width: 65px; line-height: 1.1;">
              Growth Seeker
            </div>
            <div style="position: absolute; bottom: 4px; right: 6px; font-size: 8px; font-weight: 700; color: #475569; text-align: right; max-width: 65px; line-height: 1.1;">
              Systematic Executor
            </div>

            <!-- Coordinate Dot -->
            <div style="position: absolute; left: ${xPercent}%; top: ${yPercent}%; transform: translate(-50%, -50%);">
              <div style="width: 14px; height: 14px; border-radius: 9999px; background: rgba(16, 120, 139, 0.25); display: flex; align-items: center; justify-content: center;">
                <div style="width: 7px; height: 7px; border-radius: 9999px; background: #10788B; border: 1.5px solid #FFFFFF;"></div>
              </div>
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; font-size: 8.5px; font-weight: 700; color: #334155; margin-top: 3px; padding: 0 4px;">
            <span>↑ High Vision</span>
            <span>High Execution →</span>
          </div>
        </div>

      </div>

      <!-- ROW 2: 3-COLUMN STRUCTURE (STRENGTHS, OPPORTUNITIES, KEY FOCUS AREAS) MATCHING WEB SUMMARY -->
      <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px;">
        
        <!-- Column 1: Core Strengths -->
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 12px 14px;">
          <div style="font-size: 11.5px; font-weight: 800; color: #0F172A; margin-bottom: 6px; display: flex; align-items: center; gap: 5px;">
            <span>💪</span>
            <span>Core Strengths</span>
          </div>
          <ul style="margin: 0; padding-left: 14px; font-size: 11.5px; color: #334155; line-height: 1.45;">
            ${strengths.map(s => `<li style="margin-bottom: 4px;">${s}</li>`).join('')}
          </ul>
        </div>

        <!-- Column 2: Opportunities -->
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 12px 14px;">
          <div style="font-size: 11.5px; font-weight: 800; color: #0F172A; margin-bottom: 6px; display: flex; align-items: center; gap: 5px;">
            <span>🌱</span>
            <span>Opportunities</span>
          </div>
          <ul style="margin: 0; padding-left: 14px; font-size: 11.5px; color: #334155; line-height: 1.45;">
            ${opportunities.map(o => `<li style="margin-bottom: 4px;">${o}</li>`).join('')}
          </ul>
        </div>

        <!-- Column 3: Key Focus Areas -->
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 12px 14px;">
          <div style="font-size: 11.5px; font-weight: 800; color: #0F172A; margin-bottom: 6px; display: flex; align-items: center; gap: 5px;">
            <span>🎯</span>
            <span>Key Focus Areas</span>
          </div>
          <ul style="margin: 0; padding-left: 14px; font-size: 11.5px; color: #334155; line-height: 1.45;">
            ${unlocks.map(u => `<li style="margin-bottom: 4px;">${u}</li>`).join('')}
          </ul>
        </div>
      </div>

      <!-- ROW 3: AREAS TO EXPLORE NEXT (2-CARD SIDE-BY-SIDE: 1 ESSENTIALS + 1 EXPLORE FURTHER) -->
      <div style="border: 1px solid #E2E8F0; border-radius: 14px; padding: 14px 18px; background: #FFFFFF;">
        <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 10px;">
          <div style="font-size: 12.5px; font-weight: 800; color: #0F172A; text-transform: uppercase; letter-spacing: 0.06em;">
            Areas to Explore Next
          </div>
          <div style="font-size: 11px; font-weight: 700; color: #10788B; letter-spacing: 0.01em;">
            Tailored Learning &amp; Strategic Angles
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
          
          <!-- Card 1: Essentials -->
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px 14px;">
            <div style="font-size: 10.5px; font-weight: 800; color: #10788B; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 4px;">
              Essentials
            </div>
            <div style="font-weight: 800; font-size: 12.5px; color: #0F172A; margin-bottom: 6px;">
              ${formatPdfCardTitle(essentialItem.title)}
            </div>
            <div style="font-size: 11px; color: #475569; margin-top: 3px; line-height: 1.45;">
              <strong style="color: #334155;">🔍 Key Area of Research:</strong> ${essentialItem.whyItFits || essentialItem.rationale}
            </div>
            ${essentialItem.resource ? `
              <div style="font-size: 11px; color: #0F766E; margin-top: 6px; font-weight: 600; line-height: 1.4;">
                <strong>📚 Recommended Book / Resource:</strong> ${essentialItem.resource}
              </div>
            ` : ''}
          </div>

          <!-- Card 2: Explore Further -->
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px 14px;">
            <div style="font-size: 10.5px; font-weight: 800; color: #7C3AED; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 4px;">
              Explore Further
            </div>
            <div style="font-weight: 800; font-size: 12.5px; color: #0F172A; margin-bottom: 6px;">
              ${formatPdfCardTitle(exploreItem.title)}
            </div>
            <div style="font-size: 11px; color: #475569; margin-top: 3px; line-height: 1.45;">
              <strong style="color: #334155;">🔍 Key Area of Research:</strong> ${exploreItem.whyItFits || exploreItem.rationale}
            </div>
            ${exploreItem.resource ? `
              <div style="font-size: 11px; color: #7C3AED; margin-top: 6px; font-weight: 600; line-height: 1.4;">
                <strong>📚 Recommended Book / Resource:</strong> ${exploreItem.resource}
              </div>
            ` : ''}
          </div>

        </div>
      </div>

      <!-- CTA AND FOOTER: Centralised with yenkoapp.com Pill -->
      <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px 20px; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;">
        <div style="font-size: 13px; font-weight: 800; color: #0F172A;">
          Join the Yenko Community
        </div>
        <div style="font-size: 11px; color: #475569; max-width: 520px; line-height: 1.4;">
          Get your full roadmap, connect with fellow student founders, and access startup workshops.
        </div>
        <div style="display: flex; justify-content: center; width: 100%; margin-top: 4px;">
          <a
            id="yenko-pdf-cta-btn"
            href="https://yenkoapp.com"
            target="_blank"
            rel="noopener noreferrer"
            style="display: inline-flex; align-items: center; justify-content: center; text-align: center; background: #10788B; color: #FFFFFF; font-weight: 700; font-size: 12px; padding: 8px 32px; border-radius: 9999px; text-decoration: none; box-shadow: 0 1px 3px rgba(16, 120, 139, 0.2); letter-spacing: 0.01em;"
          >
            yenkoapp.com
          </a>
        </div>
      </div>

    </div>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2, // Sharp high-DPI export
      useCORS: true,
      backgroundColor: '#FFFFFF',
      logging: false,
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.96);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

    // Embed real clickable PDF link annotation for the Go to YenkoApp.com CTA button
    const ctaBtn = container.querySelector('#yenko-pdf-cta-btn') as HTMLElement | null;
    if (ctaBtn) {
      const containerRect = container.getBoundingClientRect();
      const btnRect = ctaBtn.getBoundingClientRect();
      if (containerRect.width > 0 && containerRect.height > 0) {
        const xPercent = (btnRect.left - containerRect.left) / containerRect.width;
        const yPercent = (btnRect.top - containerRect.top) / containerRect.height;
        const wPercent = btnRect.width / containerRect.width;
        const hPercent = btnRect.height / containerRect.height;

        const pdfX = xPercent * pdfWidth;
        const pdfY = yPercent * pdfHeight;
        const pdfW = wPercent * pdfWidth;
        const pdfH = hPercent * pdfHeight;

        pdf.link(pdfX, pdfY, pdfW, pdfH, { url: 'https://yenkoapp.com' });
      }
    }

    const safeName = displayName.replace(/[^a-zA-Z0-9]/g, '-');
    const filename = `${safeName}-Yenko-Founder-Profile.pdf`;
    pdf.save(filename);
    const blob = pdf.output('blob');
    return blob;
  } catch (err) {
    console.error('Failed to export PDF:', err);
    window.print();
    return null;
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}
