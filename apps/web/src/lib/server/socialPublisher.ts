import { prisma } from './prisma';
import { getSocialCredsForBusiness, resolveBusinessRecord, safeJsonParse } from './workspaceDb';

export type PublishPlatform = 'instagram' | 'facebook' | 'threads' | 'linkedin' | 'x';

export interface PlatformPublishResult {
  platform: PublishPlatform;
  success: boolean;
  externalPostId?: string;
  permalink?: string;
  error?: string;
  accountName?: string;
  publishedAt?: string;
}

const BUCKET_NAME = 'carousel-media';

function getSupabaseConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return { url, key };
}

async function ensurePublicStorageBucket(): Promise<void> {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) {
    throw new Error('Supabase Storage URL or Service Role Key is not configured.');
  }

  const listRes = await fetch(`${url}/storage/v1/bucket/${BUCKET_NAME}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (listRes.ok) return;

  const createRes = await fetch(`${url}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: BUCKET_NAME,
      name: BUCKET_NAME,
      public: true,
    }),
  });

  if (!createRes.ok && createRes.status !== 409) {
    const errText = await createRes.text();
    throw new Error(`Failed to initialize Supabase Storage bucket: ${errText}`);
  }
}

/**
 * Uploads base64 data-URL slides to Supabase Storage `carousel-media` public bucket
 * and returns public HTTPS URLs required by Instagram, Threads, and Facebook APIs.
 */
