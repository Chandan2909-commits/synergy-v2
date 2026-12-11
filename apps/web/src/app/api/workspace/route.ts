import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { hashPassword, verifyPassword } from '@/lib/server/crypto';
import {
  ensureDefaultWorkspace,
  ensureBrandKit,
  upsertBrandKitData,
  upsertSocialCredsForBusiness,
  upsertGlobalAiKeysForOrg,
  generateUniqueBusinessSlug,
  generateUniqueOrgSlug,
  DEFAULT_USER_ID,
} from '@/lib/server/workspaceDb';
import { upsertScheduledPostInSupabase } from '@/lib/server/scheduleDb';

export const dynamic = 'force-dynamic';

function formatBusiness(b: any) {
  return {
    id: b.id,
    organizationId: b.organizationId,
    name: b.name,
    slug: b.slug,
    description: b.description || '',
    industry: b.industry || 'General Business',
    timezone: b.timezone || 'UTC',
    avatarUrl: b.avatarUrl || undefined,
    createdAt: b.createdAt instanceof Date ? b.createdAt.toISOString() : b.createdAt,
    updatedAt: b.updatedAt instanceof Date ? b.updatedAt.toISOString() : b.updatedAt,
  };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedOrgId = searchParams.get('orgId');
    const requestedUserId = searchParams.get('userId');

    const fallback = await ensureDefaultWorkspace();

    let organization = fallback.organization;
    let user = fallback.user;
    let businesses = fallback.businesses;
    let role: string = 'super_admin';

    if (requestedOrgId) {
      const foundOrg = await prisma.organization.findUnique({
        where: { id: requestedOrgId },
      });
      if (foundOrg) {
        organization = foundOrg;
        businesses = await prisma.business.findMany({
          where: { organizationId: foundOrg.id },
          orderBy: { createdAt: 'asc' },
        });
      }
    }

    if (requestedUserId) {
      const foundUser = await prisma.user.findUnique({
        where: { id: requestedUserId },
      });
      if (foundUser) {
        user = foundUser;
      }
    }

    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: organization.id,
        },
      },
    });
    if (membership?.role) {
      role = membership.role;
    }

    return NextResponse.json({
      success: true,
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        plan: organization.plan,
      },
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role,
      },
      businesses: businesses.map(formatBusiness),
    });
  } catch (err: any) {
    console.error('[Workspace GET Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load workspace from Supabase' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'login') {
      const identifier = String(body.emailOrUser || '').trim().toLowerCase();
      const password = String(body.password || '').trim();

      const { user: defaultUser, organization: defaultOrg, businesses: defaultBusinesses } =
        await ensureDefaultWorkspace();

      const isDefaultAlias =
        identifier === 'crosstech' ||
        identifier === 'admin' ||
        identifier === 'crosstech@synergy.io' ||
        identifier === 'crosstech@crosstech.io';

      if (isDefaultAlias && password === 'crosstech123') {
        return NextResponse.json({
          success: true,
          user: {
            id: defaultUser.id,
            fullName: defaultUser.fullName,
            email: defaultUser.email,
            role: 'super_admin',
          },
          organization: {
            id: defaultOrg.id,
            name: defaultOrg.name,
            slug: defaultOrg.slug,
          },
          businesses: defaultBusinesses.map(formatBusiness),
        });
      }

      const foundUser = await prisma.user.findUnique({
        where: { email: identifier },
        include: {
          memberships: {
            include: { organization: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!foundUser || !verifyPassword(password, foundUser.passwordHash)) {
        return NextResponse.json(
          { success: false, error: 'Invalid credentials.' },
          { status: 401 }
        );
      }

      const primaryMembership = foundUser.memberships[0];
      const org = primaryMembership?.organization || defaultOrg;
      const businesses = await prisma.business.findMany({
        where: { organizationId: org.id },
        orderBy: { createdAt: 'asc' },
      });

      return NextResponse.json({
        success: true,
        user: {
          id: foundUser.id,
          fullName: foundUser.fullName,
          email: foundUser.email,
          role: primaryMembership?.role || 'org_admin',
        },
        organization: {
          id: org.id,
          name: org.name,
          slug: org.slug,
        },
        businesses: businesses.map(formatBusiness),
      });
    }

    if (action === 'signup') {
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '').trim();
      const organizationName = String(body.organizationName || '').trim();
      const businessName = String(body.businessName || '').trim();
      const industry = String(body.industry || 'General Business').trim();

      if (!fullName || !email || !password || !organizationName || !businessName) {
        return NextResponse.json(
          { success: false, error: 'All workspace signup fields are required.' },
          { status: 400 }
        );
      }

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json(
          { success: false, error: 'An account with this email already exists.' },
          { status: 409 }
        );
      }

      const orgSlug = await generateUniqueOrgSlug(organizationName);
      const passwordHash = hashPassword(password);

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            fullName,
          },
        });

        const org = await tx.organization.create({
          data: {
            name: organizationName,
            slug: orgSlug,
            plan: 'pro',
            ownerId: user.id,
          },
        });

        await tx.membership.create({
          data: {
            userId: user.id,
            organizationId: org.id,
            role: 'super_admin',
          },
        });

        const bizSlug = await generateUniqueBusinessSlug(org.id, businessName);
        const biz = await tx.business.create({
          data: {
            organizationId: org.id,
            name: businessName,
            slug: bizSlug,
            description: `Primary workspace for ${organizationName}`,
            industry,
            timezone: 'UTC',
          },
        });

        await tx.businessMember.create({
          data: {
            userId: user.id,
            businessId: biz.id,
            role: 'business_admin',
          },
        });

        await tx.brandKit.create({
          data: {
            businessId: biz.id,
            brandName: businessName,
            tagline: '',
            primaryColor: '#1e1e1e',
            secondaryColor: '#f4f5f7',
            accentColor: '#1d4ed8',
            backgroundColor: '#ffffff',
            headingFont: 'Montserrat',
            bodyFont: 'Inter',
          },
        });

        return { user, org, biz };
      });

      return NextResponse.json({
        success: true,
        user: {
          id: created.user.id,
          fullName: created.user.fullName,
          email: created.user.email,
          role: 'super_admin',
        },
        organization: {
          id: created.org.id,
          name: created.org.name,
          slug: created.org.slug,
        },
        businesses: [formatBusiness(created.biz)],
      });
    }

    if (action === 'create_business') {
      const { user: defaultUser, organization: defaultOrg } = await ensureDefaultWorkspace();
      const orgId = String(body.organizationId || defaultOrg.id);
      const userId = String(body.userId || defaultUser.id);
      const name = String(body.name || '').trim();
      const industry = String(body.industry || 'General Business').trim();
      const description = String(body.description || '').trim();
      const timezone = String(body.timezone || 'UTC').trim();
      const id = body.id ? String(body.id) : undefined;

      if (!name) {
        return NextResponse.json(
          { success: false, error: 'Business name is required.' },
          { status: 400 }
        );
      }

      const org =
        (await prisma.organization.findUnique({ where: { id: orgId } })) || defaultOrg;
      const slug = await generateUniqueBusinessSlug(org.id, name);

      const biz = await prisma.business.create({
        data: {
          ...(id ? { id } : {}),
          organizationId: org.id,
          name,
          slug,
          description,
          industry,
          timezone,
        },
      });

      const validUser =
        (await prisma.user.findUnique({ where: { id: userId } })) || defaultUser;

      await prisma.businessMember.upsert({
        where: { userId_businessId: { userId: validUser.id, businessId: biz.id } },
        update: {},
        create: {
          userId: validUser.id,
          businessId: biz.id,
          role: 'business_admin',
        },
      });

      await ensureBrandKit(biz.id, biz.name);

      return NextResponse.json({
        success: true,
        business: formatBusiness(biz),
      });
    }

    if (action === 'migrate_local') {
      const { organization: defaultOrg, businesses } = await ensureDefaultWorkspace();
      const organizationId = String(body.organizationId || defaultOrg.id);
      const targetBizId = String(body.businessId || businesses[0].id);

      if (body.brandKit || body.customTemplates || body.authorProfile || body.personas) {
        await upsertBrandKitData(targetBizId, {
          brandKit: body.brandKit,
          customTemplates: body.customTemplates,
          authorProfile: body.authorProfile,
          personas: body.personas,
        });
      }

      if (body.socialCreds && typeof body.socialCreds === 'object') {
        await upsertSocialCredsForBusiness(targetBizId, body.socialCreds);
      }

      if (body.globalAiKeys && typeof body.globalAiKeys === 'object') {
        await upsertGlobalAiKeysForOrg(organizationId, body.globalAiKeys);
      }

      if (Array.isArray(body.scheduledPosts)) {
        for (const post of body.scheduledPosts) {
          if (post && post.id) {
            await upsertScheduledPostInSupabase({
              ...post,
              businessId: targetBizId,
            });
          }
        }
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    console.error('[Workspace POST Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Workspace action failed' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { organizationId, organizationName, businessId, businessUpdates } = body;
    const { organization: defaultOrg } = await ensureDefaultWorkspace();

    let updatedOrg = null;
    if (organizationId && organizationName && String(organizationName).trim()) {
      const targetOrgId =
        (await prisma.organization.findUnique({ where: { id: organizationId } }))?.id ||
        defaultOrg.id;
      updatedOrg = await prisma.organization.update({
        where: { id: targetOrgId },
        data: { name: String(organizationName).trim() },
      });
    }

    let updatedBiz = null;
    if (businessId && businessUpdates && typeof businessUpdates === 'object') {
      const exists = await prisma.business.findUnique({ where: { id: businessId } });
      if (exists) {
        updatedBiz = await prisma.business.update({
          where: { id: businessId },
          data: {
            ...(businessUpdates.name ? { name: String(businessUpdates.name).trim() } : {}),
            ...(businessUpdates.industry !== undefined
              ? { industry: String(businessUpdates.industry).trim() }
              : {}),
            ...(businessUpdates.description !== undefined
              ? { description: String(businessUpdates.description).trim() }
              : {}),
            ...(businessUpdates.timezone !== undefined
              ? { timezone: String(businessUpdates.timezone).trim() }
              : {}),
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      organization: updatedOrg
        ? { id: updatedOrg.id, name: updatedOrg.name, slug: updatedOrg.slug }
        : null,
      business: updatedBiz ? formatBusiness(updatedBiz) : null,
      actorId: DEFAULT_USER_ID,
    });
  } catch (err: any) {
    console.error('[Workspace PATCH Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update company settings' },
      { status: 500 }
    );
  }
}
