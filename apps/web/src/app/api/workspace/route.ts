import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  getSessionFromRequest,
  slugifyText,
  SESSION_COOKIE_NAME,
} from '@/lib/server/crypto';
import {
  ensureDefaultWorkspace,
  ensureBrandKit,
  upsertBrandKitData,
  upsertSocialCredsForBusiness,
  upsertGlobalAiKeysForOrg,
  generateUniqueBusinessSlug,
  generateUniqueOrgSlug,
  setEncryptedUsernameForUser,
  findUserByLoginIdentifier,
  isUsernameTaken,
} from '@/lib/server/workspaceDb';
import { upsertScheduledPostInSupabase } from '@/lib/server/scheduleDb';

export const dynamic = 'force-dynamic';

function attachSessionCookie(res: NextResponse, userId: string, organizationId: string) {
  const token = signSessionToken({ userId, organizationId });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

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
    const session = getSessionFromRequest(req);

    // Strictly verify tenant identity (never fall back silently to CrossTech default workspace)
    const activeUserId = session?.userId || requestedUserId;
    if (!activeUserId) {
      return NextResponse.json(
        { success: false, authenticated: false, error: 'Authentication required.' },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: activeUserId },
      include: {
        memberships: {
          include: { organization: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!user || user.memberships.length === 0) {
      return NextResponse.json(
        { success: false, authenticated: false, error: 'Workspace membership not found.' },
        { status: 401 }
      );
    }

    const targetOrgId = session?.organizationId || requestedOrgId || user.memberships[0].organizationId;
    const membership = user.memberships.find((m: any) => m.organizationId === targetOrgId);

    if (!membership) {
      return NextResponse.json(
        { success: false, authenticated: false, error: 'Access denied to this organization workspace.' },
        { status: 403 }
      );
    }

    const organization = membership.organization;
    const businesses = await prisma.business.findMany({
      where: { organizationId: organization.id },
      orderBy: { createdAt: 'asc' },
    });

    const res = NextResponse.json({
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
        role: membership.role || 'org_admin',
      },
      businesses: businesses.map(formatBusiness),
    });

    if (!session) {
      attachSessionCookie(res, user.id, organization.id);
    }
    return res;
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

    if (action === 'logout') {
      const res = NextResponse.json({ success: true });
      res.cookies.set(SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      });
      return res;
    }

    if (action === 'login') {
      const identifier = String(body.emailOrUser || '').trim().toLowerCase();
      const password = String(body.password || '').trim();

      if (!identifier || !password) {
        return NextResponse.json(
          { success: false, error: 'Username/email and password are required.' },
          { status: 400 }
        );
      }

      let matched = await findUserByLoginIdentifier(identifier);
      if (!matched && (identifier === 'crosstech' || identifier === 'crosstech@crosstech.io')) {
        await ensureDefaultWorkspace();
        matched = await findUserByLoginIdentifier(identifier);
      }
      const foundUser = matched?.user;

      if (!foundUser || !verifyPassword(password, foundUser.passwordHash)) {
        return NextResponse.json(
          { success: false, error: 'Invalid username/email or password.' },
          { status: 401 }
        );
      }

      const primaryMembership = foundUser.memberships[0];
      if (!primaryMembership?.organization) {
        return NextResponse.json(
          { success: false, error: 'No workspace organization assigned to this account.' },
          { status: 403 }
        );
      }

      const org = primaryMembership.organization;
      const businesses = await prisma.business.findMany({
        where: { organizationId: org.id },
        orderBy: { createdAt: 'asc' },
      });

      const res = NextResponse.json({
        success: true,
        user: {
          id: foundUser.id,
          fullName: foundUser.fullName,
          email: foundUser.email,
          username: matched?.username || undefined,
          role: primaryMembership.role || 'org_admin',
        },
        organization: {
          id: org.id,
          name: org.name,
          slug: org.slug,
        },
        businesses: businesses.map(formatBusiness),
      });
      return attachSessionCookie(res, foundUser.id, org.id);
    }

    if (action === 'signup') {
      const fullName = String(body.fullName || '').trim();
      const username = String(body.username || '').trim().toLowerCase();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '').trim();
      const organizationName = String(body.organizationName || '').trim();
      const businessName = String(body.businessName || '').trim();
      const industry = String(body.industry || 'General Business').trim();

      if (!fullName || !username || !email || !password || !organizationName || !businessName) {
        return NextResponse.json(
          { success: false, error: 'Full name, username, email, password, and workspace details are required.' },
          { status: 400 }
        );
      }

      if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Username must be 3-32 characters (letters, numbers, ".", "_", or "-").',
          },
          { status: 400 }
        );
      }

      const existingEmail = await prisma.user.findUnique({ where: { email } });
      if (existingEmail) {
        return NextResponse.json(
          { success: false, error: 'An account with this email already exists.' },
          { status: 409 }
        );
      }

      if (await isUsernameTaken(username)) {
        return NextResponse.json(
          { success: false, error: 'That username is already taken. Please choose another.' },
          { status: 409 }
        );
      }

      const orgSlug = await generateUniqueOrgSlug(organizationName);
      const bizSlug = slugifyText(businessName);
      const passwordHash = hashPassword(password);

      const created = await prisma.$transaction(
        async (tx: any) => {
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

          await Promise.all([
            tx.membership.create({
              data: {
                userId: user.id,
                organizationId: org.id,
                role: 'super_admin',
              },
            }),
            tx.businessMember.create({
              data: {
                userId: user.id,
                businessId: biz.id,
                role: 'business_admin',
              },
            }),
            tx.brandKit.create({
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
            }),
          ]);

          return { user, org, biz };
        },
        { maxWait: 10000, timeout: 30000 }
      );

      // Store encrypted + HMAC-hashed username in Supabase User record
      await setEncryptedUsernameForUser(created.user.id, username);

      const res = NextResponse.json({
        success: true,
        user: {
          id: created.user.id,
          fullName: created.user.fullName,
          email: created.user.email,
          username,
          role: 'super_admin',
        },
        organization: {
          id: created.org.id,
          name: created.org.name,
          slug: created.org.slug,
        },
        businesses: [formatBusiness(created.biz)],
      });
      return attachSessionCookie(res, created.user.id, created.org.id);
    }

    if (action === 'create_business') {
      const session = getSessionFromRequest(req);
      const orgId = String(session?.organizationId || body.organizationId || '');
      const userId = String(session?.userId || body.userId || '');
      const name = String(body.name || '').trim();
      const industry = String(body.industry || 'General Business').trim();
      const description = String(body.description || '').trim();
      const timezone = String(body.timezone || 'UTC').trim();
      const id = body.id ? String(body.id) : undefined;

      if (!name || !orgId || !userId) {
        return NextResponse.json(
          { success: false, error: 'Business name and active workspace organization are required.' },
          { status: 400 }
        );
      }

      const membership = await prisma.membership.findUnique({
        where: { userId_organizationId: { userId, organizationId: orgId } },
        include: { organization: true, user: true },
      });
      if (!membership) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized to create business in this organization.' },
          { status: 403 }
        );
      }

      const org = membership.organization;
      const validUser = membership.user;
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
      const session = getSessionFromRequest(req);
      const organizationId = String(session?.organizationId || body.organizationId || '');
      const targetBizId = String(body.businessId || '');

      if (!organizationId || !targetBizId) {
        return NextResponse.json({ success: false, error: 'Missing workspace identifiers.' }, { status: 400 });
      }

      const targetBiz = await prisma.business.findUnique({ where: { id: targetBizId } });
      if (!targetBiz || targetBiz.organizationId !== organizationId) {
        return NextResponse.json(
          { success: false, error: 'Target business does not belong to your organization.' },
          { status: 403 }
        );
      }

      if (body.brandKit || body.customTemplates || body.authorProfile || body.personas) {
        await upsertBrandKitData(targetBiz.id, {
          brandKit: body.brandKit,
          customTemplates: body.customTemplates,
          authorProfile: body.authorProfile,
          personas: body.personas,
        });
      }

      if (body.socialCreds && typeof body.socialCreds === 'object') {
        await upsertSocialCredsForBusiness(targetBiz.id, body.socialCreds);
      }

      if (body.globalAiKeys && typeof body.globalAiKeys === 'object') {
        await upsertGlobalAiKeysForOrg(organizationId, body.globalAiKeys);
      }

      if (Array.isArray(body.scheduledPosts)) {
        for (const post of body.scheduledPosts) {
          if (post && post.id) {
            await upsertScheduledPostInSupabase({
              ...post,
              businessId: targetBiz.id,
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
    const session = getSessionFromRequest(req);
    const activeOrgId = session?.organizationId || organizationId;

    let updatedOrg = null;
    if (activeOrgId && organizationName && String(organizationName).trim()) {
      if (session && organizationId && organizationId !== session.organizationId) {
        return NextResponse.json({ success: false, error: 'Cross-tenant update forbidden.' }, { status: 403 });
      }
      const existingOrg = await prisma.organization.findUnique({ where: { id: activeOrgId } });
      if (existingOrg) {
        updatedOrg = await prisma.organization.update({
          where: { id: existingOrg.id },
          data: { name: String(organizationName).trim() },
        });
      }
    }

    let updatedBiz = null;
    if (businessId && businessUpdates && typeof businessUpdates === 'object') {
      const exists = await prisma.business.findUnique({ where: { id: businessId } });
      if (exists) {
        if (session && exists.organizationId !== session.organizationId) {
          return NextResponse.json({ success: false, error: 'Cross-tenant update forbidden.' }, { status: 403 });
        }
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
      actorId: session?.userId || null,
    });
  } catch (err: any) {
    console.error('[Workspace PATCH Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update company settings' },
      { status: 500 }
    );
  }
}
