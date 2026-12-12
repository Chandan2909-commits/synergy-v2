import { NextResponse } from 'next/server';
import { getSocialCredsForBusiness, resolveBusinessRecord } from '@/lib/server/workspaceDb';
import { uploadSlidesToSupabaseStorage } from '@/lib/server/socialPublisher';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function safeJson(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const businessId = searchParams.get('businessId');
    const business = await resolveBusinessRecord(businessId);
    const credsMap = await getSocialCredsForBusiness(business.id);
    const accessToken = String(credsMap?.canva?.accessToken || '').trim();

    if (!accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: 'Canva Access Token is not configured. Add it under Social Integrations.',
        },
        { status: 400 }
      );
    }

    const res = await fetch('https://api.canva.com/rest/v1/designs?limit=25', {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    const data = await safeJson(res);
    if (!res.ok) {
      return NextResponse.json(
        {
          success: false,
          error: data?.message || `Canva API returned HTTP ${res.status}`,
        },
        { status: 400 }
      );
    }

    const designs = (data?.items || []).map((item: any) => ({
      id: item.id,
      title: item.title || 'Untitled Canva Design',
      thumbnailUrl: item.thumbnail?.url || null,
      editUrl: item.urls?.edit_url || null,
      viewUrl: item.urls?.view_url || null,
      updatedAt: item.updated_at,
    }));

    return NextResponse.json({ success: true, designs });
  } catch (err: any) {
    console.error('[Canva Designs GET Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch Canva designs' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { businessId, designId, title } = body;
    if (!designId) {
      return NextResponse.json({ success: false, error: 'Design ID is required.' }, { status: 400 });
    }

    const business = await resolveBusinessRecord(businessId);
    const credsMap = await getSocialCredsForBusiness(business.id);
    const accessToken = String(credsMap?.canva?.accessToken || '').trim();

    if (!accessToken) {
      return NextResponse.json(
        { success: false, error: 'Canva Access Token is missing.' },
        { status: 400 }
      );
    }

    // 1. Start Canva JPG export job (exports each page as downloadable JPG URLs)
    const exportRes = await fetch('https://api.canva.com/rest/v1/exports', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        design_id: designId,
        format: {
          type: 'jpg',
          quality: 92,
        },
      }),
    });
    const exportData = await safeJson(exportRes);
    const jobId = exportData?.job?.id;
    if (!exportRes.ok || !jobId) {
      return NextResponse.json(
        {
          success: false,
          error: exportData?.message || `Failed to start Canva export (HTTP ${exportRes.status})`,
        },
        { status: 400 }
      );
    }

    // 2. Poll Canva export job until success
    let downloadUrls: string[] = [];
    for (let i = 0; i < 15; i++) {
      await new Promise((r) => setTimeout(r, 1200));
      const pollRes = await fetch(`https://api.canva.com/rest/v1/exports/${encodeURIComponent(jobId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const pollData = await safeJson(pollRes);
      const status = pollData?.job?.status;
      if (status === 'success' && Array.isArray(pollData?.job?.urls)) {
        downloadUrls = pollData.job.urls;
        break;
      }
      if (status === 'failed') {
        throw new Error(pollData?.job?.error?.message || 'Canva export job failed.');
      }
    }

    if (downloadUrls.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Canva export timed out or produced no image files.' },
        { status: 500 }
      );
    }

    // 3. Fetch exported images and persist in Supabase Storage carousel-media bucket
    const dataUrls: string[] = [];
    for (const dlUrl of downloadUrls.slice(0, 10)) {
      const imgRes = await fetch(dlUrl);
      if (!imgRes.ok) continue;
      const buf = Buffer.from(await imgRes.arrayBuffer());
      dataUrls.push(`data:image/jpeg;base64,${buf.toString('base64')}`);
    }

    const importPostId = `canva-${Date.now()}`;
    const publicSlideUrls = await uploadSlidesToSupabaseStorage(
      business.id,
      importPostId,
      dataUrls
    );

    return NextResponse.json({
      success: true,
      postId: importPostId,
      title: title || 'Imported Canva Carousel',
      slides: publicSlideUrls,
    });
  } catch (err: any) {
    console.error('[Canva Export POST Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to export Canva design' },
      { status: 500 }
    );
  }
}