export async function uploadSlidesToSupabaseStorage(
  businessId: string,
  postId: string,
  slides: string[]
): Promise<string[]> {
  const alreadyPublic = slides.every((s) => /^https?:\/\//i.test(s));
  if (alreadyPublic) return slides;

  await ensurePublicStorageBucket();
  const { url, key } = getSupabaseConfig();
  const publicUrls: string[] = [];

  for (let i = 0; i < slides.length; i++) {
    const item = slides[i];
    if (/^https?:\/\//i.test(item)) {
      publicUrls.push(item);
      continue;
    }

    const match = item.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const base64Data = match ? match[2] : item.replace(/^data:image\/\w+;base64,/, '');
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const buffer = Buffer.from(base64Data, 'base64');
    const objectPath = `${businessId}/${postId}/slide-${i + 1}.${ext}`;

    const uploadRes = await fetch(`${url}/storage/v1/object/${BUCKET_NAME}/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': mimeType,
        'x-upsert': 'true',
      },
      body: buffer,
    });

    if (!uploadRes.ok) {
      const errTxt = await uploadRes.text();
      throw new Error(`Failed uploading slide ${i + 1} to Supabase Storage: ${errTxt}`);
    }

    const publicUrl = `${url}/storage/v1/object/public/${BUCKET_NAME}/${objectPath}`;
    publicUrls.push(publicUrl);

    await prisma.mediaAsset.create({
      data: {
        businessId,
        contentId: postId,
        url: publicUrl,
        fileType: mimeType,
        fileSize: buffer.byteLength,
      },
    }).catch(() => {});
  }

  return publicUrls;
}

async function safeJson(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

async function waitForMetaContainer(
  baseUrl: string,
  containerId: string,
  accessToken: string,
  maxAttempts = 10
) {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(
      `${baseUrl}/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
    );
    const data = await safeJson(res);
    if (data?.status_code === 'FINISHED') return;
    if (data?.status_code === 'ERROR' || data?.status_code === 'EXPIRED') {
      throw new Error(`Media container failed (${data.status_code}: ${data.status || 'error'})`);
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
}

async function publishToInstagramApi(
  creds: Record<string, any>,
  imageUrls: string[],
  caption: string
): Promise<PlatformPublishResult> {
  const accessToken = String(creds.accessToken || '').trim();
  if (!accessToken) {
    return {
      platform: 'instagram',
      success: false,
      error: 'Instagram Access Token is missing. Configure it in Social Integrations.',
    };
  }

  const isIgLoginToken = accessToken.startsWith('IGAA');
  const graphBase = isIgLoginToken
    ? 'https://graph.instagram.com/v20.0'
    : 'https://graph.facebook.com/v20.0';

  let igUserId = String(creds.accountId || '').trim();
  let accountName = String(creds.accountName || '').trim();

  if (!igUserId) {
    if (isIgLoginToken) {
      const meRes = await fetch(
        `${graphBase}/me?fields=id,username&access_token=${encodeURIComponent(accessToken)}`
      );
      const meData = await safeJson(meRes);
      igUserId = meData?.id || '';
      accountName = accountName || meData?.username || '';
    } else {
      const pagesRes = await fetch(
        `${graphBase}/me/accounts?fields=name,instagram_business_account{id,username}&access_token=${encodeURIComponent(accessToken)}`
      );
      const pagesData = await safeJson(pagesRes);
      const pageWithIg = (pagesData?.data || []).find(
        (p: any) => p.instagram_business_account?.id
      );
      if (pageWithIg) {
        igUserId = pageWithIg.instagram_business_account.id;
        accountName =
          accountName || pageWithIg.instagram_business_account.username || pageWithIg.name;
      }
    }
  }

  if (!igUserId) {
    return {
      platform: 'instagram',
      success: false,
      error:
        'Instagram Business Account ID could not be resolved. Add it in Social Integrations.',
    };
  }

  let publishCreationId = '';

  if (imageUrls.length === 1) {
    const res = await fetch(`${graphBase}/${encodeURIComponent(igUserId)}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: imageUrls[0],
        caption,
        access_token: accessToken,
      }),
    });
    const data = await safeJson(res);
    if (!res.ok || data.error || !data.id) {
      return {
        platform: 'instagram',
        success: false,
        error: data?.error?.message || `Instagram container error (HTTP ${res.status})`,
      };
    }
    publishCreationId = data.id;
    await waitForMetaContainer(graphBase, publishCreationId, accessToken).catch(() => {});
  } else {
    const childIds: string[] = [];
    for (const imgUrl of imageUrls.slice(0, 10)) {
      const childRes = await fetch(`${graphBase}/${encodeURIComponent(igUserId)}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: imgUrl,
          is_carousel_item: true,
          access_token: accessToken,
        }),
      });
      const childData = await safeJson(childRes);
      if (!childRes.ok || childData.error || !childData.id) {
        return {
          platform: 'instagram',
          success: false,
          error:
            childData?.error?.message ||
            `Instagram carousel slide upload error (HTTP ${childRes.status})`,
        };
      }
      childIds.push(childData.id);
    }

    for (const cid of childIds) {
      await waitForMetaContainer(graphBase, cid, accessToken, 8).catch(() => {});
    }

    const parentRes = await fetch(`${graphBase}/${encodeURIComponent(igUserId)}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: 'CAROUSEL',
        children: childIds.join(','),
        caption,
        access_token: accessToken,
      }),
    });
    const parentData = await safeJson(parentRes);
    if (!parentRes.ok || parentData.error || !parentData.id) {
      return {
        platform: 'instagram',
        success: false,
        error:
          parentData?.error?.message ||
          `Instagram carousel container error (HTTP ${parentRes.status})`,
      };
    }
    publishCreationId = parentData.id;
    await waitForMetaContainer(graphBase, publishCreationId, accessToken, 10).catch(() => {});
  }

  const pubRes = await fetch(`${graphBase}/${encodeURIComponent(igUserId)}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      creation_id: publishCreationId,
      access_token: accessToken,
    }),
  });
  const pubData = await safeJson(pubRes);
  if (!pubRes.ok || pubData.error || !pubData.id) {
    return {
      platform: 'instagram',
      success: false,
      error: pubData?.error?.message || `Instagram publish error (HTTP ${pubRes.status})`,
    };
  }

  let permalink: string | undefined;
  try {
    const linkRes = await fetch(
      `${graphBase}/${encodeURIComponent(pubData.id)}?fields=permalink&access_token=${encodeURIComponent(accessToken)}`
    );
    const linkData = await safeJson(linkRes);
    if (linkData?.permalink) permalink = linkData.permalink;
  } catch {}

  return {
    platform: 'instagram',
    success: true,
    externalPostId: String(pubData.id),
    permalink,
    accountName: accountName || igUserId,
    publishedAt: new Date().toISOString(),
  };
}

