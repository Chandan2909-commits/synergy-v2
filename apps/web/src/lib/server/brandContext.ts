import crypto from 'crypto';
import { prisma } from './prisma';
import {
  BrandProductItem,
  ensureBrandKit,
  resolveBusinessRecord,
  safeJsonParse,
} from './workspaceDb';

export interface ResolvedBrandDetails {
  businessId: string;
  brandName: string;
  websiteUrl: string;
  tagline: string;
  brandIdentity: string;
  whatWeDo: string;
  products: BrandProductItem[];
  brandVoice: string[];
  targetAudience: string;
  contentRestrictions: string[];
  promptBlock: string;
}

/**
 * Always reads the business's full Brand Kit (including long-form Brand Identity
 * & What We Do) from Supabase before any AI generation or publishing runs.
 */
export async function getBrandDetailsForAI(
  businessId?: string | null,
  fallbackClientBrandKit?: Record<string, any>
): Promise<ResolvedBrandDetails> {
  const business = await resolveBusinessRecord(businessId);
  const bk = await ensureBrandKit(business.id, business.name);

  let brandIdentity = '';
  let whatWeDo = '';
  let dbProducts: BrandProductItem[] = [];
  try {
    const rows = await prisma.$queryRawUnsafe<
      Array<{ brandIdentity?: string; whatWeDo?: string; productsJson?: string }>
    >(
      `SELECT "brandIdentity", "whatWeDo", "productsJson" FROM "BrandKit" WHERE "businessId" = $1 LIMIT 1`,
      business.id
    );
    if (rows?.[0]) {
      brandIdentity = rows[0].brandIdentity || '';
      whatWeDo = rows[0].whatWeDo || '';
      dbProducts = safeJsonParse<BrandProductItem[]>(rows[0].productsJson, []);
    }
  } catch {
    // Non-fatal fallback if column check hits legacy state
  }

  const fb = fallbackClientBrandKit || {};
  const products =
    dbProducts.length > 0
      ? dbProducts
      : Array.isArray(fb.products)
        ? (fb.products as BrandProductItem[])
        : [];
  const brandName = (bk.brandName || fb.brandName || business.name || 'Synergy').trim();
  const websiteUrl = (bk.websiteUrl || fb.websiteUrl || '').trim();
  const tagline = (bk.tagline || fb.tagline || '').trim();
  const finalIdentity = (brandIdentity || fb.brandIdentity || '').trim();
  const finalWhatWeDo = (whatWeDo || fb.whatWeDo || business.description || '').trim();
  const targetAudience = (bk.targetAudience || fb.targetAudience || '').trim();

  const dbVoice = safeJsonParse<string[]>(bk.brandVoiceJson, []);
  const brandVoice =
    dbVoice.length > 0
      ? dbVoice
      : Array.isArray(fb.brandVoice)
        ? fb.brandVoice
        : ['Clear', 'Authoritative'];

  const dbRestrictions = safeJsonParse<string[]>(bk.restrictionsJson, []);
  const contentRestrictions =
    dbRestrictions.length > 0
      ? dbRestrictions
      : Array.isArray(fb.contentRestrictions)
        ? fb.contentRestrictions
        : [];

  const sections: string[] = [
    `=== MANDATORY BRAND CONTEXT (READ CAREFULLY BEFORE WRITING ANYTHING) ===`,
    `Brand Name: ${brandName}`,
    business.industry ? `Industry: ${business.industry}` : '',
    websiteUrl ? `Website: ${websiteUrl}` : '',
    tagline ? `Tagline / Mission: ${tagline}` : '',
    finalIdentity ? `Long-Form Brand Identity & Positioning:\n${finalIdentity}` : '',
    finalWhatWeDo ? `What We Do (Products, Services & Value Proposition):\n${finalWhatWeDo}` : '',
    targetAudience ? `Target Audience:\n${targetAudience}` : '',
    brandVoice.length > 0 ? `Brand Voice Attributes: ${brandVoice.join(', ')}` : '',
    contentRestrictions.length > 0
      ? `Strict Content Restrictions (NEVER violate): ${contentRestrictions.join('; ')}`
      : '',
    `=== END BRAND CONTEXT ===`,
  ].filter(Boolean);

  return {
    businessId: business.id,
    brandName,
    websiteUrl,
    tagline,
    brandIdentity: finalIdentity,
    whatWeDo: finalWhatWeDo,
    products,
    brandVoice,
    targetAudience,
    contentRestrictions,
    promptBlock: sections.join('\n'),
  };
}

/**
 * Matches @ProductName mentions in a user prompt (case-insensitive) against
 * the workspace's saved Businesses & Products and returns a dedicated context block.
 */
