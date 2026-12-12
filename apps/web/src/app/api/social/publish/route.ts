import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import {
  publishCarouselDirect,
  deleteExternalPlatformPost,
  parsePublishRecords,
  PublishPlatform,
} from '@/lib/server/socialPublisher';
import {
  upsertScheduledPostInSupabase,
  deleteScheduledPostFromSupabase,
} from '@/lib/server/scheduleDb';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      id,
      businessId,
      title,
      slides = [],
      caption = '',
      textPost,
      platforms = ['instagram'],
      platformFormats,
      dropMediaAfterPublish = false,
      scheduledFor,
    } = body;

    const cleanSlides = Array.isArray(slides) ? slides.filter(Boolean) : [];
    const targetPlatforms = (Array.isArray(platforms) ? platforms : ['instagram']).filter(Boolean) as PublishPlatform[];
    if (cleanSlides.length === 0 && !String(caption || textPost || '').trim()) {
      return NextResponse.json(
        { success: false, error: 'Provide either post copy or at least one image slide.' },
        { status: 400 }
      );
    }
    if (targetPlatforms.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Select at least one social profile to publish to.' },
        { status: 400 }
      );
    }

    const postId = id || `post-${Date.now()}`;
    const postTitle = title || 'Carousel Post';

    // Ensure baseline Content + ScheduledPost exist before publishing & logging
    await upsertScheduledPostInSupabase({
      id: postId,
      businessId,
      title: postTitle,
      caption,
      slides: dropMediaAfterPublish ? [] : cleanSlides,
      platforms: targetPlatforms,
      scheduledFor: scheduledFor || new Date().toISOString(),
      status: 'publishing',
      runner: 'official_api',
    });

    const outcome = await publishCarouselDirect({
      businessId,
      postId,
      title: postTitle,
      caption,
      textPost,
      slides: cleanSlides,
      platforms: targetPlatforms,
      platformFormats,
      dropMediaAfterPublish: Boolean(dropMediaAfterPublish),
    });

    // Replace inline data-URLs with public Storage URLs in CarouselSlide rows (unless dropped)
    if (outcome.publicSlideUrls.length > 0 && !dropMediaAfterPublish) {
      await prisma.carouselSlide.deleteMany({ where: { contentId: postId } });
      await prisma.carouselSlide.createMany({
        data: outcome.publicSlideUrls.map((url, idx) => ({
          contentId: postId,
          slideNumber: idx + 1,
          headline: postTitle,
          bodyText: caption,
          imageUrl: url,
        })),
      });
    }

    const anySuccess = outcome.results.some((r) => r.success);

    return NextResponse.json(
      {
        success: anySuccess,
        postId,
        status: outcome.overallStatus,
        publicSlideUrls: outcome.publicSlideUrls,
        mediaDroppedFromSupabase: Boolean(outcome.mediaDroppedFromSupabase),
        results: outcome.results,
        error: anySuccess
          ? undefined
          : outcome.results.map((r) => `${r.platform}: ${r.error}`).join(' | '),
      },
      { status: anySuccess ? 200 : 400 }
    );
  } catch (err: any) {
    console.error('[Social Publish API Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to publish carousel via API' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const businessId = searchParams.get('businessId') || undefined;
    const deleteFromPlatforms = searchParams.get('deleteFromPlatforms') === 'true';

    if (!id) {
      return NextResponse.json({ success: false, error: 'Post ID is required.' }, { status: 400 });
    }

    const sp = await prisma.scheduledPost.findUnique({
      where: { idempotencyKey: id },
      include: { publishingLogs: true, content: true },
    });

    const remoteResults: Array<{ platform: string; externalPostId: string; success: boolean; error?: string }> = [];

    if (deleteFromPlatforms && sp) {
      const records = parsePublishRecords(sp.publishingLogs);
      for (const rec of records) {
        if (rec.success && rec.externalPostId) {
          const del = await deleteExternalPlatformPost({
            businessId: sp.content?.businessId || businessId,
            platform: rec.platform,
            externalPostId: rec.externalPostId,
          });
          remoteResults.push({
            platform: rec.platform,
            externalPostId: rec.externalPostId,
            ...del,
          });
        }
      }
    }

    await deleteScheduledPostFromSupabase(id);

    return NextResponse.json({
      success: true,
      id,
      remoteResults,
    });
  } catch (err: any) {
    console.error('[Social Publish DELETE Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete post record' },
      { status: 500 }
    );
  }
}
