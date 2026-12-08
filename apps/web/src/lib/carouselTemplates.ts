// ==============================================================================
// SYNERGY IN-HOUSE CAROUSEL TEMPLATES, VARIABLE ENGINE & RASTERIZATION
// ==============================================================================

export type CanvasAspectKey = '4:5' | '1:1' | '9:16' | '16:9' | '4:3' | 'custom';

export interface CanvasPreset {
  key: Exclude<CanvasAspectKey, 'custom'>;
  label: string;
  shortLabel: string;
  platformHint: string;
  width: number;
  height: number;
  exportResolution: string;
}

export const CANVAS_PRESETS: Record<Exclude<CanvasAspectKey, 'custom'>, CanvasPreset> = {
  '4:5': {
    key: '4:5',
    label: '4:5 Portrait (Instagram / LinkedIn)',
    shortLabel: '4:5 Portrait',
    platformHint: 'Instagram / LinkedIn',
    width: 360,
    height: 450,
    exportResolution: '1080 × 1350',
  },
  '1:1': {
    key: '1:1',
    label: '1:1 Square (Instagram / X)',
    shortLabel: '1:1 Square',
    platformHint: 'IG / LinkedIn / X',
    width: 400,
    height: 400,
    exportResolution: '1080 × 1080',
  },
  '9:16': {
    key: '9:16',
    label: '9:16 Story / Reel',
    shortLabel: '9:16 Story',
    platformHint: 'IG Story / Shorts',
    width: 360,
    height: 640,
    exportResolution: '1080 × 1920',
  },
  '16:9': {
    key: '16:9',
    label: '16:9 Landscape (LinkedIn / X)',
    shortLabel: '16:9 Wide',
    platformHint: 'LinkedIn / X / Deck',
    width: 560,
    height: 315,
    exportResolution: '1920 × 1080',
  },
  '4:3': {
    key: '4:3',
    label: '4:3 Classic Presentation',
    shortLabel: '4:3 Deck',
    platformHint: 'LinkedIn PDF / Slide',
    width: 480,
    height: 360,
    exportResolution: '1440 × 1080',
  },
};

export interface TemplateAuthorProfile {
  avatar: string;
  name: string;
  handle: string;
}

export const DEFAULT_AUTHOR_PROFILE: TemplateAuthorProfile = {
  avatar: '',
  name: 'CrossTech',
  handle: '@crosstech',
};

export const TEMPLATE_VARIABLES = [
  { token: '{{tag}}', label: 'Tag / Pill' },
  { token: '{{stat}}', label: 'Big Stat' },
  { token: '{{headline}}', label: 'Headline' },
  { token: '{{body}}', label: 'Body Copy' },
  { token: '{{footer_left}}', label: 'Footer Left' },
  { token: '{{footer_right}}', label: 'Footer Right' },
  { token: '{{avatar}}', label: 'Avatar URL' },
  { token: '{{name}}', label: 'Author Name' },
  { token: '{{handle}}', label: 'Author Handle' },
  { token: '{{accent}}', label: 'Accent Color' },
] as const;

export interface InhouseTemplateSlide {
  id: string;
  title: string;
  tag: string;
  headline: string;
  body: string;
  stat?: string;
  footerText: string;
  footerBadge: string;
  /**
   * Optional per-slide template HTML+CSS override containing {{variable}} placeholders.
   * Form fields populate these placeholders at render & compile time.
   */
  customHtml?: string;
}

