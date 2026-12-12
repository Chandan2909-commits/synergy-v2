import { prisma } from './prisma';
import { ensureBrandKit, resolveBusinessRecord, safeJsonParse } from './workspaceDb';

export interface ResolvedBrandDetails {
  businessId: string;
  brandName: string;
  websiteUrl: string;
  tagline: string;
  brandIdentity: string;
  whatWeDo: string;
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
  try {
    const rows = await prisma.$queryRawUnsafe<
      Array<{ brandIdentity?: string; whatWeDo?: string }>
    >(
      `SELECT "brandIdentity", "whatWeDo" FROM "BrandKit" WHERE "businessId" = $1 LIMIT 1`,
      business.id
    );
    if (rows?.[0]) {
      brandIdentity = rows[0].brandIdentity || '';
      whatWeDo = rows[0].whatWeDo || '';
    }
  } catch {
    // Non-fatal fallback if column check hits legacy state
  }

  const fb = fallbackClientBrandKit || {};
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
    brandVoice,
    targetAudience,
    contentRestrictions,
    promptBlock: sections.join('\n'),
  };
}
