// ==============================================================================
// SYNERGY IN-HOUSE CAROUSEL TEMPLATES, VARIABLE ENGINE & RASTERIZATION
// ==============================================================================

import { NEW_INHOUSE_TEMPLATES } from './inhouseTemplatesCatalog';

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
    | 'Editorial & Story'
    | 'Minimal & Editorial'
    | 'Microblog & Bold'
    | 'Personal Brand & Story'
    | 'Frameworks & Growth'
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

export const INHOUSE_TEMPLATES: Record<string, InhouseTemplate> = NEW_INHOUSE_TEMPLATES;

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

  // 1. Evaluate {{#if key}}...{{else}}...{{/if}} and {{#if key}}...{{/if}} blocks
  output = output.replace(
    /\{\{#if\s+([a-zA-Z0-9_]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_, key: string, inner: string) => {
      const val = (vars[key] || '').trim();
      const elseMarker = '{{else}}';
      const elseIdx = inner.indexOf(elseMarker);
      if (elseIdx !== -1) {
        const trueBranch = inner.slice(0, elseIdx);
        const falseBranch = inner.slice(elseIdx + elseMarker.length);
        return val.length > 0 ? trueBranch : falseBranch;
      }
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

  // 3. Inject non-destructive anti-overlap & text-wrapping safety rules into <style>
  if (output.includes('</style>') && !output.includes('/* synergy-anti-overlap */')) {
    const safetyCss = `
/* synergy-anti-overlap */
* { box-sizing: border-box; }
h1, h2, h3, h4, p, span, div { overflow-wrap: break-word; word-wrap: break-word; }
.card, .slide-card, [class*="card"] { overflow: hidden; }
h1, h2, .headline, .body, .stat, .tag { max-width: 100%; position: relative; z-index: 2; }
`;
    output = output.replace('</style>', `${safetyCss}</style>`);
  }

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
      stat: existing?.stat || (idx === 0 ? 'Playbook' : pad(idx + 1)),
      headline: formattedHeadline,
      body: formattedBody,
      footerText: subject,
      footerBadge: `${pad(idx + 1)} / ${pad(count)}`,
      customHtml: existing?.customHtml,
    };
  });
}
