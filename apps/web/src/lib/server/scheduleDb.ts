import { prisma } from './prisma';
import {
  ensureSocialAccountForPlatform,
  resolveBusinessRecord,
  safeJsonParse,
} from './workspaceDb';
import { parsePublishRecords } from './socialPublisher';

export interface ScheduledPostRecordInput {
  id: string;
  businessId?: string;
  title?: string;
  caption?: string;
  slides?: string[];
  slidePaths?: string[];
  platforms?: string[];
  scheduledFor?: string;
  status?: string;
  runner?: string;
  error?: string;
  publishedAt?: string;
  createdAt?: string;
}

export async function upsertScheduledPostInSupabase(input: ScheduledPostRecordInput) {
  const business = await resolveBusinessRecord(input.businessId);
  const platforms = Array.isArray(input.platforms) && input.platforms.length > 0
    ? input.platforms
    : ['instagram'];
  const primaryPlatform = platforms[0] || 'instagram';
  const socialAccount = await ensureSocialAccountForPlatform(business.id, primaryPlatform);

  const scheduledDate = input.scheduledFor ? new Date(input.scheduledFor) : new Date();
  const validScheduledDate = Number.isNaN(scheduledDate.getTime()) ? new Date() : scheduledDate;
  const publishedDate =
    input.status === 'published'
      ? new Date(input.publishedAt || Date.now())
      : null;

  await prisma.content.upsert({
    where: { id: input.id },
    update: {
      title: input.title || 'Scheduled Multi-Slide Carousel',
      masterCopy: input.caption || '',
      targetPlatformsJson: JSON.stringify(platforms),
      status: input.status || 'scheduled',
      scheduledFor: validScheduledDate,
      publishedAt: publishedDate,
    },
    create: {
      id: input.id,
      businessId: business.id,
      title: input.title || 'Scheduled Multi-Slide Carousel',
      masterCopy: input.caption || '',
      targetPlatformsJson: JSON.stringify(platforms),
      status: input.status || 'scheduled',
      scheduledFor: validScheduledDate,
      publishedAt: publishedDate,
      createdByRole: input.runner || 'extension',
    },
  });

  if (Array.isArray(input.slides) && input.slides.length > 0) {
    await prisma.carouselSlide.deleteMany({ where: { contentId: input.id } });
    await prisma.carouselSlide.createMany({
      data: input.slides.map((slideUrl, idx) => ({
        contentId: input.id,
        slideNumber: idx + 1,
        headline: input.title || `Slide ${idx + 1}`,
        bodyText: input.caption || '',
        imageUrl: slideUrl,
      })),
    });
  }

  await prisma.scheduledPost.upsert({
    where: { idempotencyKey: input.id },
    update: {
      scheduledTime: validScheduledDate,
      status: input.status || 'scheduled',
      socialAccountId: socialAccount.id,
    },
    create: {
      contentId: input.id,
      socialAccountId: socialAccount.id,
      scheduledTime: validScheduledDate,
      idempotencyKey: input.id,
      status: input.status || 'scheduled',
    },
  });
}

export async function updateScheduledPostStatusInSupabase(
  id: string,
  updates: { status?: string; error?: string; publishedAt?: string }
) {
  const existing = await prisma.content.findUnique({ where: { id } });
  if (!existing) return null;

  const status = updates.status || existing.status;
  const publishedAt =
    status === 'published' ? new Date(updates.publishedAt || Date.now()) : existing.publishedAt;

  await prisma.content.update({
    where: { id },
    data: {
      status,
      publishedAt,
    },
  });

  const sp = await prisma.scheduledPost.findUnique({ where: { idempotencyKey: id } });
  if (sp) {
    await prisma.scheduledPost.update({
      where: { id: sp.id },
      data: {
        status,
        retryCount: status === 'failed' ? sp.retryCount + 1 : sp.retryCount,
      },
    });

    if (updates.error || status === 'published' || status === 'failed') {
      await prisma.publishingLog.create({
        data: {
          scheduledPostId: sp.id,
          attemptNumber: sp.retryCount + 1,
          statusCode: status === 'published' ? 200 : 500,
          errorMessage: updates.error || null,
          responseJson: JSON.stringify({ status }),
        },
      });
    }
  }

  return id;
}

export async function deleteScheduledPostFromSupabase(id: string) {
  await prisma.content.deleteMany({ where: { id } });
}

export async function getScheduledPostsFromSupabase(businessId?: string | null) {
  const contents = await prisma.content.findMany({
    where: businessId ? { businessId } : undefined,
    include: {
      carouselSlides: { orderBy: { slideNumber: 'asc' } },
      scheduledPosts: {
        include: {
          publishingLogs: { orderBy: { executedAt: 'asc' } },
        },
        take: 1,
      },
    },
    orderBy: { scheduledFor: 'asc' },
  });

  return contents.map((c) => {
    const slides = c.carouselSlides.map((s) => s.imageUrl).filter(Boolean) as string[];
    const sp = c.scheduledPosts[0];
    const allLogs = sp?.publishingLogs || [];
    const lastLog = allLogs[allLogs.length - 1];
    const platforms = safeJsonParse<string[]>(c.targetPlatformsJson, ['instagram']);
    const publishRecords = parsePublishRecords(allLogs);

    return {
      id: c.id,
      businessId: c.businessId,
      title: c.title,
      caption: c.masterCopy,
      slides,
      previewUrl: slides[0] || null,
      slideCount: slides.length,
      platforms,
      platform: platforms[0] || 'instagram',
      scheduledFor: (sp?.scheduledTime || c.scheduledFor || c.createdAt).toISOString(),
      status: sp?.status || c.status,
      runner: c.createdByRole || 'official_api',
      publishedAt: c.publishedAt ? c.publishedAt.toISOString() : undefined,
      error: lastLog?.errorMessage || undefined,
      publishRecords,
      createdAt: c.createdAt.toISOString(),
    };
  });
}
