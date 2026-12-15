import { NextResponse } from 'next/server';
import {
  getBrandDetailsForAI,
  resolveMentionedProductsBlock,
  summarizeBrandDetailsForPrompt,
} from '@/lib/server/brandContext';
import { getGlobalAiKeysForOrg, resolveBusinessRecord } from '@/lib/server/workspaceDb';
import {
  applyCanvasDimensionsToCss,
  generateCssStyleVariations,
  StyleVariation,
} from '@/lib/carouselTemplates';

export const dynamic = 'force-dynamic';

type RewriteAction = 'text_only' | 'restyle_only' | 'both';
type TonePreset = 'business' | 'harsh_truth' | 'motivational' | 'analytical';
type LengthPreset = 'shorter' | 'standard' | 'longer';

interface AiConfigPayload {
  provider?: string;
  model?: string;
  apiKey?: string;
  systemInstructions?: string;
  globalKeys?: Record<string, string>;
}

interface SlideOutput {
  title: string;
  tag: string;
  stat: string;
  headline: string;
  body: string;
  footerText: string;
  footerBadge: string;
}

// ----------------------------------------------------------------------------
// MULTI-PROVIDER LLM CALLER (Gemini, OpenAI, Anthropic, Groq, OpenRouter)
// ----------------------------------------------------------------------------
async function callConfiguredLLM(
  systemPrompt: string,
  userPrompt: string,
  aiConfig?: AiConfigPayload,
  options?: { jsonMode?: boolean; maxTokens?: number; imageDataUrl?: string }
): Promise<{ text: string; providerLabel: string; errors?: string[] } | { text: null; providerLabel: null; errors: string[] }> {
  const jsonMode = options?.jsonMode ?? true;
  const maxTokens = options?.maxTokens ?? 3000;
  const imageDataUrl = options?.imageDataUrl;
  const imageMatch = imageDataUrl?.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  const parsedImage = imageMatch ? { mimeType: imageMatch[1], base64Data: imageMatch[2] } : null;
  const globalKeys = aiConfig?.globalKeys || {};
  const errors: string[] = [];

  const candidates: Array<{
    provider: string;
    apiKey: string;
    model: string;
  }> = [];

  const pushCandidate = (provider: string, key?: string, model?: string) => {
    const cleanKey = (key || '').trim();
    if (!cleanKey) return;
    const resolvedModel = model || '';
    if (
      candidates.some(
        (c) => c.provider === provider && c.apiKey === cleanKey && c.model === resolvedModel
      )
    ) {
      return;
    }
    candidates.push({
      provider,
      apiKey: cleanKey,
      model: resolvedModel,
    });
  };

  // 1. Prefer explicitly configured provider/model (auto-upgrading deprecated model IDs)
  if (aiConfig?.provider) {
    const p = aiConfig.provider.toLowerCase();
    const keyFromConfig =
      aiConfig.apiKey ||
      globalKeys[p] ||
      (p === 'gemini'
        ? process.env.GEMINI_API_KEY
        : p === 'openai'
        ? process.env.OPENAI_API_KEY
        : p === 'anthropic'
        ? process.env.ANTHROPIC_API_KEY
        : p === 'groq'
        ? process.env.GROQ_API_KEY
        : p === 'openrouter'
        ? process.env.OPENROUTER_API_KEY
        : '');
    if (p === 'gemini') {
      const m = aiConfig.model || '';
      if (/^gemini-(1\.5|2\.0|2\.5)-flash/i.test(m)) {
        pushCandidate('gemini', keyFromConfig, 'gemini-3.5-flash-lite');
        pushCandidate('gemini', keyFromConfig, 'gemini-flash-latest');
      } else {
        pushCandidate('gemini', keyFromConfig, m || 'gemini-3.5-flash');
        pushCandidate('gemini', keyFromConfig, 'gemini-3.5-flash-lite');
      }
    } else if (p === 'groq') {
      const m = aiConfig.model || '';
      if (/^llama-3\.(1|3)-/i.test(m)) {
        pushCandidate('groq', keyFromConfig, 'openai/gpt-oss-120b');
        pushCandidate('groq', keyFromConfig, 'openai/gpt-oss-20b');
      } else {
        pushCandidate('groq', keyFromConfig, m || 'openai/gpt-oss-120b');
        pushCandidate('groq', keyFromConfig, 'openai/gpt-oss-20b');
      }
    } else {
      pushCandidate(p, keyFromConfig, aiConfig.model);
    }
  }

  // 2. Fallback to all other configured active keys/models
  const geminiKey = globalKeys.gemini || process.env.GEMINI_API_KEY;
  pushCandidate('gemini', geminiKey, 'gemini-3.5-flash-lite');
  pushCandidate('gemini', geminiKey, 'gemini-flash-latest');
  pushCandidate('groq', globalKeys.groq || process.env.GROQ_API_KEY, 'openai/gpt-oss-120b');
  pushCandidate('groq', globalKeys.groq || process.env.GROQ_API_KEY, 'openai/gpt-oss-20b');
  pushCandidate('openai', globalKeys.openai || process.env.OPENAI_API_KEY, 'gpt-4o-mini');
  pushCandidate('anthropic', globalKeys.anthropic || process.env.ANTHROPIC_API_KEY, 'claude-3-5-sonnet-20241022');
  pushCandidate('openrouter', globalKeys.openrouter || process.env.OPENROUTER_API_KEY, 'openai/gpt-4o-mini');

  for (const cand of candidates) {
    try {
      if (cand.provider === 'gemini') {
        const model = cand.model || 'gemini-3.5-flash-lite';
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${cand.apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [
                {
                  role: 'user',
                  parts: parsedImage
                    ? [
                        { text: userPrompt },
                        {
                          inlineData: {
                            mimeType: parsedImage.mimeType,
                            data: parsedImage.base64Data,
                          },
                        },
                      ]
                    : [{ text: userPrompt }],
                },
              ],
              generationConfig: {
                temperature: 0.75,
                maxOutputTokens: maxTokens,
                ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
              },
            }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) return { text, providerLabel: `Gemini (${model})` };
        } else {
          const errBody = await res.text().catch(() => '');
          errors.push(`Gemini(${model}): HTTP ${res.status} ${errBody.slice(0, 140)}`);
        }
      }

      if (cand.provider === 'openai' || cand.provider === 'groq' || cand.provider === 'openrouter') {
        const endpoint =
          cand.provider === 'groq'
            ? 'https://api.groq.com/openai/v1/chat/completions'
            : cand.provider === 'openrouter'
            ? 'https://openrouter.ai/api/v1/chat/completions'
            : 'https://api.openai.com/v1/chat/completions';
        const model =
          cand.model ||
          (cand.provider === 'groq'
            ? 'openai/gpt-oss-120b'
            : cand.provider === 'openrouter'
            ? 'openai/gpt-4o-mini'
            : 'gpt-4o-mini');

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cand.apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              {
                role: 'user',
                content: parsedImage
                  ? [
                      { type: 'text', text: userPrompt },
                      { type: 'image_url', image_url: { url: imageDataUrl } },
                    ]
                  : userPrompt,
              },
            ],
            temperature: 0.75,
            max_tokens: maxTokens,
            response_format:
              jsonMode && cand.provider === 'openai' ? { type: 'json_object' } : undefined,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const text = data.choices?.[0]?.message?.content;
          if (text) return { text, providerLabel: `${cand.provider.toUpperCase()} (${model})` };
        } else {
          const errBody = await res.text().catch(() => '');
          errors.push(`${cand.provider}(${model}): HTTP ${res.status} ${errBody.slice(0, 140)}`);
        }
      }

      if (cand.provider === 'anthropic') {
        const model = cand.model || 'claude-3-5-sonnet-20241022';
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': cand.apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            system: systemPrompt,
            messages: [
              {
                role: 'user',
                content: parsedImage
                  ? [
                      {
                        type: 'image',
                        source: {
                          type: 'base64',
                          media_type: parsedImage.mimeType,
                          data: parsedImage.base64Data,
                        },
                      },
                      { type: 'text', text: userPrompt },
                    ]
                  : userPrompt,
              },
            ],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const text = data.content?.[0]?.text;
          if (text) return { text, providerLabel: `Claude (${model})` };
        } else {
          const errBody = await res.text().catch(() => '');
          errors.push(`Anthropic(${model}): HTTP ${res.status} ${errBody.slice(0, 140)}`);
        }
      }
    } catch (err: any) {
      errors.push(`${cand.provider}: ${err?.message || 'network error'}`);
      console.warn(`[Carousel AI] Provider ${cand.provider} failed, trying next:`, err);
    }
  }

  return { text: null, providerLabel: null, errors };
}

