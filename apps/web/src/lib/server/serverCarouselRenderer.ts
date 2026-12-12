import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';
import { PNG } from 'pngjs';
import * as jpeg from 'jpeg-js';

export interface ServerSlideSpec {
  tag: string;
  stat?: string;
  headline: string;
  body: string;
  footerLeft?: string;
  footerRight?: string;
}

export interface ServerBrandStyle {
  brandName: string;
  handle: string;
  primaryColor: string;
  accentColor: string;
  secondaryColor: string;
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    // Strip surrogate-pair emojis cleanly in ES5 target
    .replace(/[\uD800-\uDFFF]/g, '');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function resolveFontFiles(): string[] {
  const candidates = [
    path.resolve(process.cwd(), 'src', 'lib', 'server', 'noto-sans.ttf'),
    path.resolve(process.cwd(), 'apps', 'web', 'src', 'lib', 'server', 'noto-sans.ttf'),
    path.resolve(
      process.cwd(),
      'node_modules',
      'next',
      'dist',
      'compiled',
      '@vercel',
      'og',
      'noto-sans-v27-latin-regular.ttf'
    ),
    path.resolve(
      process.cwd(),
      '..',
      '..',
      'node_modules',
      'next',
      'dist',
      'compiled',
      '@vercel',
      'og',
      'noto-sans-v27-latin-regular.ttf'
    ),
  ];

  for (const fp of candidates) {
    try {
      if (fs.existsSync(fp)) {
        return [fp];
      }
    } catch {}
  }
  return [];
}

function pngBufferToJpegDataUrl(pngBuffer: Buffer): string {
  const decoded = PNG.sync.read(pngBuffer);
  const encoded = jpeg.encode(
    {
      data: decoded.data,
      width: decoded.width,
      height: decoded.height,
    },
    92
  );
  return `data:image/jpeg;base64,${Buffer.from(encoded.data).toString('base64')}`;
}

function buildSlideSvg(
  slide: ServerSlideSpec,
  index: number,
  total: number,
  brand: ServerBrandStyle
): string {
  const bgTop = '#0b1120';
  const bgBottom =
    brand.primaryColor && brand.primaryColor !== '#1e1e1e'
      ? brand.primaryColor
      : '#172554';
  const accent = brand.accentColor || '#38bdf8';

  const tag = escapeXml((slide.tag || brand.brandName).toUpperCase().slice(0, 28));
  const slideCounter = escapeXml(slide.footerRight || `0${index + 1} / 0${total}`);
  const stat = escapeXml((slide.stat || '').slice(0, 12));
  const headlineLines = wrapLines(slide.headline, index === 0 ? 18 : 22, 4).map(escapeXml);
  const bodyLines = wrapLines(slide.body, 40, 6).map(escapeXml);
  const brandName = escapeXml(brand.brandName.slice(0, 32));
  const handle = escapeXml(brand.handle.slice(0, 36));
  const cta = escapeXml(
    (slide.footerLeft || (index === total - 1 ? 'Save & Follow' : 'Swipe ->')).slice(0, 28)
  );

  let yCursor = stat ? 410 : 340;
  const statSvg = stat
    ? `<text x="84" y="${yCursor}" fill="${accent}" font-size="108" font-weight="800" font-family="Noto Sans">${stat}</text>`
    : '';
  if (stat) yCursor += 110;

  const headlineFontSize = index === 0 ? 68 : 56;
  const headlineLineHeight = index === 0 ? 82 : 70;
  const headlineSvg = headlineLines
    .map((line, i) => {
      const y = yCursor + i * headlineLineHeight;
      return `<text x="84" y="${y}" fill="#ffffff" font-size="${headlineFontSize}" font-weight="800" font-family="Noto Sans">${line}</text>`;
    })
    .join('\n');

  yCursor += headlineLines.length * headlineLineHeight + 36;

  const bodySvg = bodyLines
    .map((line, i) => {
      const y = yCursor + i * 48;
      return `<text x="84" y="${y}" fill="#cbd5e1" font-size="33" font-weight="400" font-family="Noto Sans">${line}</text>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bgTop}" />
      <stop offset="55%" stop-color="#111827" />
      <stop offset="100%" stop-color="${bgBottom}" />
    </linearGradient>
  </defs>
  <rect width="1080" height="1350" fill="url(#bgGrad)" />
  <circle cx="960" cy="140" r="240" fill="${accent}" fill-opacity="0.08" />
  <circle cx="120" cy="1220" r="220" fill="${accent}" fill-opacity="0.06" />

  <!-- Header Tag Pill & Counter -->
  <rect x="84" y="84" width="${Math.max(180, tag.length * 19 + 56)}" height="54" rx="27" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="2" />
  <text x="112" y="120" fill="${accent}" font-size="24" font-weight="700" letter-spacing="2" font-family="Noto Sans">${tag}</text>
  <text x="996" y="120" text-anchor="end" fill="#94a3b8" font-size="28" font-weight="700" font-family="Noto Sans">${slideCounter}</text>

  <!-- Main Content -->
  ${statSvg}
  ${headlineSvg}
  ${bodySvg}

  <!-- Footer Author Bar -->
  <line x1="84" y1="1150" x2="996" y2="1150" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2" />
  <text x="84" y="1212" fill="#ffffff" font-size="30" font-weight="700" font-family="Noto Sans">${brandName}</text>
  <text x="84" y="1254" fill="#94a3b8" font-size="24" font-weight="400" font-family="Noto Sans">${handle}</text>
  <text x="996" y="1232" text-anchor="end" fill="${accent}" font-size="26" font-weight="700" font-family="Noto Sans">${cta}</text>
</svg>`;
}

export async function renderCarouselSlidesServerSide(
  slides: ServerSlideSpec[],
  brand: ServerBrandStyle
): Promise<string[]> {
  const fontFiles = resolveFontFiles();
  const out: string[] = [];

  for (let i = 0; i < slides.length; i++) {
    const svg = buildSlideSvg(slides[i], i, slides.length, brand);
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: 1080 },
      font: {
        fontFiles,
        loadSystemFonts: fontFiles.length === 0,
        defaultFontFamily: 'Noto Sans',
      },
    });
    const pngData = resvg.render();
    const pngBuffer = pngData.asPng();
    out.push(pngBufferToJpegDataUrl(Buffer.from(pngBuffer)));
  }