async function publishToThreadsApi(
  creds: Record<string, any>,
  imageUrls: string[],
  caption: string
): Promise<PlatformPublishResult> {
  const accessToken = String(creds.accessToken || '').trim();
  if (!accessToken) {
    return { platform: 'threads', success: false, error: 'Threads Access Token is missing.' };
  }

  let userId = String(creds.accountId || '').trim();
  let username = String(creds.accountName || '').trim();
  if (!userId) {
    const meRes = await fetch(
      `https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(accessToken)}`
    );
    const meData = await safeJson(meRes);
    if (!meRes.ok || !meData?.id) {
      return {
        platform: 'threads',
        success: false,
        error: meData?.error?.message || 'Failed to resolve Threads user ID.',
      };
    }
    userId = meData.id;
    username = meData.username || username;
  }

  let creationId = '';
  if (imageUrls.length <= 1) {
    const res = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: imageUrls[0] ? 'IMAGE' : 'TEXT',
        ...(imageUrls[0] ? { image_url: imageUrls[0] } : {}),
        text: caption,
        access_token: accessToken,
      }),
    });
    const data = await safeJson(res);
    if (!res.ok || data.error || !data.id) {
      return {
        platform: 'threads',
        success: false,
        error: data?.error?.message || `Threads container error (HTTP ${res.status})`,
      };
    }
    creationId = data.id;
  } else {
    const childIds: string[] = [];
    for (const imgUrl of imageUrls.slice(0, 10)) {
      const childRes = await fetch(
        `https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            media_type: 'IMAGE',
            image_url: imgUrl,
            is_carousel_item: true,
            access_token: accessToken,
          }),
        }
      );
      const childData = await safeJson(childRes);
      if (!childRes.ok || childData.error || !childData.id) {
        return {
          platform: 'threads',
          success: false,
          error: childData?.error?.message || 'Threads carousel item error',
        };
      }
      childIds.push(childData.id);
    }

    await new Promise((r) => setTimeout(r, 1500));
    const parentRes = await fetch(
      `https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_type: 'CAROUSEL',
          children: childIds.join(','),
          text: caption,
          access_token: accessToken,
        }),
      }
    );
    const parentData = await safeJson(parentRes);
    if (!parentRes.ok || parentData.error || !parentData.id) {
      return {
        platform: 'threads',
        success: false,
        error: parentData?.error?.message || 'Threads carousel container error',
      };
    }
    creationId = parentData.id;
  }

  await new Promise((r) => setTimeout(r, 1500));
  const pubRes = await fetch(
    `https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads_publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: creationId,
        access_token: accessToken,
      }),
    }
  );
  const pubData = await safeJson(pubRes);
  if (!pubRes.ok || pubData.error || !pubData.id) {
    return {
      platform: 'threads',
      success: false,
      error: pubData?.error?.message || `Threads publish error (HTTP ${pubRes.status})`,
    };
  }

  return {
    platform: 'threads',
    success: true,
    externalPostId: String(pubData.id),
    accountName: username ? `@${username}` : userId,
    publishedAt: new Date().toISOString(),
  };
}

async function publishToFacebookApi(
  creds: Record<string, any>,
  imageUrls: string[],
  caption: string
): Promise<PlatformPublishResult> {
  const accessToken = String(creds.accessToken || '').trim();
  if (!accessToken) {
    return { platform: 'facebook', success: false, error: 'Facebook Access Token is missing.' };
  }

  let pageId = String(creds.accountId || '').trim();
  let pageToken = accessToken;
  let pageName = String(creds.accountName || '').trim();

  try {
    const pagesRes = await fetch(
      `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(accessToken)}`
    );
    const pagesData = await safeJson(pagesRes);
    if (pagesRes.ok && Array.isArray(pagesData?.data) && pagesData.data.length > 0) {
      const matched =
        (pageId && pagesData.data.find((p: any) => String(p.id) === pageId)) ||
        pagesData.data[0];
      pageId = String(matched.id);
      pageToken = String(matched.access_token || accessToken);
      pageName = String(matched.name || pageName || pageId);
    }
  } catch {}

  if (!pageId) {
    return {
      platform: 'facebook',
      success: false,
      error: 'Facebook Page ID is missing. Add it in Social Integrations.',
    };
  }

  const attachedMedia: Array<{ media_fbid: string }> = [];
  for (const url of imageUrls.slice(0, 10)) {
    const photoRes = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(pageId)}/photos`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          published: false,
          access_token: pageToken,
        }),
      }
    );
    const photoData = await safeJson(photoRes);
    if (photoRes.ok && photoData?.id) {
      attachedMedia.push({ media_fbid: photoData.id });
    }
  }

  const feedRes = await fetch(
    `https://graph.facebook.com/v20.0/${encodeURIComponent(pageId)}/feed`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: caption,
        ...(attachedMedia.length > 0 ? { attached_media: attachedMedia } : {}),
        access_token: pageToken,
      }),
    }
  );
  const feedData = await safeJson(feedRes);
  if (!feedRes.ok || feedData.error || !feedData.id) {
    return {
      platform: 'facebook',
      success: false,
      error: feedData?.error?.message || `Facebook publish error (HTTP ${feedRes.status})`,
    };
  }

  return {
    platform: 'facebook',
    success: true,
    externalPostId: String(feedData.id),
    accountName: pageName || pageId,
    publishedAt: new Date().toISOString(),
  };
}