function extractJsonObject(raw: string): any {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse JSON from AI response');
  }
}

// ----------------------------------------------------------------------------
// SMART CONTENT-OBJECTIVE PARSER (When No External LLM Key Is Configured)
// Properly extracts topics/pillars from the user's objective without dumping
// the raw prompt into a hardcoded slogan.
// ----------------------------------------------------------------------------
function buildSmartFallbackSlides(
  prompt: string,
  slideCount: number,
  tone: TonePreset = 'business',
  length: LengthPreset = 'standard',
  brandName: string = 'CrossTech'
): SlideOutput[] {
  const count = Math.max(1, Math.min(10, slideCount || 3));
  const pad = (n: number) => String(n).padStart(2, '0');

  const lines = prompt
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Break prompt into semantic sections (lines, or sentences/semicolons)
  const segments =
    lines.length >= 2
      ? lines
      : prompt
          .split(/[.;]+/)
          .map((s) => s.trim())
          .filter(Boolean);

  const toneTagPrefix: Record<TonePreset, string> = {
    business: 'Playbook',
    harsh_truth: 'Harsh Truth',
    motivational: 'Mindset Shift',
    analytical: 'Key Metric',
  };

  const applyToneToHeadline = (topic: string, idx: number): string => {
    const clean = topic.charAt(0).toUpperCase() + topic.slice(1);
    if (tone === 'harsh_truth') {
      const prefixes = [
        `Nobody Tells You This About ${clean}`,
        `Why Most People Fail at ${clean}`,
        `The Brutal Truth About ${clean}`,
      ];
      return prefixes[idx % prefixes.length];
    }
    if (tone === 'motivational') {
      const prefixes = [
        `Master ${clean} Before Everyone Else`,
        `Your Edge Starts With ${clean}`,
        `Compound Your Life Through ${clean}`,
      ];
      return prefixes[idx % prefixes.length];
    }
    if (tone === 'analytical') {
      return `${clean}: The Core Drivers`;
    }
    return idx === 0
      ? `Mastering ${clean}`
      : idx === count - 1
      ? `Executing ${clean} Daily`
      : `Core Pillars of ${clean}`;
  };

  return Array.from({ length: count }, (_, idx) => {
    const rawSeg = segments[idx % Math.max(1, segments.length)] || prompt;
    const colonIdx = rawSeg.indexOf(':');
    const topicTitle =
      colonIdx > 0 && colonIdx < 48
        ? rawSeg.slice(0, colonIdx).trim()
        : rawSeg.split(/\s+/).slice(0, 4).join(' ');
    const detailPart = colonIdx > 0 ? rawSeg.slice(colonIdx + 1).trim() : rawSeg;
    const rawItems = detailPart
      .split(/[,•|]+/)
      .map((item) => item.trim())
      .filter(Boolean);

    let body = '';
    if (length === 'shorter') {
      const topTwo = rawItems.slice(0, 2).map((i) => i.charAt(0).toUpperCase() + i.slice(1));
      body =
        topTwo.length > 0
          ? `Focus on ${topTwo.join(' & ')}. Execution beats theory.`
          : detailPart.slice(0, 90);
    } else if (length === 'longer') {
      const bullets = (rawItems.length >= 2 ? rawItems : [detailPart])
        .slice(0, 6)
        .map((i, bIdx) => `${bIdx + 1}. ${i.charAt(0).toUpperCase() + i.slice(1)} — build repeatable daily standards.`);
      body = bullets.join('\n');
    } else {
      body =
        rawItems.length >= 2
          ? rawItems
              .slice(0, 4)
              .map((i) => `• ${i.charAt(0).toUpperCase() + i.slice(1)}`)
              .join('\n')
          : detailPart.charAt(0).toUpperCase() + detailPart.slice(1);
    }

    const headline = applyToneToHeadline(topicTitle, idx);
    const shortTopic = topicTitle
      .split(/\s+/)
      .slice(0, 3)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    return {
      title: shortTopic || `Slide ${idx + 1}`,
      tag: `${toneTagPrefix[tone]} • ${pad(idx + 1)}`,
      stat: tone === 'analytical' ? `${idx + 1}x` : idx === 0 ? 'Playbook' : `Step ${pad(idx + 1)}`,
      headline,
      body,
      footerText: brandName || shortTopic,
      footerBadge: `${pad(idx + 1)} / ${pad(count)}`,
    };
  });
}

