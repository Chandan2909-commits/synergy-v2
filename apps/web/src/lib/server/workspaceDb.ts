import { prisma } from './prisma';
import { encryptSecret, decryptSecret, hashPassword, slugifyText } from './crypto';

export const DEFAULT_ORG_ID = 'org-crosstech';
export const DEFAULT_USER_ID = 'user-crosstech';
export const DEFAULT_BIZ_ID = 'biz-crosstech';

/**
 * Ensures the baseline CrossTech user, organization, business, and BrandKit exist in Supabase
 * so fresh databases are immediately usable and default IDs resolve cleanly.
 */
export async function ensureDefaultWorkspace() {
  let org = await prisma.organization.findFirst({
    where: { OR: [{ id: DEFAULT_ORG_ID }, { slug: 'crosstech' }] },
  });

  let user = await prisma.user.findFirst({
    where: { OR: [{ id: DEFAULT_USER_ID }, { email: 'crosstech@crosstech.io' }] },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        id: DEFAULT_USER_ID,
        email: 'crosstech@crosstech.io',
        passwordHash: hashPassword('crosstech123'),
        fullName: 'CrossTech Admin',
      },
    });
  }

  if (!org) {
    org = await prisma.organization.create({
      data: {
        id: DEFAULT_ORG_ID,
        name: 'CrossTech',
        slug: 'crosstech',
        plan: 'pro',
        ownerId: user.id,
      },
    });
  }

  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: user.id, organizationId: org.id } },
    update: {},
    create: {
      userId: user.id,
      organizationId: org.id,
      role: 'super_admin',
    },
  });

  let businesses = await prisma.business.findMany({
    where: { organizationId: org.id },
    orderBy: { createdAt: 'asc' },
  });

  if (businesses.length === 0) {
    const defaultBiz = await prisma.business.create({
      data: {
        id: DEFAULT_BIZ_ID,
        organizationId: org.id,
        name: 'CrossTech',
        slug: 'crosstech',
        description: 'Primary CrossTech AI marketing operations workspace.',
        industry: 'Technology & AI',
        timezone: 'UTC',
      },
    });

    await prisma.businessMember.upsert({
      where: { userId_businessId: { userId: user.id, businessId: defaultBiz.id } },
      update: {},
      create: {
        userId: user.id,
        businessId: defaultBiz.id,
        role: 'business_admin',
      },
    });

    await ensureBrandKit(defaultBiz.id, defaultBiz.name);
    businesses = [defaultBiz];
  } else {
    for (const biz of businesses) {
      await prisma.businessMember.upsert({
        where: { userId_businessId: { userId: user.id, businessId: biz.id } },
        update: {},
        create: {
          userId: user.id,
          businessId: biz.id,
          role: 'business_admin',
        },
      });
    }
  }

  return { user, organization: org, businesses };
}