async function publishToLinkedInApi(
  creds: Record<string, any>,
  caption: string
): Promise<PlatformPublishResult> {
  const accessToken = String(creds.accessToken || '').trim();
  if (!accessToken) {
    return { platform: 'linkedin', success: false, error: 'LinkedIn Access Token is missing.' };
  }

  let author = String(creds.orgUrn || creds.accountId || '').trim();
  if (!author) {
    const meRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const meData = await safeJson(meRes);
    if (meData?.sub) author = `urn:li:person:${meData.sub}`;
  }

  if (!author) {
    return {
      platform: 'linkedin',
      success: false,
      error: 'LinkedIn Author URN could not be resolved.',
    };
  }

  const res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      author,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: caption },
          shareMediaCategory: 'NONE',
        },
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    }),
  });
  const data = await safeJson(res);
  const createdId = res.headers.get('x-restli-id') || data?.id;
  if (!res.ok || !createdId) {
    return {
      platform: 'linkedin',
      success: false,
      error: data?.message || `LinkedIn publish error (HTTP ${res.status})`,
    };
  }

  return {
    platform: 'linkedin',
    success: true,
    externalPostId: String(createdId),
    accountName: creds.accountName || author,
    publishedAt: new Date().toISOString(),
  };
}

async function publishToXApi(
  creds: Record<string, any>,
  caption: string
): Promise<PlatformPublishResult> {
  const accessToken = String(creds.accessToken || '').trim();
  if (!accessToken) {
    return { platform: 'x', success: false, error: 'X Bearer/OAuth Access Token is missing.' };
  }

  const res = await fetch('https://api.twitter.com/2/tweets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text: caption.slice(0, 280) }),
  });
  const data = await safeJson(res);
  if (!res.ok || !data?.data?.id) {
    return {
      platform: 'x',
      success: false,
      error: data?.detail || data?.errors?.[0]?.message || `X publish error (HTTP ${res.status})`,
    };
  }

  return {
    platform: 'x',
    success: true,
    externalPostId: String(data.data.id),
    accountName: creds.accountName || 'X Account',
    publishedAt: new Date().toISOString(),
  };
}

export async function publishCarouselDirect(params: {
  businessId?: string;
  postId: string;
  title: string;
  caption: string;
  slides: string[];
  platforms: PublishPlatform[];
}): Promise<{
  publicSlideUrls: string[];
  results: PlatformPublishResult[];
  overallStatus: 'published' | 'failed';
}> {
  const business = await resolveBusinessRecord(params.businessId);
  const storedCreds = await getSocialCredsForBusiness(business.id);
  const publicSlideUrls = await uploadSlidesToSupabaseStorage(
    business.id,
    params.postId,
    params.slides
  );

  const results: PlatformPublishResult[] = [];
  for (const platform of params.platforms) {
    const creds = storedCreds[platform] || {};
    let res: PlatformPublishResult;

    switch (platform) {
      case 'instagram':
        res = await publishToInstagramApi(creds, publicSlideUrls, params.caption);
        break;
      case 'threads':
        res = await publishToThreadsApi(creds, publicSlideUrls, params.caption);
        break;
      case 'facebook':
        res = await publishToFacebookApi(creds, publicSlideUrls, params.caption);
        break;
      case 'linkedin':
        res = await publishToLinkedInApi(creds, params.caption);
        break;
      case 'x':
        res = await publishToXApi(creds, params.caption);
        break;
      default:
        res = { platform, success: false, error: `Unsupported platform: ${platform}` };
    }
    results.push(res);
  }

  const anySuccess = results.some((r) => r.success);
  const overallStatus: 'published' | 'failed' = anySuccess ? 'published' : 'failed';

  // Persist PublishingLog rows per platform in Supabase for future audit & deletion
  const sp = await prisma.scheduledPost.findUnique({
    where: { idempotencyKey: params.postId },
  });

  if (sp) {
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      await prisma.publishingLog.create({
        data: {
          scheduledPostId: sp.id,
          attemptNumber: sp.retryCount + 1,
          statusCode: r.success ? 200 : 400,
          externalPostId: r.externalPostId || null,
          errorMessage: r.error || null,
          responseJson: JSON.stringify(r),
        },
      });
    }

    await prisma.scheduledPost.update({
      where: { id: sp.id },
      data: { status: overallStatus },
    });
  }

  await prisma.content.updateMany({
    where: { id: params.postId },
    data: {
      status: overallStatus,
      ...(anySuccess ? { publishedAt: new Date() } : {}),
    },
  });

  return { publicSlideUrls, results, overallStatus };
}