function buildSmartFallbackRewriteSlide(
  prompt: string,
  slideIndex: number,
  totalSlides: number,
  currentSlide: any,
  tone: TonePreset,
  length: LengthPreset,
  instruction: string,
  brandName: string
): SlideOutput {
  const pad = (n: number) => String(n).padStart(2, '0');
  const seed = `${currentSlide?.headline || ''} ${currentSlide?.body || ''} ${instruction || ''} ${prompt || ''}`.trim();
  const lines = prompt
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const seg = lines[slideIndex % Math.max(1, lines.length)] || currentSlide?.headline || prompt || seed;
  const colonIdx = seg.indexOf(':');
  const topic =
    colonIdx > 0 && colonIdx < 48
      ? seg.slice(0, colonIdx).trim()
      : (currentSlide?.title || seg.split(/\s+/).slice(0, 4).join(' ')).trim();
  const details = colonIdx > 0 ? seg.slice(colonIdx + 1).trim() : currentSlide?.body || seg;
  const items = details
    .replace(/[•\d.]+/g, ',')
    .split(/[,\n]+/)
    .map((s: string) => s.trim())
    .filter(Boolean);

  let headline = currentSlide?.headline || topic;
  if (tone === 'harsh_truth') {
    headline = `The Uncomfortable Truth About ${topic}`;
  } else if (tone === 'motivational') {
    headline = `Build Unstoppable Momentum in ${topic}`;
  } else if (tone === 'analytical') {
    headline = `${topic}: Leverage & Measurable Drivers`;
  } else {
    headline = `Strategic Framework for ${topic}`;
  }

  if (instruction.trim()) {
    const focus = instruction.trim().split(/\s+/).slice(0, 6).join(' ');
    headline = `${topic}: ${focus.charAt(0).toUpperCase() + focus.slice(1)}`;
  }

  let body = currentSlide?.body || details;
  if (length === 'shorter') {
    const concise = items.slice(0, 2).join(' and ');
    body = concise ? `Prioritize ${concise}. Cut everything else.` : details.slice(0, 95);
  } else if (length === 'longer') {
    const expanded = (items.length >= 2 ? items : [details])
      .slice(0, 5)
      .map((it: string, i: number) => `${i + 1}. ${it.charAt(0).toUpperCase() + it.slice(1)} — execute consistently before scaling.`);
    body = expanded.join('\n');
  } else {
    body =
      items.length >= 2
        ? items
            .slice(0, 4)
            .map((it: string) => `• ${it.charAt(0).toUpperCase() + it.slice(1)}`)
            .join('\n')
        : details;
  }

  const tagMap: Record<TonePreset, string> = {
    business: 'Executive Playbook',
    harsh_truth: 'Harsh Truth',
    motivational: 'High Conviction',
    analytical: 'Data & Leverage',
  };

  return {
    title: currentSlide?.title || topic.split(/\s+/).slice(0, 3).join(' '),
    tag: tagMap[tone],
    stat: currentSlide?.stat || (tone === 'analytical' ? '3x' : ''),
    headline,
    body,
    footerText: currentSlide?.footerText || brandName || 'Synergy',
    footerBadge: currentSlide?.footerBadge || `${pad(slideIndex + 1)} / ${pad(totalSlides)}`,
  };
}