export async function ensureBrandKit(businessId: string, fallbackName = 'Synergy Workspace') {
  const existing = await prisma.brandKit.findUnique({ where: { businessId } });
  if (existing) return existing;

  return prisma.brandKit.create({
    data: {
      businessId,
      brandName: fallbackName,
      tagline: '',
      websiteUrl: '',
      primaryColor: '#1e1e1e',
      secondaryColor: '#f4f5f7',
      accentColor: '#1d4ed8',
      backgroundColor: '#ffffff',
      headingFont: 'Montserrat',
      bodyFont: 'Inter',
      brandVoiceJson: JSON.stringify(['Innovative', 'Professional', 'Data-Driven']),
      targetAudience: '',
      restrictionsJson: JSON.stringify([]),
      customTemplatesJson: '{}',
      authorProfileJson: '{}',
      aiPersonasJson: '[]',
    },
  });
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function resolveBusinessRecord(businessId?: string | null) {
  if (businessId) {
    const found = await prisma.business.findUnique({ where: { id: businessId } });
    if (found) return found;
  }
  const { businesses } = await ensureDefaultWorkspace();
  return businesses[0];
}

export interface BrandKitPayload {
  brandName?: string;
  tagline?: string;
  brandIdentity?: string;
  whatWeDo?: string;
  websiteUrl?: string;
  iconUrl?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  backgroundColor?: string;
  headingFont?: string;
  bodyFont?: string;
  brandVoice?: string[];
  targetAudience?: string;
  contentRestrictions?: string[];
}

export async function upsertBrandKitData(
  businessId: string,
  payload: {
    brandKit?: BrandKitPayload;
    customTemplates?: Record<string, any>;
    authorProfile?: Record<string, any>;
    personas?: Array<Record<string, any>>;
  }
) {
  const biz = await resolveBusinessRecord(businessId);
  await ensureBrandKit(biz.id, biz.name);

  const data: Record<string, any> = {};
  if (payload.brandKit) {
    const bk = payload.brandKit;
    if (bk.brandName !== undefined) data.brandName = bk.brandName || biz.name;
    if (bk.tagline !== undefined) data.tagline = bk.tagline;
    if (bk.websiteUrl !== undefined) data.websiteUrl = bk.websiteUrl;
    if (bk.iconUrl !== undefined) data.iconUrl = bk.iconUrl;
    if (bk.logoUrl !== undefined) data.logoUrl = bk.logoUrl;
    if (bk.primaryColor !== undefined) data.primaryColor = bk.primaryColor;
    if (bk.secondaryColor !== undefined) data.secondaryColor = bk.secondaryColor;
    if (bk.accentColor !== undefined) data.accentColor = bk.accentColor;
    if (bk.backgroundColor !== undefined) data.backgroundColor = bk.backgroundColor;
    if (bk.headingFont !== undefined) data.headingFont = bk.headingFont;
    if (bk.bodyFont !== undefined) data.bodyFont = bk.bodyFont;
    if (Array.isArray(bk.brandVoice)) data.brandVoiceJson = JSON.stringify(bk.brandVoice);
    if (bk.targetAudience !== undefined) data.targetAudience = bk.targetAudience;
    if (Array.isArray(bk.contentRestrictions)) {
      data.restrictionsJson = JSON.stringify(bk.contentRestrictions);
    }
  }

  if (payload.customTemplates !== undefined) {
    data.customTemplatesJson = JSON.stringify(payload.customTemplates);
  }
  if (payload.authorProfile !== undefined) {
    data.authorProfileJson = JSON.stringify(payload.authorProfile);
  }
  if (Array.isArray(payload.personas)) {
    const sanitized = payload.personas.map((p) => ({
      ...p,
      apiKey: p.apiKey ? encryptSecret(String(p.apiKey)) : '',
    }));
    data.aiPersonasJson = JSON.stringify(sanitized);
  }

  const updated = await prisma.brandKit.update({
    where: { businessId: biz.id },
    data,
  });

  if (
    payload.brandKit &&
    (payload.brandKit.brandIdentity !== undefined || payload.brandKit.whatWeDo !== undefined)
  ) {
    try {
      if (payload.brandKit.brandIdentity !== undefined) {
        await prisma.$executeRawUnsafe(
          `UPDATE "BrandKit" SET "brandIdentity" = $1 WHERE "businessId" = $2`,
          String(payload.brandKit.brandIdentity),
          biz.id
        );
      }
      if (payload.brandKit.whatWeDo !== undefined) {
        await prisma.$executeRawUnsafe(
          `UPDATE "BrandKit" SET "whatWeDo" = $1 WHERE "businessId" = $2`,
          String(payload.brandKit.whatWeDo),
          biz.id
        );
      }
    } catch {}
  }

  return updated;
}

export async function upsertSocialCredsForBusiness(
  businessId: string,
  socialCreds: Record<string, any>
) {
  const biz = await resolveBusinessRecord(businessId);
  const platforms = ['instagram', 'linkedin', 'x', 'threads', 'facebook', 'canva'] as const;

  for (const platform of platforms) {
    const creds = socialCreds[platform];
    if (!creds || typeof creds !== 'object') continue;

    const platformAccountId =
      String(
        creds.accountId ||
          creds.orgUrn ||
          creds.accountName ||
          `${biz.id}-${platform}`
      ).trim() || `${biz.id}-${platform}`;

    const isConfigured = Boolean(
      creds.accessToken ||
        creds.apiKey ||
        creds.appId ||
        creds.clientId ||
        creds.isConnected
    );

    const existing = await prisma.socialAccount.findFirst({
      where: { businessId: biz.id, platform },
    });

    const account = existing
      ? await prisma.socialAccount.update({
          where: { id: existing.id },
          data: {
            platformAccountId,
            accountName: String(creds.accountName || creds.name || `${platform} Account`),
            isConnected: isConfigured,
            lastSyncAt: isConfigured ? new Date() : existing.lastSyncAt,
            permissionsJson: JSON.stringify(Array.isArray(creds.permissions) ? creds.permissions : []),
          },
        })
      : await prisma.socialAccount.create({
          data: {
            businessId: biz.id,
            platform,
            platformAccountId,
            accountName: String(creds.accountName || creds.name || `${platform} Account`),
            isConnected: isConfigured,
            lastSyncAt: isConfigured ? new Date() : null,
            permissionsJson: JSON.stringify(Array.isArray(creds.permissions) ? creds.permissions : []),
          },
        });

    const extraMeta = {
      appId: creds.appId || '',
      accountId: creds.accountId || '',
      orgUrn: creds.orgUrn || '',
      accountName: creds.accountName || '',
      lastSync: creds.lastSync || (isConfigured ? 'Just now' : 'Never'),
      status: creds.status || (isConfigured ? 'Connected' : 'Not Connected'),
      tokenHealth: creds.tokenHealth || (isConfigured ? 'Healthy' : 'Not configured'),
    };

    await prisma.platformCredential.upsert({
      where: { socialAccountId: account.id },
      update: {
        accessTokenEnc: encryptSecret(String(creds.accessToken || '')),
        apiKeyEnc: creds.apiKey ? encryptSecret(String(creds.apiKey)) : null,
        apiSecretEnc: creds.apiSecret ? encryptSecret(String(creds.apiSecret)) : null,
        clientIdEnc: creds.clientId || creds.appId ? encryptSecret(String(creds.clientId || creds.appId)) : null,
        clientSecretEnc:
          creds.clientSecret || creds.appSecret
            ? encryptSecret(String(creds.clientSecret || creds.appSecret))
            : null,
        metadataJson: JSON.stringify(extraMeta),
      },
      create: {
        socialAccountId: account.id,
        accessTokenEnc: encryptSecret(String(creds.accessToken || '')),
        apiKeyEnc: creds.apiKey ? encryptSecret(String(creds.apiKey)) : null,
        apiSecretEnc: creds.apiSecret ? encryptSecret(String(creds.apiSecret)) : null,
        clientIdEnc: creds.clientId || creds.appId ? encryptSecret(String(creds.clientId || creds.appId)) : null,
        clientSecretEnc:
          creds.clientSecret || creds.appSecret
            ? encryptSecret(String(creds.clientSecret || creds.appSecret))
            : null,
        metadataJson: JSON.stringify(extraMeta),
      },
    });
  }
}

export async function getSocialCredsForBusiness(businessId: string) {
  const accounts = await prisma.socialAccount.findMany({
    where: { businessId },
    include: { credential: true },
  });

  const result: Record<string, any> = {};
  for (const acc of accounts) {
    const meta = safeJsonParse<Record<string, any>>(acc.credential?.metadataJson, {});
    result[acc.platform] = {
      accessToken: decryptSecret(acc.credential?.accessTokenEnc),
      apiKey: decryptSecret(acc.credential?.apiKeyEnc),
      apiSecret: decryptSecret(acc.credential?.apiSecretEnc),
      clientId: decryptSecret(acc.credential?.clientIdEnc),
      appId: meta.appId || decryptSecret(acc.credential?.clientIdEnc),
      clientSecret: decryptSecret(acc.credential?.clientSecretEnc),
      appSecret: decryptSecret(acc.credential?.clientSecretEnc),
      accountId: meta.accountId !== undefined ? meta.accountId : '',
      orgUrn: meta.orgUrn || '',
      accountName: meta.accountName || acc.accountName,
      isConnected: acc.isConnected,
      lastSync: meta.lastSync || (acc.lastSyncAt ? acc.lastSyncAt.toISOString() : 'Never'),
      status: meta.status || (acc.isConnected ? 'Connected' : 'Not Connected'),
      tokenHealth: meta.tokenHealth || (acc.isConnected ? 'Healthy' : 'Not configured'),
      permissions: safeJsonParse<string[]>(acc.permissionsJson, []),
    };
  }
  return result;
}

export async function upsertGlobalAiKeysForOrg(
  organizationId: string,
  keys: Record<string, string>
) {
  const org =
    (await prisma.organization.findUnique({ where: { id: organizationId } })) ||
    (await ensureDefaultWorkspace()).organization;

  for (const [providerName, rawKey] of Object.entries(keys || {})) {
    const keyVal = typeof rawKey === 'string' ? rawKey.trim() : '';
    const existing = await prisma.aIProvider.findFirst({
      where: { organizationId: org.id, providerName },
    });

    if (!keyVal) {
      if (existing) {
        await prisma.aIProvider.update({
          where: { id: existing.id },
          data: { apiKeyEnc: '', isEnabled: false },
        });
      }
      continue;
    }

    if (existing) {
      await prisma.aIProvider.update({
        where: { id: existing.id },
        data: { apiKeyEnc: encryptSecret(keyVal), isEnabled: true },
      });
    } else {
      await prisma.aIProvider.create({
        data: {
          organizationId: org.id,
          providerName,
          apiKeyEnc: encryptSecret(keyVal),
          isEnabled: true,
        },
      });
    }
  }
}

export async function getGlobalAiKeysForOrg(organizationId: string) {
  const providers = await prisma.aIProvider.findMany({
    where: { organizationId },
  });
  const keys: Record<string, string> = {
    openai: '',
    gemini: '',
    anthropic: '',
    groq: '',
    openrouter: '',
  };
  for (const p of providers) {
    if (p.isEnabled && p.apiKeyEnc) {
      keys[p.providerName] = decryptSecret(p.apiKeyEnc);
    }
  }
  return keys;
}

export async function ensureSocialAccountForPlatform(businessId: string, platform = 'instagram') {
  const biz = await resolveBusinessRecord(businessId);
  const existing = await prisma.socialAccount.findFirst({
    where: { businessId: biz.id, platform },
  });
  if (existing) return existing;

  return prisma.socialAccount.create({
    data: {
      businessId: biz.id,
      platform,
      platformAccountId: `${biz.id}-${platform}`,
      accountName: `${biz.name} ${platform}`,
      isConnected: false,
    },
  });
}

export async function generateUniqueBusinessSlug(organizationId: string, name: string) {
  const base = slugifyText(name);
  const existing = await prisma.business.findUnique({
    where: { organizationId_slug: { organizationId, slug: base } },
  });
  if (!existing) return base;
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function generateUniqueOrgSlug(name: string) {
  const base = slugifyText(name);
  const existing = await prisma.organization.findUnique({ where: { slug: base } });
  if (!existing) return base;
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}