export function resolveMentionedProductsBlock(
  promptText: string,
  products: BrandProductItem[]
): string {
  if (!promptText || !Array.isArray(products) || products.length === 0) return '';
  const lowerPrompt = promptText.toLowerCase();
  const matched = products.filter((p) => {
    const title = (p.title || '').trim();
    if (!title) return false;
    return lowerPrompt.includes(`@${title.toLowerCase()}`);
  });
  if (matched.length === 0) return '';

  const lines = matched.map(
    (p) => `- ${p.title.trim()}: ${(p.description || '').trim() || 'No description provided.'}`
  );
  return [
    '=== REFERENCED BUSINESSES / PRODUCTS (FROM @MENTIONS) ===',
    'The user explicitly referenced the following businesses/products with @mentions. Tailor the generated content accurately to them:',
    ...lines,
    '=== END REFERENCED BUSINESSES / PRODUCTS ===',
  ].join('\n');
}

export interface CompactBrandBriefResult {
  compactBlock: string;
  rawChars: number;
  summaryChars: number;
  estimatedTokensSaved: number;
  method: 'already-compact' | 'cached' | 'llm-summary' | 'extractive-summary';
}

const brandSummaryCache = new Map<string, { compactBody: string; rawChars: number }>();

function distillSentence(text: string, maxChars: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return cleaned;
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  let out = '';
  for (const s of sentences) {
    if ((out + ' ' + s).trim().length > maxChars) break;
    out = out ? `${out} ${s}` : s;
  }
  return out || `${cleaned.slice(0, maxChars - 1).trim()}…`;
}

export function distillBrandBriefLocally(details: ResolvedBrandDetails): string {
  const parts = [
    `Brand: ${details.brandName}${details.websiteUrl ? ` (${details.websiteUrl})` : ''}`,
    details.tagline ? `Tagline: ${distillSentence(details.tagline, 100)}` : '',
    details.brandIdentity
      ? `Identity: ${distillSentence(details.brandIdentity, 190)}`
      : '',
    details.whatWeDo ? `Offerings: ${distillSentence(details.whatWeDo, 190)}` : '',
    details.targetAudience
      ? `Audience: ${distillSentence(details.targetAudience, 110)}`
      : '',
    details.brandVoice.length > 0 ? `Voice: ${details.brandVoice.join(', ')}` : '',
    details.contentRestrictions.length > 0
      ? `Avoid: ${details.contentRestrictions.join('; ')}`
      : '',
  ].filter(Boolean);

  return parts.join('\n');
}

/**
 * Compresses verbose Brand Identity & Settings fields into a concise <=120-word
 * Brand Brief before prompt execution to drastically cut input token usage.
 */
export async function summarizeBrandDetailsForPrompt(
  details: ResolvedBrandDetails,
  llmSummarizer?: (systemPrompt: string, userPrompt: string) => Promise<string | null>
): Promise<CompactBrandBriefResult> {
  const rawBlock = details.promptBlock || '';
  const rawChars = rawBlock.length;

  if (rawChars <= 2400) {
    return {
      compactBlock: rawBlock,
      rawChars,
      summaryChars: rawChars,
      estimatedTokensSaved: 0,
      method: 'already-compact',
    };
  }

  const hash = crypto
    .createHash('sha1')
    .update(`${details.businessId}::${rawBlock}`)
    .digest('hex')
    .slice(0, 16);

  const cached = brandSummaryCache.get(hash);
  if (cached) {
    const compactBlock = `=== CONDENSED BRAND BRIEF ===\n${cached.compactBody}\n=== END BRAND BRIEF ===`;
    return {
      compactBlock,
      rawChars,
      summaryChars: compactBlock.length,
      estimatedTokensSaved: Math.max(0, Math.round((rawChars - compactBlock.length) / 4)),
      method: 'cached',
    };
  }

  let compactBody = '';
  let method: CompactBrandBriefResult['method'] = 'extractive-summary';

  if (llmSummarizer) {
    try {
      const llmSummary = await llmSummarizer(
        'Condense brand settings into a compact <=110-word reference covering Brand, Positioning, What They Do, Audience, Voice, and Restrictions. Plain concise lines only, no markdown.',
        rawBlock
      );
      if (llmSummary && llmSummary.trim().length >= 40) {
        compactBody = llmSummary.trim();
        method = 'llm-summary';
      }
    } catch {
      // Fallback cleanly to deterministic distiller below
    }
  }

  if (!compactBody) {
    compactBody = distillBrandBriefLocally(details);
    method = 'extractive-summary';
  }

  if (brandSummaryCache.size > 200) {
    const firstKey = brandSummaryCache.keys().next().value;
    if (firstKey) brandSummaryCache.delete(firstKey);
  }
  brandSummaryCache.set(hash, { compactBody, rawChars });

  const compactBlock = `=== CONDENSED BRAND BRIEF ===\n${compactBody}\n=== END BRAND BRIEF ===`;
  return {
    compactBlock,
    rawChars,
    summaryChars: compactBlock.length,
    estimatedTokensSaved: Math.max(0, Math.round((rawChars - compactBlock.length) / 4)),
    method,
  };
}