// ----------------------------------------------------------------------------
// API HANDLER
// ----------------------------------------------------------------------------
export async function POST(req: Request) {
  try {
    const payload = await req.json();
    const {
      mode = 'generate_carousel',
      businessId,
      prompt = '',
      slideCount = 3,
      platforms = ['instagram', 'linkedin'],
      brandKit = {},
      tone = 'business',
      length = 'standard',
      slideIndex = 0,
      totalSlides = 3,
      currentSlide = {},
      rewriteAction = 'text_only',
      instruction = '',
      inspirationImage,
      lockDesign = false,
      currentHtml = '',
      canvasWidth = 360,
      canvasHeight = 450,
      aiConfig = {},
    } = payload;

    // Always read saved Brand Identity, What We Do & DB AI keys from Supabase
    const resolvedBiz = await resolveBusinessRecord(businessId);
    const [brandDetails, dbGlobalKeys] = await Promise.all([
      getBrandDetailsForAI(resolvedBiz.id, brandKit),
      getGlobalAiKeysForOrg(resolvedBiz.organizationId),
    ]);
    const mergedAiConfig: AiConfigPayload = {
      ...aiConfig,
      globalKeys: {
        ...dbGlobalKeys,
        ...(aiConfig?.globalKeys || {}),
      },
    };

    const brandName = brandDetails.brandName;
    const brandVoice = brandDetails.brandVoice.join(', ');
    const restrictions = brandDetails.contentRestrictions.join('; ');
    const personaNote = mergedAiConfig?.systemInstructions
      ? `\nWriting Agent Voice Instructions: ${mergedAiConfig.systemInstructions}`
      : '';

    const brandBrief = await summarizeBrandDetailsForPrompt(brandDetails, async (sys, usr) => {
      const res = await callConfiguredLLM(sys, usr, mergedAiConfig, {
        jsonMode: false,
        maxTokens: 280,
      });
      return res?.text || null;
    });
    const brandSummaryStats = {
      rawChars: brandBrief.rawChars,
      summaryChars: brandBrief.summaryChars,
      estimatedTokensSaved: brandBrief.estimatedTokensSaved,
      method: brandBrief.method,
    };
    const mentionedProductsBlock = resolveMentionedProductsBlock(
      String(prompt || instruction || ''),
      brandDetails.products
    );
    const effectiveBrandBlock = mentionedProductsBlock
      ? `${brandBrief.compactBlock}\n\n${mentionedProductsBlock}`
      : brandBrief.compactBlock;

    // ------------------------------------------------------------------------
    // MODE 1: GENERATE FULL CAROUSEL (Variable Values Only — Never Touches HTML)
    // ------------------------------------------------------------------------
    if (mode === 'generate_carousel') {
      const systemPrompt = `You are an elite B2B & creator carousel strategist and copywriter.
Your task is to convert the user's Content Objective into a structured multi-slide carousel tailored strictly to this brand.

${effectiveBrandBlock}

CRITICAL RULES:
1. Read and obey the BRAND CONTEXT above before writing anything — align examples, value propositions, offerings, audience tone, and vocabulary with what the company actually does.
2. Read and deeply synthesize the user's Content Objective. Do NOT paste the raw prompt verbatim into a headline.
3. Break multi-topic prompts logically across slides (e.g., if the prompt lists 3 themes, dedicate slides to each theme cleanly).
4. Keep headlines punchy (4 to 9 words max) so they never overflow a card.
5. Keep body copy scannable (concise bullet points separated by \\n or 1-2 tight sentences).
6. ALWAYS fill "stat" with a crisp 1-3 word callout, highlighted kicker, or metric (e.g., "01", "5x", "+312%", "Core Rule", or "Key Shift") because every template displays {{stat}} in a prominent visual badge or highlight block.
7. Keep footerText concise (2 to 4 words, e.g. brand or topic name).
8. Brand Kit Summary: Name="${brandName}", Voice="${brandVoice}"${restrictions ? `, Avoid="${restrictions}"` : ''}.${personaNote}
9. Target Platforms: ${Array.isArray(platforms) ? platforms.join(', ') : 'instagram'}.
10. Tone: ${tone}. Length: ${length}.
11. Return ONLY valid JSON with exact structure:
{
  "slides": [
    {
      "title": "2-3 word tab title",
      "tag": "2-3 word uppercase pill tag",
      "stat": "1-3 word highlight kicker, step number, or metric (e.g. 01, +312%, Core Shift)",
      "headline": "Punchy 4-9 word headline",
      "body": "Concise slide body copy",
      "footerText": "Short footer text",
      "footerBadge": "01 / 03"
    }
  ]
}`;

      const userPrompt = `Content Objective:\n"""\n${prompt}\n"""\n\nGenerate exactly ${slideCount} slides.`;

      const llmRes = await callConfiguredLLM(systemPrompt, userPrompt, mergedAiConfig, {
        imageDataUrl: inspirationImage,
      });
      if (llmRes.text) {
        try {
          const parsed = extractJsonObject(llmRes.text);
          if (Array.isArray(parsed?.slides) && parsed.slides.length > 0) {
            const pad = (n: number) => String(n).padStart(2, '0');
            const normalized: SlideOutput[] = parsed.slides
              .slice(0, slideCount)
              .map((s: any, idx: number) => ({
                title: String(s.title || `Slide ${idx + 1}`),
                tag: String(s.tag || `Slide ${pad(idx + 1)}`),
                stat: String(s.stat || (idx === 0 ? 'Guide' : pad(idx + 1))),
                headline: String(s.headline || ''),
                body: String(s.body || ''),
                footerText: String(s.footerText || brandName),
                footerBadge: String(s.footerBadge || `${pad(idx + 1)} / ${pad(slideCount)}`),
              }));

            return NextResponse.json({
              success: true,
              slides: normalized,
              source: 'llm',
              provider: llmRes.providerLabel,
              brandSummaryStats,
            });
          }
        } catch (parseErr) {
          console.warn('[Carousel AI] JSON parse failed, falling back:', parseErr);
        }
      }

      // Smart offline structured fallback
      const fallbackSlides = buildSmartFallbackSlides(
        prompt,
        slideCount,
        tone as TonePreset,
        length as LengthPreset,
        brandName
      );

      return NextResponse.json({
        success: true,
        slides: fallbackSlides,
        source: 'smart-fallback',
        provider: 'Synergy Structured Engine (Add an AI key in Settings for full LLM generation)',
        brandSummaryStats,
      });
    }

    // ------------------------------------------------------------------------
    // MODE 2: REWRITE / RESTYLE SINGLE SLIDE WITH AI
    // ------------------------------------------------------------------------
    if (mode === 'rewrite_slide') {
      const effectiveAction: RewriteAction = lockDesign
        ? 'text_only'
        : (rewriteAction as RewriteAction);

      let updatedSlide: SlideOutput | null = null;
      let variations: StyleVariation[] = [];
      let providerUsed = 'Synergy Structured Engine';
      let source: 'llm' | 'smart-fallback' = 'smart-fallback';

      // A. Rewrite text fields if requested
      if (effectiveAction === 'text_only' || effectiveAction === 'both') {
        const textSystemPrompt = `You rewrite a single social carousel slide into structured JSON fields.

${effectiveBrandBlock}

CRITICAL RULES:
1. Read the BRAND CONTEXT above first and align every claim, offer, and example with this business.
2. Respect Tone="${tone}" (harsh_truth = blunt, contrarian, zero-fluff; motivational = inspiring, energetic; business = executive, sharp; analytical = data/systems-focused).
2. Respect Length="${length}" (shorter = ultra-punchy <= 15 words body; standard = 20-35 words; longer = 40-60 words with clear bullets).
3. Never echo the raw objective verbatim. Craft a clean 4-9 word headline.
4. Return ONLY valid JSON:
{
  "slide": {
    "title": "short tab title",
    "tag": "2-3 word pill tag",
    "stat": "optional short stat or empty string",
    "headline": "Punchy headline",
    "body": "Rewritten body copy",
    "footerText": "2-4 word footer",
    "footerBadge": "01 / 03"
  }
}`;

        const textUserPrompt = `User Request / Prompt:\n"""\n${prompt}\n"""\n\nTarget Slide ${slideIndex + 1} of ${totalSlides}.\nCurrent Slide Fields:\n- Tag: ${currentSlide.tag || ''}\n- Stat: ${currentSlide.stat || ''}\n- Headline: ${currentSlide.headline || ''}\n- Body: ${currentSlide.body || ''}\n- Footer Left: ${currentSlide.footerText || ''}\n- Footer Right: ${currentSlide.footerBadge || ''}\n${instruction && instruction !== prompt ? `Additional Instruction: "${instruction}"` : ''}\nTone: ${tone}, Length: ${length}. Refer strictly to the Brand Identity above and execute the user's request cleanly.`;

        const llmTextRes = await callConfiguredLLM(textSystemPrompt, textUserPrompt, mergedAiConfig, {
          imageDataUrl: inspirationImage,
        });
        if (llmTextRes.text) {
          try {
            const parsed = extractJsonObject(llmTextRes.text);
            const s = parsed?.slide || parsed;
            if (s?.headline) {
              updatedSlide = {
                title: String(s.title || currentSlide.title || `Slide ${slideIndex + 1}`),
                tag: String(s.tag || currentSlide.tag || ''),
                stat: s.stat !== undefined ? String(s.stat) : String(currentSlide.stat || ''),
                headline: String(s.headline),
                body: String(s.body || currentSlide.body || ''),
                footerText: String(s.footerText || currentSlide.footerText || brandName),
                footerBadge: String(s.footerBadge || currentSlide.footerBadge || ''),
              };
              providerUsed = llmTextRes.providerLabel;
              source = 'llm';
            }
          } catch {}
        }

        if (!updatedSlide) {
          updatedSlide = buildSmartFallbackRewriteSlide(
            prompt,
            slideIndex,
            totalSlides,
            currentSlide,
            tone as TonePreset,
            length as LengthPreset,
            instruction,
            brandName
          );
        }
      }

      // B. Restyle CSS ONLY (when Design Lock is OFF and restyle requested)
      if (!lockDesign && (effectiveAction === 'restyle_only' || effectiveAction === 'both')) {
        const styleMatch = String(currentHtml).match(/<style[^>]*>([\s\S]*?)<\/style>/i);
        const currentCss = styleMatch ? styleMatch[1].trim() : '';

        const cssSystemPrompt = `You are a visual CSS art director.
Create 3 distinct CSS restyle variations for a social carousel slide.
STRICT RULES:
1. Change ONLY CSS (colors, gradients, fonts, spacing, borders, shadows).
2. Preserve ALL existing class selectors (such as .carousel-slide, .tag, .stat-huge, .headline, .body, .slide-footer, .badge-number, .author-row, .author-avatar, .author-name, .author-handle).
3. Keep .carousel-slide width: ${canvasWidth}px and height: ${canvasHeight}px exact.
4. Do NOT output HTML tags (<div, <h1, <style>, etc.) inside the CSS strings.
5. Return ONLY valid JSON:
{
  "variations": [
    {
      "id": "v1",
      "name": "Short Style Name",
      "description": "1-sentence visual description",
      "previewSwatches": ["#bghex", "#accenthex", "#texthex"],
      "css": ".carousel-slide { ... } ..."
    }
  ]
}`;

        const cssUserPrompt = `Tone: ${tone}. Canvas: ${canvasWidth}x${canvasHeight}px.
Current CSS:\n\`\`\`css\n${currentCss}\n\`\`\`
${instruction ? `Design preference: "${instruction}"` : ''}
Generate 3 distinct, high-contrast CSS variations.`;

        const llmCssRes = await callConfiguredLLM(cssSystemPrompt, cssUserPrompt, mergedAiConfig);
        if (llmCssRes.text) {
          try {
            const parsed = extractJsonObject(llmCssRes.text);
            if (Array.isArray(parsed?.variations) && parsed.variations.length > 0) {
              variations = parsed.variations
                .slice(0, 3)
                .filter((v: any) => typeof v.css === 'string' && !/<[a-z][\s\S]*>/i.test(v.css))
                .map((v: any, i: number) => ({
                  id: String(v.id || `ai-var-${i + 1}`),
                  name: String(v.name || `AI Variation ${i + 1}`),
                  description: String(v.description || 'AI-styled CSS theme'),
                  css: applyCanvasDimensionsToCss(String(v.css), canvasWidth, canvasHeight),
                  previewSwatches: Array.isArray(v.previewSwatches)
                    ? v.previewSwatches.slice(0, 3)
                    : ['#111827', '#60a5fa', '#ffffff'],
                }));
              providerUsed = llmCssRes.providerLabel;
              source = 'llm';
            }
          } catch {}
        }

        // Guarantee 3 variations via curated CSS restyler if LLM didn't supply 3
        if (variations.length < 2) {
          variations = generateCssStyleVariations(currentHtml, tone, canvasWidth, canvasHeight);
        }
      }

      return NextResponse.json({
        success: true,
        lockEnforced: lockDesign,
        rewriteAction: effectiveAction,
        slide: updatedSlide,
        variations,
        source,
        provider: providerUsed,
        brandSummaryStats,
      });
    }

    // ------------------------------------------------------------------------
    // MODE 3: GENERATE THREADS / X TEXT POST (Brand Brief Token Saver)
    // ------------------------------------------------------------------------
    if (mode === 'generate_text_post') {
      const targetChannel = String(payload.platformTarget || 'both').toLowerCase();
      const maxChars = targetChannel === 'threads' ? 480 : 275;
      const wordRangeMap: Record<'threads' | 'x_compatible', Record<LengthPreset, string>> = {
        threads: {
          shorter: '20-30',
          standard: '40-55',
          longer: '60-75',
        },
        x_compatible: {
          shorter: '15-22',
          standard: '26-36',
          longer: '38-45',
        },
      };
      const wordRange =
        wordRangeMap[targetChannel === 'threads' ? 'threads' : 'x_compatible'][
          (length as LengthPreset) || 'standard'
        ] || '26-36';
      const channelLabel =
        targetChannel === 'x'
          ? 'X (Twitter) single post strictly <= 275 characters'
          : targetChannel === 'threads'
            ? 'Meta Threads post <= 480 characters'
            : 'Cross-platform Threads & X post <= 275 characters so it fits X cleanly';

      const sysPrompt = `You are an expert social copywriter writing a ${channelLabel}.

${effectiveBrandBlock}

CRITICAL RULES:
1. Refer directly to the Brand Identity, What We Do, Offerings, and Audience above — use specific product/brand details (e.g. only mention specific products requested in the prompt if the user scopes to them).
2. Fulfill the user's prompt completely — never echo or summarize the user's instructions back as a generic headline.
3. Tone="${tone}" (business = executive & authentic; harsh_truth = blunt contrarian; motivational = high conviction; analytical = crisp logic/numbers).
4. WORD COUNT TARGET: Write strictly ${wordRange} words (${length} length) so the entire post finishes cleanly with a complete thought and naturally stays under ${maxChars} characters without ever cutting off mid-sentence.
5. Never wrap the text in surrounding quotes or meta commentary.${personaNote}
6. Return ONLY valid JSON: { "text": "Your final post copy" }`;

      const usrPrompt = `User Prompt:\n"""\n${prompt || instruction}\n"""\n\n${payload.currentText ? `Current Draft:\n"""\n${String(payload.currentText).slice(0, 500)}\n"""\n\n` : ''}Write the final post in ${wordRange} words using our Brand Identity and fulfilling the User Prompt above.`;

      const llmTextRes = await callConfiguredLLM(sysPrompt, usrPrompt, mergedAiConfig, {
        jsonMode: true,
        maxTokens: 700,
        imageDataUrl: inspirationImage,
      });

      if (!llmTextRes.text) {
        const errList = llmTextRes.errors || [];
        return NextResponse.json(
          {
            success: false,
            error:
              errList.length > 0
                ? `Configured AI model failed: ${errList[0]}`
                : 'No valid AI provider key configured in Settings → AI Keys.',
          },
          { status: 502 }
        );
      }

      let finalText = '';
      try {
        const parsed = extractJsonObject(llmTextRes.text);
        finalText = typeof parsed?.text === 'string' ? parsed.text.trim() : llmTextRes.text.trim();
      } catch {
        finalText = llmTextRes.text.trim().replace(/^"|"$/g, '');
      }

      if (targetChannel !== 'threads' && finalText.length > 280) {
        const sliced = finalText.slice(0, 280);
        const lastSentenceEnd = Math.max(
          sliced.lastIndexOf('.'),
          sliced.lastIndexOf('!'),
          sliced.lastIndexOf('?')
        );
        if (lastSentenceEnd >= 120) {
          finalText = sliced.slice(0, lastSentenceEnd + 1).trim();
        } else {
          const lastSpace = sliced.lastIndexOf(' ');
          finalText = (lastSpace > 0 ? sliced.slice(0, lastSpace) : sliced).trim();
        }
      }

      return NextResponse.json({
        success: true,
        text: finalText,
        source: 'llm',
        provider: llmTextRes.providerLabel,
        brandSummaryStats,
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid mode' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Carousel AI request failed' },
      { status: 500 }
    );
  }
}
