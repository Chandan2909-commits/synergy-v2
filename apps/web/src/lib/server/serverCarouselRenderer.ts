import React from 'react';
import { ImageResponse } from 'next/og';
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

export async function renderCarouselSlidesServerSide(
  slides: ServerSlideSpec[],
  brand: ServerBrandStyle
): Promise<string[]> {
  const out: string[] = [];
  const bgTop = '#0b1120';
  const bgBottom = brand.primaryColor && brand.primaryColor !== '#1e1e1e' ? brand.primaryColor : '#172554';
  const accent = brand.accentColor || '#38bdf8';

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const element = React.createElement(
      'div',
      {
        style: {
          width: '1080px',
          height: '1350px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '84px',
          background: `linear-gradient(135deg, ${bgTop} 0%, #111827 55%, ${bgBottom} 100%)`,
          color: '#ffffff',
          fontFamily: 'sans-serif',
        },
      },
      // Top Pill + Slide badge
      React.createElement(
        'div',
        {
          style: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: '100%',
          },
        },
        React.createElement(
          'div',
          {
            style: {
              display: 'flex',
              alignItems: 'center',
              padding: '14px 28px',
              borderRadius: '999px',
              background: 'rgba(56, 189, 248, 0.14)',
              border: `2px solid ${accent}`,
              color: accent,
              fontSize: '26px',
              fontWeight: 700,
              letterSpacing: '2px',
              textTransform: 'uppercase',
            },
          },
          slide.tag || brand.brandName
        ),
        React.createElement(
          'div',
          {
            style: {
              fontSize: '28px',
              color: '#94a3b8',
              fontWeight: 700,
            },
          },
          slide.footerRight || `0${i + 1} / 0${slides.length}`
        )
      ),
      // Main Center Block
      React.createElement(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'column',
            gap: '32px',
          },
        },
        slide.stat
          ? React.createElement(
              'div',
              {
                style: {
                  fontSize: '104px',
                  fontWeight: 900,
                  color: accent,
                  lineHeight: 1.0,
                },
              },
              slide.stat
            )
          : null,
        React.createElement(
          'div',
          {
            style: {
              fontSize: i === 0 ? '68px' : '56px',
              fontWeight: 800,
              lineHeight: 1.12,
              color: '#ffffff',
            },
          },
          slide.headline
        ),
        React.createElement(
          'div',
          {
            style: {
              fontSize: '34px',
              lineHeight: 1.48,
              color: '#cbd5e1',
              fontWeight: 400,
            },
          },
          slide.body
        )
      ),
      // Bottom Author Bar
      React.createElement(
        'div',
        {
          style: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: '36px',
            borderTop: '2px solid rgba(255,255,255,0.14)',
            width: '100%',
          },
        },
        React.createElement(
          'div',
          {
            style: {
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            },
          },
          React.createElement(
            'div',
            { style: { fontSize: '30px', fontWeight: 700, color: '#ffffff' } },
            brand.brandName
          ),
          React.createElement(
            'div',
            { style: { fontSize: '24px', color: '#94a3b8' } },
            brand.handle
          )
        ),
        React.createElement(
          'div',
          {
            style: {
              fontSize: '26px',
              fontWeight: 700,
              color: accent,
            },
          },
          slide.footerLeft || (i === slides.length - 1 ? 'Save & Follow →' : 'Swipe →')
        )
      )
    );

    const imgRes = new ImageResponse(element, {
      width: 1080,
      height: 1350,
    });
    const pngBuffer = Buffer.from(await imgRes.arrayBuffer());
    out.push(pngBufferToJpegDataUrl(pngBuffer));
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
  slides: ServerSlideSpec[];
}> {
  const prompt = `You are a B2B social media strategist writing a 4-slide Instagram carousel for "${params.brandName}" (${params.industry}).
Brand voice: ${params.brandVoice.join(', ') || 'Direct, insightful, executive'}.
${params.brandContextPrompt ? `\n${params.brandContextPrompt}\n` : ''}
Topic focus: ${params.topic}

IMPORTANT: Ground every slide and CTA in the Brand Identity & What We Do context above.
Return STRICT JSON only (no markdown fences) matching this exact shape:
{
  "title": "Short internal campaign title",
  "caption": "Engaging Instagram caption with hook, short spacing, CTA, and 5 hashtags",
  "slides": [
    { "tag": "HOOK", "stat": "", "headline": "Punchy hook headline (max 9 words)", "body": "1-2 short teaser sentences." },
    { "tag": "INSIGHT 01", "stat": "3x", "headline": "Pillar 1 headline", "body": "2-3 crisp sentences explaining why." },
    { "tag": "FRAMEWORK", "stat": "", "headline": "Actionable step headline", "body": "2-3 concrete takeaways." },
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
        return parsed;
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

  // Fallback high-craft structured carousel
  return {
    title: `${params.topic.slice(0, 48)}`,
    caption: `${params.topic}\n\nMost teams overcomplicate execution when consistency and clear systems win every time.\n\nSwipe through this 4-step breakdown from ${params.brandName} — and save this post for later.\n\n#Growth #Operations #Strategy #Marketing #${params.brandName.replace(/[^a-zA-Z0-9]/g, '') || 'Synergy'}`,
    slides: [
      {
        tag: 'THE SHIFT',
        headline: params.topic.slice(0, 58),
        body: `Why high-performing teams at ${params.brandName} focus on repeatable systems instead of guesswork.`,
      },
      {
        tag: 'REALITY CHECK',
        stat: '5x',
        headline: 'Consistency compounds faster than perfection',
        body: 'Publishing daily with tight brand positioning builds authority and trust far ahead of sporadic campaigns.',
      },
      {
        tag: 'PLAYBOOK',
        headline: 'Turn every customer question into a pillar asset',
        body: '1. Capture one real pain point. 2. Break it into 3 concrete steps. 3. End with one clear action.',
      },
      {
        tag: 'NEXT STEP',
        headline: `Build your growth engine with ${params.brandName}`,
        body: 'Save this carousel and share it with a teammate scaling content operations this week.',
      },
    ],
  };
}
