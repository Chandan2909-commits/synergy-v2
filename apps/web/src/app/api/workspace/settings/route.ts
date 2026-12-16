import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { decryptSecret } from '@/lib/server/crypto';
import {
  ensureDefaultWorkspace,
  ensureBrandKit,
  resolveBusinessRecord,
  upsertBrandKitData,
  upsertSocialCredsForBusiness,
  getSocialCredsForBusiness,
  upsertGlobalAiKeysForOrg,
  getGlobalAiKeysForOrg,
  verifyBusinessTenantAccess,
  safeJsonParse,
} from '@/lib/server/workspaceDb';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedBizId = searchParams.get('businessId');
    const requestedOrgId = searchParams.get('organizationId');

    const business = await resolveBusinessRecord(requestedBizId);
    const tenantCheck = await verifyBusinessTenantAccess(req, business.id);
    if (!tenantCheck.allowed) {
      return NextResponse.json(
        { success: false, error: tenantCheck.reason || 'Access denied to workspace settings.' },
        { status: tenantCheck.status || 403 }
      );
    }
    const orgId = tenantCheck.session?.organizationId || requestedOrgId || business.organizationId;

    const [bk, socialCreds, globalAiKeys, dbPersonas, extRows] = await Promise.all([
      ensureBrandKit(business.id, business.name),
      getSocialCredsForBusiness(business.id),
      getGlobalAiKeysForOrg(orgId),
      prisma.aIPersona.findMany({ orderBy: { createdAt: 'asc' } }),
      prisma
        .$queryRawUnsafe<Array<{ brandIdentity?: string; whatWeDo?: string; productsJson?: string }>>(
          `SELECT "brandIdentity", "whatWeDo", "productsJson" FROM "BrandKit" WHERE "businessId" = $1 LIMIT 1`,
          business.id
        )
        .catch(() => [] as Array<{ brandIdentity?: string; whatWeDo?: string; productsJson?: string }>),
    ]);

    const storedPersonas = safeJsonParse<Array<Record<string, any>>>(bk.aiPersonasJson, []).map(
      (p) => ({
        ...p,
        apiKey: p.apiKey ? decryptSecret(String(p.apiKey)) : '',
      })
    );

    const brandIdentity = extRows?.[0]?.brandIdentity || '';
    const whatWeDo = extRows?.[0]?.whatWeDo || '';
    const products = safeJsonParse<Array<{ id: string; title: string; description: string }>>(
      extRows?.[0]?.productsJson,
      []
    );

    return NextResponse.json({
      success: true,
      businessId: business.id,
      organizationId: orgId,
      brandKit: {
        brandName: bk.brandName || business.name,
        tagline: bk.tagline || '',
        brandIdentity,
        whatWeDo,
        products,
        websiteUrl: bk.websiteUrl || '',
        iconUrl: bk.iconUrl || '',
        logoUrl: bk.logoUrl || '',
        primaryColor: bk.primaryColor || '#1e1e1e',
        secondaryColor: bk.secondaryColor || '#f4f5f7',
        accentColor: bk.accentColor || '#1d4ed8',
        backgroundColor: bk.backgroundColor || '#ffffff',
        headingFont: bk.headingFont || 'Montserrat',
        bodyFont: bk.bodyFont || 'Inter',
        brandVoice: safeJsonParse<string[]>(bk.brandVoiceJson, [
          'Innovative',
          'Professional',
          'Data-Driven',
        ]),
        targetAudience: bk.targetAudience || '',
        contentRestrictions: safeJsonParse<string[]>(bk.restrictionsJson, []),
      },
      customTemplates: safeJsonParse<Record<string, any>>(bk.customTemplatesJson, {}),
      authorProfile: safeJsonParse<Record<string, any> | null>(
        bk.authorProfileJson === '{}' ? null : bk.authorProfileJson,
        null
      ),
      personas: storedPersonas,
      defaultPersonas: dbPersonas.map((p: any) => ({
        id: p.id,
        role: p.role,
        name: p.name,
        description: p.description,
        provider: p.defaultProvider,
        model: p.defaultModel,
        temperature: p.defaultTemperature,
        systemInstructions: p.systemInstructions,
        isEnabled: p.isEnabled,
      })),
      socialCreds,
      globalAiKeys,
      configuredEnvProviders: {
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
        anthropic: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
        groq: Boolean(process.env.GROQ_API_KEY?.trim()),
        openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      },
    });
  } catch (err: any) {
    console.error('[Workspace Settings GET Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load workspace settings from Supabase' },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const {
      businessId,
      organizationId,
      organizationName,
      brandKit,
      customTemplates,
      authorProfile,
      personas,
      socialCreds,
      globalAiKeys,
    } = body;

    const business = await resolveBusinessRecord(businessId);
    const tenantCheck = await verifyBusinessTenantAccess(req, business.id);
    if (!tenantCheck.allowed) {
      return NextResponse.json(
        { success: false, error: tenantCheck.reason || 'Cross-tenant settings update forbidden.' },
        { status: tenantCheck.status || 403 }
      );
    }
    const orgId = tenantCheck.session?.organizationId || organizationId || business.organizationId;

    if (organizationName && String(organizationName).trim()) {
      await prisma.organization.updateMany({
        where: { id: orgId },
        data: { name: String(organizationName).trim() },
      });
    }

    if (
      brandKit !== undefined ||
      customTemplates !== undefined ||
      authorProfile !== undefined ||
      personas !== undefined
    ) {
      await upsertBrandKitData(business.id, {
        brandKit,
        customTemplates,
        authorProfile,
        personas,
      });
    }

    if (socialCreds && typeof socialCreds === 'object') {
      await upsertSocialCredsForBusiness(business.id, socialCreds);
    }

    if (globalAiKeys && typeof globalAiKeys === 'object') {
      await upsertGlobalAiKeysForOrg(orgId, globalAiKeys);
    }

    return NextResponse.json({
      success: true,
      businessId: business.id,
      organizationId: orgId,
    });
  } catch (err: any) {
    console.error('[Workspace Settings PUT Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save settings to Supabase' },
      { status: 500 }
    );
  }
}