export interface InhouseTemplate {
  id: string;
  name: string;
  badge: string;
  category:
    | 'Executive & B2B'
    | 'Thought Leadership'
    | 'Metrics & Growth'
    | 'Product Launch'
    | 'Educational SOP'
    | 'Quotes & Authority'
    | 'Custom';
  description: string;
  accentColors: string[];
  themeStyle: {
    bg: string;
    text: string;
    accent: string;
    tagBg: string;
    tagBorder: string;
    border?: string;
  };
  slides: InhouseTemplateSlide[];
  isCustom?: boolean;
  canvasPreset?: CanvasAspectKey;
  canvasWidth?: number;
  canvasHeight?: number;
  /**
   * Saved reusable HTML+CSS template containing {{placeholders}} for custom/saved templates.
   */
  htmlTemplate?: string;
  showAuthorHeader?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface TemplateVersionSnapshot {
  id: string;
  timestamp: string;
  label: string;
  slides: InhouseTemplateSlide[];
  templateHtml?: string;
  accentColor: string;
  canvasPreset: CanvasAspectKey;
  canvasWidth: number;
  canvasHeight: number;
}

export interface StyleVariation {
  id: string;
  name: string;
  description: string;
  css: string;
  previewSwatches: string[];
}

export const INHOUSE_TEMPLATES: Record<string, InhouseTemplate> = {
  executiveDark: {
    id: 'executiveDark',
    name: 'Executive Dark',
    badge: 'B2B Enterprise',
    category: 'Executive & B2B',
    description: 'Deep sapphire navy gradient with glowing pill badges and clean modern typography.',
    accentColors: ['#60a5fa', '#38bdf8', '#818cf8', '#34d399', '#f472b6'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    themeStyle: {
      bg: 'linear-gradient(135deg, #0b1120 0%, #111827 50%, #172554 100%)',
      text: '#ffffff',
      accent: '#60a5fa',
      tagBg: 'rgba(96, 165, 250, 0.14)',
      tagBorder: 'rgba(96, 165, 250, 0.25)',
    },
    slides: [
      {
        id: 'ed-1',
        title: 'Hook Slide',
        tag: 'Executive Brief',
        headline: 'The Asymmetric Advantage of AI Marketing Systems',
        body: 'Most marketing leaders assume more manual effort equals higher growth. The real competitive moat is autonomous systemization.',
        footerText: 'CrossTech Operations',
        footerBadge: '01 / 03',
      },
      {
        id: 'ed-2',
        title: 'Core Pillar',
        tag: 'Architecture',
        headline: 'Three Deterministic Execution Pillars',
        body: 'By separating strategy, copywriting, and quality verification into specialized agents, brand conformance reaches 99.4% with zero human fatigue.',
        footerText: 'Brand Safety',
        footerBadge: '02 / 03',
      },
      {
        id: 'ed-3',
        title: 'Scale & Deploy',
        tag: 'Scale & Dispatch',
        headline: 'Deterministic Multi-Platform Publishing',
        body: 'With Upstash Redis distributed locks, posts are published seamlessly to Instagram, LinkedIn, and X with zero duplicate dispatches.',
        footerText: 'Ready to Deploy →',
        footerBadge: '03 / 03',
      },
    ],
  },

  minimalEditorial: {
    id: 'minimalEditorial',
    name: 'Minimal Editorial',
    badge: 'Thought Leadership',
    category: 'Thought Leadership',
    description: 'Crisp Swiss light aesthetic with deep charcoal typography and royal blue accents.',
    accentColors: ['#1d4ed8', '#0f172a', '#059669', '#7c3aed', '#dc2626'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    themeStyle: {
      bg: '#ffffff',
      text: '#0f172a',
      accent: '#1d4ed8',
      tagBg: '#eff6ff',
      tagBorder: '#dbeafe',
      border: '1px solid #e2e8f0',
    },
    slides: [
      {
        id: 'me-1',
        title: 'The Challenge',
        tag: 'Strategy Audit',
        headline: '5 Signals Your Social Media Strategy is Outdated',
        body: 'Static canvas graphics and manual scheduling will not scale in 2026. Leading B2B teams operate continuous autonomous engines instead.',
        footerText: 'Synergy Editorial',
        footerBadge: '01 / 03',
      },
      {
        id: 'me-2',
        title: 'The Solution',
        tag: 'System Design',
        headline: 'Architecture Over Willpower',
        body: 'Replace fragmented tools with a continuous content engine. Strategy, generation, and distribution run seamlessly in one unified workspace.',
        footerText: 'Operational Playbook',
        footerBadge: '02 / 03',
      },
      {
        id: 'me-3',
        title: 'Action Item',
        tag: 'Next Steps',
        headline: 'Modernize Your Content Stack Today',
        body: 'Audit your active channels, connect your AI keys, and dispatch your first deterministic multi-slide carousel in under 5 minutes.',
        footerText: 'Swipe to Implement →',
        footerBadge: '03 / 03',
      },
    ],
  },

  viralMetrics: {
    id: 'viralMetrics',
    name: 'Viral Metrics & Proof',
    badge: 'Stats & Proof',
    category: 'Metrics & Growth',
    description: 'High-contrast dark card with glowing emerald numbers designed for case studies.',
    accentColors: ['#10b981', '#34d399', '#6ee7b7', '#38bdf8', '#facc15'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    themeStyle: {
      bg: 'linear-gradient(135deg, #050811 0%, #06141d 50%, #022c22 100%)',
      text: '#ffffff',
      accent: '#10b981',
      tagBg: 'rgba(16, 185, 129, 0.16)',
      tagBorder: 'rgba(16, 185, 129, 0.3)',
    },
    slides: [
      {
        id: 'vm-1',
        title: 'Headline Metric',
        tag: 'Growth Proof',
        stat: '+312%',
        headline: 'Quarterly Organic Reach Expansion',
        body: 'How we shifted from ad-hoc manual posting to multi-agent automated orchestration across 3 business entities.',
        footerText: 'Verified Data',
        footerBadge: '01 / 03',
      },
      {
        id: 'vm-2',
        title: 'Efficiency Metric',
        tag: 'Time Saved',
        stat: '18.4 hrs',
        headline: 'Weekly Marketing Labor Reclaimed',
        body: 'Creative directors spend their hours on strategic positioning while AI agents draft, verify, and format high-converting slide sequences.',
        footerText: 'Efficiency Audit',
        footerBadge: '02 / 03',
      },
      {
        id: 'vm-3',
        title: 'Conversion Stat',
        tag: 'ROI Realized',
        stat: '99.4%',
        headline: 'Brand Voice Conformance Score',
        body: 'Pre-flight brand rule evaluation ensures every post adheres to strict tone, typography, and logo usage guidelines before dispatch.',
        footerText: 'Case Study • Synergy',
        footerBadge: '03 / 03',
      },
    ],
  },

  productLaunch: {
    id: 'productLaunch',
    name: 'Tech Founder & Launch',
    badge: 'Product Release',
    category: 'Product Launch',
    description: 'Neon violet glow aesthetic with modern gradient typography for announcements.',
    accentColors: ['#a855f7', '#c084fc', '#e879f9', '#60a5fa', '#38bdf8'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    themeStyle: {
      bg: 'linear-gradient(135deg, #0f0728 0%, #1e1145 60%, #311054 100%)',
      text: '#ffffff',
      accent: '#c084fc',
      tagBg: 'rgba(192, 132, 252, 0.16)',
      tagBorder: 'rgba(192, 132, 252, 0.3)',
    },
    slides: [
      {
        id: 'pl-1',
        title: 'Release Hook',
        tag: 'Major Release',
        headline: 'Introducing Synergy 2.0: Autonomous Content Operations',
        body: 'The single pane of glass for B2B brands to scale high-frequency, high-quality carousel publishing without expanding headcount.',
        footerText: 'Release Notes v2.0',
        footerBadge: '01 / 03',
      },
      {
        id: 'pl-2',
        title: 'Key Feature',
        tag: 'Architecture',
        headline: 'Built-in Upstash Redis Distributed Locks',
        body: 'Never worry about double-publishing or race conditions. Synergy uses atomic Redis locking to guarantee single execution across workers.',
        footerText: 'Zero-Downtime Engine',
        footerBadge: '02 / 03',
      },
      {
        id: 'pl-3',
        title: 'Call to Action',
        tag: 'Live Demo',
        headline: 'Start Publishing in Under 60 Seconds',
        body: 'Connect your workspace social accounts, customize your brand guidelines, and schedule your first 10-slide carousel right now.',
        footerText: 'Try It Today →',
        footerBadge: '03 / 03',
      },
    ],
  },

  stepBlueprint: {
    id: 'stepBlueprint',
    name: 'Step-by-Step Blueprint',
    badge: 'Educational SOP',
    category: 'Educational SOP',
    description: 'Charcoal and amber gold theme tailored for frameworks, tutorials, and step guides.',
    accentColors: ['#f59e0b', '#fbbf24', '#f97316', '#38bdf8', '#34d399'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    themeStyle: {
      bg: 'linear-gradient(135deg, #1c1917 0%, #292524 50%, #451a03 100%)',
      text: '#ffffff',
      accent: '#fbbf24',
      tagBg: 'rgba(251, 191, 36, 0.15)',
      tagBorder: 'rgba(251, 191, 36, 0.3)',
    },
    slides: [
      {
        id: 'sp-1',
        title: 'Step 1: Hook',
        tag: 'Step 01: Audit',
        headline: 'Diagnose Your Social Pipeline Leaks',
        body: 'Identify where manual bottlenecks occur. If content takes more than 30 minutes from ideation to scheduling, your tooling is broken.',
        footerText: 'SOP Framework',
        footerBadge: '01 / 03',
      },
      {
        id: 'sp-2',
        title: 'Step 2: Structure',
        tag: 'Step 02: Standardize',
        headline: 'Standardize Your Visual Formats',
        body: 'Use predictable slide structures. Audiences retain information 65% better when typography, contrast, and layout are consistent.',
        footerText: 'B2B Blueprint',
        footerBadge: '02 / 03',
      },
      {
        id: 'sp-3',
        title: 'Step 3: Automate',
        tag: 'Step 03: Scale',
        headline: 'Schedule & Scale Without Burnout',
        body: 'Batch create your templates in Content Studio, compile to 2x retina PNGs, and schedule across all platforms at once.',
        footerText: 'Swipe to Save →',
        footerBadge: '03 / 03',
      },
    ],
  },

  thoughtLeadership: {
    id: 'thoughtLeadership',
    name: 'Thought Leadership Quote',
    badge: 'Executive Voice',
    category: 'Quotes & Authority',
    description: 'High-contrast monochrome bold aesthetic with big quotation styling and authority badges.',
    accentColors: ['#ffffff', '#60a5fa', '#34d399', '#f59e0b', '#f43f5e'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    themeStyle: {
      bg: '#000000',
      text: '#ffffff',
      accent: '#ffffff',
      tagBg: 'rgba(255, 255, 255, 0.12)',
      tagBorder: 'rgba(255, 255, 255, 0.25)',
      border: '1px solid rgba(255, 255, 255, 0.15)',
    },
    slides: [
      {
        id: 'tl-1',
        title: 'The Quote',
        tag: 'Core Principle',
        headline: '"Consistency isn\'t discipline. It\'s architecture."',
        body: 'The teams that publish every week without fail don\'t have more willpower. They have systems that make failure impossible.',
        footerText: 'Synergy Perspective',
        footerBadge: '01 / 02',
      },
      {
        id: 'tl-2',
        title: 'The Takeaway',
        tag: 'Execution Model',
        headline: 'Build Systems That Compound Daily',
        body: 'Automate your scheduling, templatize your visual designs, and spend your time only on high-leverage strategic decisions.',
        footerText: 'Follow for more →',
        footerBadge: '02 / 02',
      },
    ],
  },

  saasPlaybook: {
    id: 'saasPlaybook',
    name: 'SaaS Growth Playbook',
    badge: 'Conversion Engine',
    category: 'Product Launch',
    description: 'Electric cyan and slate navy aesthetic engineered for B2B product walkthroughs.',
    accentColors: ['#06b6d4', '#22d3ee', '#38bdf8', '#818cf8', '#10b981'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    themeStyle: {
      bg: 'linear-gradient(135deg, #082f49 0%, #0f172a 50%, #0369a1 100%)',
      text: '#ffffff',
      accent: '#22d3ee',
      tagBg: 'rgba(34, 211, 238, 0.15)',
      tagBorder: 'rgba(34, 211, 238, 0.3)',
    },
    slides: [
      {
        id: 'sb-1',
        title: 'Conversion Hook',
        tag: 'SaaS Playbook',
        stat: '10x',
        headline: 'Multiply Content Velocity with Personas',
        body: 'By connecting specialized AI personas to a central brand kit, product marketing teams launch 10x more carousel campaigns per quarter.',
        footerText: 'SaaS Growth Guide',
        footerBadge: '01 / 03',
      },
      {
        id: 'sb-2',
        title: 'Operational Flow',
        tag: 'Execution',
        headline: 'From Raw Code to Multi-Slide Retinas',
        body: 'Write or paste custom HTML, customize copy visual fields, and immediately compile to 2x retina PNGs ready for Instagram and LinkedIn.',
        footerText: 'Retina Engine',
        footerBadge: '02 / 03',
      },
      {
        id: 'sb-3',
        title: 'Next Action',
        tag: 'Get Started',
        headline: 'Deploy Your First Carousel Campaign',
        body: 'Select this template, adjust your brand colors, and hit Post or Schedule to push live across all connected social channels.',
        footerText: 'Start Now →',
        footerBadge: '03 / 03',
      },
    ],
  },

  frameworkMatrix: {
    id: 'frameworkMatrix',
    name: 'Framework & Matrix',
    badge: 'Strategic Matrix',
    category: 'Executive & B2B',
    description: 'Deep obsidian card with clean borders and emerald accents for business matrixes.',
    accentColors: ['#10b981', '#60a5fa', '#f59e0b', '#ec4899', '#8b5cf6'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    themeStyle: {
      bg: 'linear-gradient(135deg, #18181b 0%, #09090b 60%, #1c1917 100%)',
      text: '#ffffff',
      accent: '#10b981',
      tagBg: 'rgba(16, 185, 129, 0.14)',
      tagBorder: 'rgba(16, 185, 129, 0.28)',
      border: '1px solid rgba(255, 255, 255, 0.1)',
    },
    slides: [
      {
        id: 'fm-1',
        title: 'Framework Intro',
        tag: 'Strategy Matrix',
        headline: 'The 4-Quadrant Content Engine Model',
        body: 'High frequency with low quality harms your brand. Low frequency with high quality misses market momentum. Autonomous systems give you both.',
        footerText: 'Strategic Framework',
        footerBadge: '01 / 03',
      },
      {
        id: 'fm-2',
        title: 'The Quadrant',
        tag: 'Analysis',
        headline: 'Autonomous Quality at High Velocity',
        body: 'Synergy combines multi-agent drafting, brand safety validation, and rasterized carousel publishing in one unified workflow.',
        footerText: 'Quadrant 4 Advantage',
        footerBadge: '02 / 03',
      },
      {
        id: 'fm-3',
        title: 'Implementation',
        tag: 'Action Plan',
        headline: 'Implement the Matrix in Your Business',
        body: 'Assign each persona their strategic role, select your favorite in-house templates, and watch your social engagement compound.',
        footerText: 'Synergy Playbook →',
        footerBadge: '03 / 03',
      },
    ],
  },
};

// ----------------------------------------------------------------------------
// PLACEHOLDER TEMPLATE BUILDER & HTML/CSS SPLITTER
// ----------------------------------------------------------------------------

export function buildPlaceholderTemplateHtml(
  theme: InhouseTemplate['themeStyle'],
  accentOverride?: string,
  width: number = 360,
  height: number = 450,
  includeAuthorHeader: boolean = false
): string {
  const accent = accentOverride || theme.accent;
  const isLight = theme.text !== '#ffffff';
  const bodyColor = isLight ? '#475569' : '#94a3b8';
  const footerBorder = isLight ? '#e2e8f0' : 'rgba(255, 255, 255, 0.12)';
  const footerTextColor = isLight ? '#64748b' : '#94a3b8';
  const handleColor = isLight ? '#64748b' : '#94a3b8';

  return `<style>
  .carousel-slide {
    width: ${width}px;
    height: ${height}px;
    background: ${theme.bg};
    color: ${theme.text};
    font-family: 'Inter', -apple-system, sans-serif;
    padding: 32px;
    border-radius: 18px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;
    position: relative;
    overflow: hidden;
    ${theme.border ? `border: ${theme.border};` : ''}
    box-shadow: 0 20px 40px rgba(0,0,0,0.28);
  }
  .slide-top {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .author-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 4px;
  }
  .author-avatar {
    width: 34px;
    height: 34px;
    border-radius: 9999px;
    object-fit: cover;
    border: 2px solid {{accent}};
    flex-shrink: 0;
  }
  .author-avatar[src=""] {
    display: none;
  }
  .author-meta {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
  }
  .author-name {
    font-size: 12px;
    font-weight: 700;
    color: ${theme.text};
  }
  .author-handle {
    font-size: 11px;
    color: ${handleColor};
    font-weight: 500;
  }
  .tag {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: {{accent}};
    background: ${theme.tagBg};
    padding: 5px 12px;
    border-radius: 9999px;
    display: inline-block;
    width: fit-content;
    border: 1px solid ${theme.tagBorder};
  }
  .tag:empty {
    display: none;
  }
  .stat-huge {
    font-family: 'Montserrat', sans-serif;
    font-size: 46px;
    font-weight: 900;
    color: {{accent}};
    line-height: 1;
    margin: 6px 0 2px 0;
    letter-spacing: -0.03em;
  }
  .stat-huge:empty {
    display: none;
  }
  .headline {
    font-family: 'Montserrat', sans-serif;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.24;
    margin: 6px 0 6px 0;
    letter-spacing: -0.02em;
    color: ${theme.text};
  }
  .body {
    font-size: 13.5px;
    line-height: 1.55;
    color: ${bodyColor};
    margin: 0;
  }
  .slide-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid ${footerBorder};
    padding-top: 14px;
    font-size: 12px;
    color: ${footerTextColor};
    font-weight: 600;
  }
  .badge-number {
    font-family: monospace;
    color: {{accent}};
    background: ${theme.tagBg};
    padding: 3px 8px;
    border-radius: 6px;
    font-weight: 700;
  }
</style>

<div class="carousel-slide">
  <div class="slide-top">
    ${includeAuthorHeader ? `<div class="author-row">
      {{#if avatar}}<img class="author-avatar" src="{{avatar}}" alt="{{name}}" />{{/if}}
      <div class="author-meta">
        <span class="author-name">{{name}}</span>
        <span class="author-handle">{{handle}}</span>
      </div>
    </div>` : ''}
    <span class="tag">{{tag}}</span>
    {{#if stat}}<div class="stat-huge">{{stat}}</div>{{/if}}
    <h1 class="headline">{{headline}}</h1>
    <p class="body">{{body}}</p>
  </div>
  <div class="slide-footer">
    <span>{{footer_left}}</span>
    <span class="badge-number">{{footer_right}}</span>
  </div>
</div>`;
}

export function splitHtmlAndCss(rawHtml: string): { css: string; markup: string } {
  const styles: string[] = [];
  const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let m: RegExpExecArray | null;
  while ((m = styleRegex.exec(rawHtml)) !== null) {
    if (m[1].trim()) styles.push(m[1].trim());
  }
  let markup = rawHtml.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '').trim();
  // Unwrap full HTML document tags if the user pasted a complete <html>...<body> doc
  const bodyMatch = markup.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    markup = bodyMatch[1].trim();
  } else {
    markup = markup
      .replace(/<!DOCTYPE[^>]*>/gi, '')
      .replace(/<\/?(?:html|head|body)[^>]*>/gi, '')
      .trim();
  }
  return { css: styles.join('\n\n'), markup };
}

export function combineHtmlAndCss(css: string, markup: string): string {
  const cleanCss = css.trim();
  const cleanMarkup = markup.trim();
  if (!cleanCss) return cleanMarkup;
  return `<style>\n${cleanCss}\n</style>\n\n${cleanMarkup}`;
}

export function applyCanvasDimensionsToCss(
  css: string,
  width: number,
  height: number
): string {
  if (!css || !css.trim()) return css;
  const targetPattern = /(\.(?:carousel-slide|slide)\s*\{[^}]*?\})/i;
  if (targetPattern.test(css)) {
    return css.replace(targetPattern, (block) => {
      let next = block;
      if (/width\s*:\s*\d+px/i.test(next)) {
        next = next.replace(/width\s*:\s*\d+px/gi, `width: ${width}px`);
      } else {
        next = next.replace('{', `{\n  width: ${width}px;`);
      }
      if (/height\s*:\s*\d+px/i.test(next)) {
        next = next.replace(/height\s*:\s*\d+px/gi, `height: ${height}px`);
      } else {
        next = next.replace('{', `{\n  height: ${height}px;`);
      }
      return next;
    });
  }

  // Otherwise update the first CSS rule block whose dimensions are >= 100px
  let updated = false;
  return css.replace(/([^{}]+\{[^}]*?\})/g, (block) => {
    if (updated) return block;
    const wm = block.match(/width\s*:\s*(\d+)px/i);
    const hm = block.match(/height\s*:\s*(\d+)px/i);
    if (wm && hm && parseInt(wm[1], 10) >= 100 && parseInt(hm[1], 10) >= 100) {
      updated = true;
      return block
        .replace(/width\s*:\s*\d+px/i, `width: ${width}px`)
        .replace(/height\s*:\s*\d+px/i, `height: ${height}px`);
    }
    return block;
  });
}

export function applyCanvasDimensionsToHtml(
  rawHtml: string,
  width: number,
  height: number
): string {
  if (!rawHtml || !rawHtml.trim()) return rawHtml;
  const { css, markup } = splitHtmlAndCss(rawHtml);
  if (!css) return rawHtml;
  return combineHtmlAndCss(applyCanvasDimensionsToCss(css, width, height), markup);
}

/**
 * Isolates a slide's <style> rules under a unique wrapper class so multiple
 * previews, CSS variations, and hidden raster sandboxes never collide in the DOM.
 */
export function scopeSlideHtml(html: string, scopeClass: string): string {
  const { css, markup } = splitHtmlAndCss(html);
  if (!css) {
    return `<div class="${scopeClass}">${markup}</div>`;
  }

  const cleanedCss = css.replace(/\/\*[\s\S]*?\*\//g, '');

  const prefixSelectors = (selectorGroup: string) =>
    selectorGroup
      .split(',')
      .map((sel) => {
        const s = sel.trim();
        if (!s) return s;
        if (/^(body|html|:root)$/i.test(s)) return `.${scopeClass}`;
        if (s.startsWith(`.${scopeClass}`)) return s;
        return `.${scopeClass} ${s}`;
      })
      .filter(Boolean)
      .join(', ');

  const scopeBlock = (input: string): string => {
    let out = '';
    let i = 0;
    const len = input.length;

    while (i < len) {
      const openIdx = input.indexOf('{', i);
      if (openIdx === -1) {
        out += input.slice(i);
        break;
      }

      const header = input.slice(i, openIdx).trim();
      // Find matching closing brace
      let depth = 1;
      let j = openIdx + 1;
      while (j < len && depth > 0) {
        if (input[j] === '{') depth++;
        else if (input[j] === '}') depth--;
        j++;
      }
      const body = input.slice(openIdx + 1, j - 1);

      if (header.startsWith('@')) {
        if (/^@(media|supports|layer)/i.test(header)) {
          out += `${header} {\n${scopeBlock(body)}\n}\n`;
        } else {
          // @keyframes, @font-face, etc. — leave untouched
          out += `${header} {${body}}\n`;
        }
      } else {
        out += `${prefixSelectors(header)} {${body}}\n`;
      }

      i = j;
    }

    return out;
  };

  const scopedCss = scopeBlock(cleanedCss);
  return `<style>\n${scopedCss}\n</style>\n<div class="${scopeClass}">${markup}</div>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBodyHtml(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br/>');
}

/**
 * Compiles any HTML+CSS template containing {{placeholders}} with the active slide's
 * field values and author identity.
 * Supports:
 * - {{tag}}, {{stat}}, {{headline}}, {{body}}, {{footer_left}}, {{footer_right}}
 * - {{avatar}}, {{name}}, {{handle}}, {{accent}}
 * - {{#if key}}...{{/if}} conditional blocks
 */
export function compileTemplateWithVariables(
  rawTemplateHtml: string,
  slide: InhouseTemplateSlide,
  authorProfile: TemplateAuthorProfile = DEFAULT_AUTHOR_PROFILE,
  accentColor: string = '#60a5fa'
): string {
  const vars: Record<string, string> = {
    tag: slide.tag || '',
    stat: slide.stat || '',
    headline: slide.headline || '',
    body: slide.body || '',
    footer_left: slide.footerText || '',
    footerLeft: slide.footerText || '',
    footer_right: slide.footerBadge || '',
    footerRight: slide.footerBadge || '',
    avatar: authorProfile.avatar || '',
    name: authorProfile.name || '',
    handle: authorProfile.handle || '',
    accent: accentColor || '#60a5fa',
  };

  let output = rawTemplateHtml;

  // 1. Evaluate {{#if key}}...{{/if}} blocks
  output = output.replace(
    /\{\{#if\s+([a-zA-Z0-9_]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_, key: string, inner: string) => {
      const val = (vars[key] || '').trim();
      return val.length > 0 ? inner : '';
    }
  );

  // 2. Replace {{variable}} placeholders
  output = output.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
    if (!(key in vars)) return match;
    const rawVal = vars[key];
    if (key === 'body') {
      return formatBodyHtml(rawVal);
    }
    if (key === 'avatar' || key === 'accent') {
      return escapeHtml(rawVal);
    }
    return escapeHtml(rawVal);
  });

  return output;
}

/**
 * Generates the final rendered HTML for a slide, always using the template's
 * placeholder HTML/CSS (or slide's customHtml if overridden) + slide variable values.
 */
export function generateTemplateSlideHtml(
  slide: InhouseTemplateSlide,
  theme: InhouseTemplate['themeStyle'],
  accentOverride?: string,
  options?: {
    templateHtml?: string;
    authorProfile?: TemplateAuthorProfile;
    width?: number;
    height?: number;
    includeAuthorHeader?: boolean;
  }
): string {
  const accent = accentOverride || theme.accent;
  const rawTemplate =
    (slide.customHtml && slide.customHtml.trim()) ||
    (options?.templateHtml && options.templateHtml.trim()) ||
    buildPlaceholderTemplateHtml(
      theme,
      accent,
      options?.width || 360,
      options?.height || 450,
      options?.includeAuthorHeader || false
    );

  return compileTemplateWithVariables(
    rawTemplate,
    slide,
    options?.authorProfile || DEFAULT_AUTHOR_PROFILE,
    accent
  );
}

// ----------------------------------------------------------------------------
// CSS-ONLY STYLE VARIATIONS ENGINE (Preserves HTML & Placeholders 100%)
// ----------------------------------------------------------------------------

export function generateCssStyleVariations(
  currentRawHtml: string,
  tone: string = 'business',
  width: number = 360,
  height: number = 450
): StyleVariation[] {
  const { css } = splitHtmlAndCss(currentRawHtml);
  const baseFont =
    tone === 'harsh_truth'
      ? "'Montserrat', sans-serif"
      : tone === 'motivational'
      ? "'Plus Jakarta Sans', 'Inter', sans-serif"
      : "'Inter', -apple-system, sans-serif";

  const presets = [
    {
      id: 'var-obsidian-emerald',
      name: 'Obsidian Emerald',
      description: 'High-contrast carbon slate with crisp emerald signal accents',
      bg: 'linear-gradient(145deg, #09090b 0%, #111827 55%, #064e3b 100%)',
      text: '#ffffff',
      bodyColor: '#cbd5e1',
      accent: '#34d399',
      tagBg: 'rgba(52, 211, 153, 0.14)',
      tagBorder: 'rgba(52, 211, 153, 0.35)',
      footerBorder: 'rgba(255, 255, 255, 0.12)',
      border: '1px solid rgba(52, 211, 153, 0.22)',
      swatches: ['#09090b', '#34d399', '#ffffff'],
    },
    {
      id: 'var-swiss-editorial',
      name: 'Swiss Paper Editorial',
      description: 'Clean ultra-legible alabaster card with cobalt editorial contrast',
      bg: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
      text: '#0f172a',
      bodyColor: '#475569',
      accent: '#2563eb',
      tagBg: '#eff6ff',
      tagBorder: '#bfdbfe',
      footerBorder: '#e2e8f0',
      border: '1px solid #cbd5e1',
      swatches: ['#ffffff', '#2563eb', '#0f172a'],
    },
    {
      id: 'var-crimson-authority',
      name: tone === 'harsh_truth' ? 'Harsh Truth Noir' : 'Solar Ember Noir',
      description: 'Bold dark charcoal gradient with punchy amber-rose urgency accents',
      bg:
        tone === 'harsh_truth'
          ? 'linear-gradient(145deg, #0a0a0a 0%, #1c1917 60%, #450a0a 100%)'
          : 'linear-gradient(145deg, #18181b 0%, #27272a 55%, #431407 100%)',
      text: '#ffffff',
      bodyColor: '#d4d4d8',
      accent: tone === 'harsh_truth' ? '#fb7185' : '#fbbf24',
      tagBg: tone === 'harsh_truth' ? 'rgba(251, 113, 133, 0.16)' : 'rgba(251, 191, 36, 0.16)',
      tagBorder: tone === 'harsh_truth' ? 'rgba(251, 113, 133, 0.35)' : 'rgba(251, 191, 36, 0.35)',
      footerBorder: 'rgba(255, 255, 255, 0.14)',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      swatches: ['#0a0a0a', tone === 'harsh_truth' ? '#fb7185' : '#fbbf24', '#ffffff'],
    },
  ];

  return presets.map((p) => {
    // Keep any extra custom CSS classes from user's CSS, while cleanly updating core theme tokens
    const generatedCss = `.carousel-slide {
  width: ${width}px;
  height: ${height}px;
  background: ${p.bg};
  color: ${p.text};
  font-family: ${baseFont};
  padding: 32px;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-sizing: border-box;
  position: relative;
  overflow: hidden;
  border: ${p.border};
  box-shadow: 0 22px 44px rgba(0, 0, 0, 0.26);
}
.slide-top {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.author-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}
.author-avatar {
  width: 34px;
  height: 34px;
  border-radius: 9999px;
  object-fit: cover;
  border: 2px solid ${p.accent};
  flex-shrink: 0;
}
.author-avatar[src=""] { display: none; }
.author-meta { display: flex; flex-direction: column; line-height: 1.2; }
.author-name { font-size: 12px; font-weight: 700; color: ${p.text}; }
.author-handle { font-size: 11px; color: ${p.bodyColor}; font-weight: 500; }
.tag {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: ${p.accent};
  background: ${p.tagBg};
  padding: 5px 12px;
  border-radius: 9999px;
  display: inline-block;
  width: fit-content;
  border: 1px solid ${p.tagBorder};
}
.tag:empty { display: none; }
.stat-huge {
  font-family: 'Montserrat', sans-serif;
  font-size: 46px;
  font-weight: 900;
  color: ${p.accent};
  line-height: 1;
  margin: 6px 0 2px 0;
  letter-spacing: -0.03em;
}
.stat-huge:empty { display: none; }
.headline {
  font-family: 'Montserrat', sans-serif;
  font-size: 22px;
  font-weight: 800;
  line-height: 1.24;
  margin: 6px 0 6px 0;
  letter-spacing: -0.02em;
  color: ${p.text};
}
.body {
  font-size: 13.5px;
  line-height: 1.58;
  color: ${p.bodyColor};
  margin: 0;
}
.slide-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid ${p.footerBorder};
  padding-top: 14px;
  font-size: 12px;
  color: ${p.bodyColor};
  font-weight: 600;
}
.badge-number {
  font-family: monospace;
  color: ${p.accent};
  background: ${p.tagBg};
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: 700;
}`;

    // Preserve any user-defined custom selectors not in standard set
    const standardSelectors = new Set([
      '.carousel-slide',
      '.slide-top',
      '.author-row',
      '.author-avatar',
      '.author-avatar[src=""]',
      '.author-meta',
      '.author-name',
      '.author-handle',
      '.tag',
      '.tag:empty',
      '.stat-huge',
      '.stat-huge:empty',
      '.headline',
      '.body',
      '.slide-footer',
      '.badge-number',
    ]);

    const extraRules: string[] = [];
    const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = ruleRegex.exec(css)) !== null) {
      const sel = m[1].trim();
      if (!standardSelectors.has(sel) && !sel.startsWith('@')) {
        extraRules.push(`${sel} {\n${m[2].trim()}\n}`);
      }
    }

    return {
      id: p.id,
      name: p.name,
      description: p.description,
      css: extraRules.length > 0 ? `${generatedCss}\n${extraRules.join('\n')}` : generatedCss,
      previewSwatches: p.swatches,
    };
  });
}

// ----------------------------------------------------------------------------
// RASTERIZATION UTILITIES
// ----------------------------------------------------------------------------
export const extractSlideDimensions = (html: string) => {
  const slideRuleMatch =
    html.match(/\.carousel-slide\s*\{([^}]+)\}/i) ||
    html.match(/\.slide\s*\{([^}]+)\}/i) ||
    html.match(/body\s*\{([^}]+)\}/i);

  let cssScope = slideRuleMatch ? slideRuleMatch[1] : '';

  // Fallback: inspect CSS blocks for any root container rule with width & height >= 100px
  if (!cssScope) {
    const blockRegex = /\{([^}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = blockRegex.exec(html)) !== null) {
      const wm = m[1].match(/width\s*:\s*(\d+)px/i);
      const hm = m[1].match(/height\s*:\s*(\d+)px/i);
      if (wm && hm && parseInt(wm[1], 10) >= 100 && parseInt(hm[1], 10) >= 100) {
        cssScope = m[1];
        break;
      }
    }
  }

  const scope = cssScope || html;
  const widthMatch = scope.match(/width\s*:\s*(\d+)px/i) || html.match(/width\s*:\s*(\d+)px/i);
  const heightMatch = scope.match(/height\s*:\s*(\d+)px/i) || html.match(/height\s*:\s*(\d+)px/i);

  const width = widthMatch && parseInt(widthMatch[1], 10) >= 100 ? parseInt(widthMatch[1], 10) : 360;
  const height = heightMatch && parseInt(heightMatch[1], 10) >= 100 ? parseInt(heightMatch[1], 10) : 450;
  return { width, height };
};

export const isValidPngDataUrl = (url: unknown): boolean => {
  return (
    typeof url === 'string' &&
    url.startsWith('data:image/png;base64,') &&
    url.length > 250
  );
};

export const renderSlideViaIframe = async (
  html: string,
  width: number,
  height: number
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = `${width}px`;
    iframe.style.height = `${height}px`;
    iframe.style.border = 'none';
    iframe.style.opacity = '1';
    iframe.style.pointerEvents = 'none';
    iframe.style.zIndex = '-9999';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return reject(new Error('Iframe context unavailable'));
    }

    doc.open();
    doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"/><style>* { box-sizing: border-box; } html, body { margin: 0; padding: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: transparent; }</style></head><body>${html}</body></html>`);
    doc.close();

    setTimeout(async () => {
      try {
        const { toPng } = await import('html-to-image');
        const target =
          (doc.body.querySelector('.carousel-slide') as HTMLElement) ||
          (doc.body.firstElementChild as HTMLElement) ||
          doc.body;

        const rect = target.getBoundingClientRect();
        const targetW = rect.width >= 100 ? Math.round(rect.width) : width;
        const targetH = rect.height >= 100 ? Math.round(rect.height) : height;

        const result = await toPng(doc.body, {
          width: targetW,
          height: targetH,
          pixelRatio: 2,
          skipFonts: true,
          cacheBust: false,
        });

        document.body.removeChild(iframe);
        if (isValidPngDataUrl(result)) {
          resolve(result);
        } else {
          reject(new Error('Iframe produced empty image'));
        }
      } catch (err) {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
        reject(err);
      }
    }, 180);
  });
};

// ==============================================================================
// LEGACY-COMPATIBLE STRUCTURED PROMPT PARSER (Offline Smart Fallback)
// Never dumps the raw prompt verbatim into a hardcoded slogan!
// ==============================================================================

export function cleanSubjectFromPrompt(prompt: string): string {
  const trimmed = prompt.trim();
  if (!trimmed) return 'Strategic Growth';
  const firstLine = trimmed.split(/[\n.!?;:]/)[0].trim();
  const words = firstLine
    .replace(/^(generate|create|write|make|build|produce)\s+(a|an|the)?\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);
  if (words.length === 0) return 'Strategic Growth';
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export function generateAiSlideCopy(
  prompt: string,
  _templateId: string,
  slideIndex: number,
  totalSlides: number,
  existingSlide?: InhouseTemplateSlide
): InhouseTemplateSlide {
  const slides = generateFullCarouselCopyFromAi(prompt, _templateId, totalSlides, existingSlide ? [existingSlide] : undefined);
  return slides[slideIndex] || slides[0];
}

export function generateFullCarouselCopyFromAi(
  prompt: string,
  _templateId: string,
  slideCount: number,
  existingSlides?: InhouseTemplateSlide[]
): InhouseTemplateSlide[] {
  const count = Math.max(1, Math.min(10, slideCount || 3));
  const pad = (n: number) => String(n).padStart(2, '0');
  const lines = prompt
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract topic segments (either newline-separated pillars or comma/semicolon clauses)
  const rawSegments =
    lines.length >= 2
      ? lines
      : prompt
          .split(/[.;]+/)
          .map((s) => s.trim())
          .filter(Boolean);

  const subject = cleanSubjectFromPrompt(prompt);

  return Array.from({ length: count }, (_, idx) => {
    const existing = existingSlides?.[idx];
    const seg = rawSegments[idx % Math.max(1, rawSegments.length)] || prompt;
    const colonIdx = seg.indexOf(':');
    const segTitle =
      colonIdx > 0 && colonIdx < 45
        ? seg.slice(0, colonIdx).trim()
        : seg.split(/\s+/).slice(0, 6).join(' ');
    const segDetail = colonIdx > 0 ? seg.slice(colonIdx + 1).trim() : seg;
    const items = segDetail
      .split(/[,•]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const formattedHeadline =
      segTitle.length > 0
        ? segTitle.charAt(0).toUpperCase() + segTitle.slice(1)
        : `${subject} — Part ${idx + 1}`;

    const formattedBody =
      items.length >= 2
        ? items
            .slice(0, 5)
            .map((it) => `• ${it.charAt(0).toUpperCase() + it.slice(1)}`)
            .join('\n')
        : segDetail.charAt(0).toUpperCase() + segDetail.slice(1);

    return {
      id: existing?.id || `slide-${Date.now()}-${idx}`,
      title: segTitle.split(/\s+/).slice(0, 3).join(' ') || `Slide ${idx + 1}`,
      tag: idx === 0 ? 'Overview' : idx === count - 1 ? 'Key Takeaway' : `Pillar ${pad(idx + 1)}`,
      stat: existing?.stat || '',
      headline: formattedHeadline,
      body: formattedBody,
      footerText: subject,
      footerBadge: `${pad(idx + 1)} / ${pad(count)}`,
      customHtml: existing?.customHtml,
    };
  });
}