export async function deleteExternalPlatformPost(params: {
  businessId?: string;
  platform: PublishPlatform;
  externalPostId: string;
}): Promise<{ success: boolean; error?: string }> {
  const business = await resolveBusinessRecord(params.businessId);
  const storedCreds = await getSocialCredsForBusiness(business.id);
  const creds = storedCreds[params.platform] || {};
  const accessToken = String(creds.accessToken || '').trim();

  if (!accessToken) {
    return { success: false, error: `No saved ${params.platform} Access Token found.` };
  }

  const postId = encodeURIComponent(params.externalPostId);

  if (params.platform === 'instagram') {
    const graphBase = accessToken.startsWith('IGAA')
      ? 'https://graph.instagram.com/v20.0'
      : 'https://graph.facebook.com/v20.0';
    const res = await fetch(`${graphBase}/${postId}?access_token=${encodeURIComponent(accessToken)}`, {
      method: 'DELETE',
    });
    const data = await safeJson(res);
    if (!res.ok || data.error) {
      return { success: false, error: data?.error?.message || `Delete failed (${res.status})` };
    }
    return { success: true };
  }

  if (params.platform === 'threads') {
    const res = await fetch(
      `https://graph.threads.net/v1.0/${postId}?access_token=${encodeURIComponent(accessToken)}`,
      { method: 'DELETE' }
    );
    const data = await safeJson(res);
    if (!res.ok || data.error) {
      return { success: false, error: data?.error?.message || `Delete failed (${res.status})` };
    }
    return { success: true };
  }

  if (params.platform === 'facebook') {
    let pageToken = accessToken;
    try {
      const pagesRes = await fetch(
        `https://graph.facebook.com/v20.0/me/accounts?fields=id,access_token&access_token=${encodeURIComponent(accessToken)}`
      );
      const pagesData = await safeJson(pagesRes);
      if (pagesRes.ok && Array.isArray(pagesData?.data) && pagesData.data.length > 0) {
        const matched =
          (creds.accountId &&
            pagesData.data.find((p: any) => String(p.id) === String(creds.accountId))) ||
          pagesData.data[0];
        pageToken = String(matched.access_token || accessToken);
      }
    } catch {}
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${postId}?access_token=${encodeURIComponent(pageToken)}`,
      { method: 'DELETE' }
    );
    const data = await safeJson(res);
    if (!res.ok || data.error) {
      return { success: false, error: data?.error?.message || `Delete failed (${res.status})` };
    }
    return { success: true };
  }

  if (params.platform === 'x') {
    const res = await fetch(`https://api.twitter.com/2/tweets/${postId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await safeJson(res);
    if (!res.ok || data?.data?.deleted === false) {
      return { success: false, error: data?.detail || `Delete failed (${res.status})` };
    }
    return { success: true };
  }

  if (params.platform === 'linkedin') {
    const res = await fetch(`https://api.linkedin.com/v2/ugcPosts/${postId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'X-Restli-Protocol-Version': '2.0.0',
      },
    });
    if (!res.ok) {
      const data = await safeJson(res);
      return { success: false, error: data?.message || `Delete failed (${res.status})` };
    }
    return { success: true };
  }

  return { success: false, error: `Unsupported platform: ${params.platform}` };
}

export function parsePublishRecords(logs: Array<{ responseJson: string | null }>) {
  const map = new Map<string, PlatformPublishResult>();
  for (const log of logs) {
    const parsed = safeJsonParse<PlatformPublishResult | null>(log.responseJson, null);
    if (parsed && parsed.platform) {
      map.set(parsed.platform, parsed);
    }
  }
  return Array.from(map.values());
}