  return out;
}

export async function generateAutopilotCarouselCopy(params: {
  topic: string;
  brandName: string;
  industry: string;
  brandVoice: string[];
  brandContextPrompt?: string;
  geminiApiKey?: string;
  openaiApiKey?: string;
}): Promise<{
  title: string;
  caption: string;
  textPost: string;
  slides: ServerSlideSpec[];
}> {
  const prompt = `You are a B2B social media strategist writing both a 4-slide Instagram/Threads Carousel AND a punchy standalone short text post (for X / Threads text-only slots) for "${params.brandName}" (${params.industry}).
Brand voice: ${params.brandVoice.join(', ') || 'Direct, insightful, executive'}.
${params.brandContextPrompt ? `\n${params.brandContextPrompt}\n` : ''}
Topic focus: ${params.topic}

IMPORTANT: Ground every slide, caption, and textPost in the Brand Identity & What We Do context above.
Return STRICT JSON only (no markdown fences) matching this exact shape:
{
  "title": "Short internal campaign title",
  "caption": "Engaging carousel caption with hook, short spacing, CTA, and 5 hashtags",
  "textPost": "Standalone punchy post for X/Threads under 260 characters (no image needed)",
  "slides": [
    { "tag": "HOOK", "stat": "", "headline": "Punchy hook headline (max 8 words)", "body": "1-2 short teaser sentences." },
    { "tag": "INSIGHT 01", "stat": "3x", "headline": "Pillar 1 headline", "body": "2 crisp sentences explaining why." },
    { "tag": "FRAMEWORK", "stat": "", "headline": "Actionable step headline", "body": "2 concrete takeaways." },
    { "tag": "TAKEAWAY", "stat": "", "headline": "Summary CTA headline", "body": "Clear call to save, share, or follow." }
  ]
}`;

  const tryParseJson = (text: string) => {
    const cleaned = text.replace(/```json|```/gi, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end === -1) return null;
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      if (Array.isArray(parsed.slides) && parsed.slides.length >= 2) {
        return {
          title: String(parsed.title || params.topic.slice(0, 48)),
          caption: String(parsed.caption || ''),
          textPost: String(parsed.textPost || parsed.caption || params.topic).slice(0, 275),
          slides: parsed.slides,
        };
      }
    } catch {}
    return null;
  };

  if (params.geminiApiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(params.geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = tryParseJson(text);
        if (parsed) return parsed;
      }
    } catch {}
  }

  if (params.openaiApiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content || '';
        const parsed = tryParseJson(text);
        if (parsed) return parsed;
      }
    } catch {}
  }

  const cleanTag = params.brandName.replace(/[^a-zA-Z0-9]/g, '') || 'Synergy';
  return {
    title: `${params.topic.slice(0, 48)}`,
    caption: `${params.topic}\n\nMost teams overcomplicate execution when consistency and clear systems win every time.\n\nSwipe through this 4-step breakdown from ${params.brandName} and save this post for later.\n\n#Growth #Operations #Strategy #Marketing #${cleanTag}`,
    textPost: `${params.topic}: Consistency and repeatable systems outperform sporadic bursts every time. Built at ${params.brandName} — focus on clear execution loops. #${cleanTag}`,
    slides: [
      {
        tag: 'THE SHIFT',
        headline: params.topic.slice(0, 52),
        body: `Why high-performing teams at ${params.brandName} focus on repeatable systems instead of guesswork.`,
      },
      {
        tag: 'REALITY CHECK',
        stat: '5x',
        headline: 'Consistency compounds faster than perfection',
        body: 'Publishing daily with tight brand positioning builds authority and trust ahead of sporadic campaigns.',
      },
      {
        tag: 'PLAYBOOK',
        headline: 'Turn every customer question into a pillar',
        body: '1. Capture one real pain point. 2. Break it into concrete steps. 3. End with one clear action.',
      },
      {
        tag: 'NEXT STEP',
        headline: `Build your growth engine with ${params.brandName}`,
        body: 'Save this carousel and share it with a teammate scaling content operations this week.',
      },
    ],
  };
}
