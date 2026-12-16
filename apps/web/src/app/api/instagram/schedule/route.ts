import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import {
  getScheduledPosts,
  addScheduledPost,
  removeScheduledPost,
  updateScheduledPost,
} from '../../../../../../../scripts/instagram-engine.mjs';
import {
  upsertScheduledPostInSupabase,
  updateScheduledPostStatusInSupabase,
  deleteScheduledPostFromSupabase,
  getScheduledPostsFromSupabase,
} from '@/lib/server/scheduleDb';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const businessId = searchParams.get('businessId');

    const diskPosts = getScheduledPosts();
    const dbPosts = await getScheduledPostsFromSupabase(businessId);
    const dbMap = new Map<string, any>(dbPosts.map((p: any) => [p.id, p]));

    // Backfill any local disk scheduled posts missing from Supabase, or sync newer runner statuses
    for (const dp of diskPosts) {
      if (!dp?.id) continue;
      if (businessId && dp.businessId && dp.businessId !== businessId) continue;

      const existingDb = dbMap.get(dp.id);
      if (!existingDb) {
        await upsertScheduledPostInSupabase({
          ...dp,
          businessId: dp.businessId || businessId || undefined,
        }).catch(() => {});
      } else if (dp.status && dp.status !== existingDb.status && dp.status !== 'scheduled') {
        await updateScheduledPostStatusInSupabase(dp.id, {
          status: dp.status,
          error: dp.error,
          publishedAt: dp.publishedAt,
        }).catch(() => {});
      }
    }

    const refreshedDbPosts = await getScheduledPostsFromSupabase(businessId);
    const mergedMap = new Map<string, any>();
    for (const dp of diskPosts) {
      if (!dp?.id) continue;
      if (businessId && dp.businessId && dp.businessId !== businessId) continue;
      mergedMap.set(dp.id, dp);
    }
    for (const sp of refreshedDbPosts) {
      const diskItem = mergedMap.get(sp.id);
      mergedMap.set(sp.id, {
        ...diskItem,
        ...sp,
        slides: sp.slides.length > 0 ? sp.slides : diskItem?.slides || [],
        previewUrl: sp.previewUrl || diskItem?.previewUrl || null,
      });
    }

    const posts = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime()
    );

    return NextResponse.json({ success: true, posts });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to retrieve scheduled posts' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      id,
      businessId,
      title,
      slides = [],
      caption = '',
      scheduledFor,
      platforms = ['instagram'],
      status = 'scheduled',
      runner = 'extension',
    } = body;

    if (!slides || slides.length === 0) {
      return NextResponse.json(
        { success: false, error: 'At least one slide image is required to schedule a post.' },
        { status: 400 }
      );
    }

    if (!scheduledFor) {
      return NextResponse.json(
        { success: false, error: 'A scheduled date and time is required.' },
        { status: 400 }
      );
    }

    const postId = id || `sched-ig-${Date.now()}`;
    const isCloud = Boolean(
      process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
    );

    // Save slides to persistent scheduled uploads directory when running locally
    const slidePaths: string[] = [];
    try {
      const baseStorage = isCloud
        ? path.join('/tmp', 'storage', 'instagram', 'scheduled', postId)
        : path.resolve(process.cwd(), 'storage', 'instagram', 'scheduled', postId);

      fs.mkdirSync(baseStorage, { recursive: true });

      slides.forEach((dataUrl: string, idx: number) => {
        const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        const filePath = path.join(baseStorage, `slide_${idx + 1}.png`);
        fs.writeFileSync(filePath, buffer);
        slidePaths.push(filePath);
      });
    } catch {
      // Non-fatal if local filesystem isn't writable
    }

    const newPost = {
      id: postId,
      businessId: businessId || 'biz-crosstech',
      title: title || 'Scheduled Multi-Slide Carousel',
      slides,
      slidePaths,
      caption,
      scheduledFor,
      status: status as 'scheduled' | 'publishing' | 'published' | 'failed',
      runner,
      platform: platforms[0] || 'instagram',
      platforms,
      createdAt: new Date().toISOString(),
    };

    if (platforms.includes('instagram')) {
      addScheduledPost(newPost);
    }

    await upsertScheduledPostInSupabase({
      ...newPost,
      businessId: businessId || 'biz-crosstech',
    });

    return NextResponse.json({
      success: true,
      post: newPost,
      message: `Post successfully scheduled for ${new Date(scheduledFor).toLocaleString()}!`,
    });
  } catch (err: any) {
    console.error('[Schedule API Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to schedule post' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Post ID is required' }, { status: 400 });
    }

    removeScheduledPost(id);
    await deleteScheduledPostFromSupabase(id);
    return NextResponse.json({ success: true, message: `Scheduled post ${id} removed.` });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to remove scheduled post' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, status, error } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Post ID is required' }, { status: 400 });
    }

    const publishedAt = status === 'published' ? new Date().toISOString() : undefined;
    const updated = updateScheduledPost(id, {
      status,
      error: error || undefined,
      publishedAt,
    });

    await updateScheduledPostStatusInSupabase(id, {
      status,
      error,
      publishedAt,
    });

    return NextResponse.json({ success: true, post: updated || { id, status, publishedAt } });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update scheduled post' },
      { status: 500 }
    );
  }
}
