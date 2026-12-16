import { NextResponse } from 'next/server';
import {
  getSocialCredsForBusiness,
  resolveBusinessRecord,
  verifyBusinessTenantAccess,
} from '@/lib/server/workspaceDb';

export const dynamic = 'force-dynamic';

type SocialPlatform = 'instagram' | 'threads' | 'facebook' | 'x';

interface PostMetricItem {
  id: string;
  caption: string;
  timestamp: string;
  permalink?: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedBizId = searchParams.get('businessId');
    const requestedPlatform = searchParams.get('platform') as SocialPlatform | null;

    const business = await resolveBusinessRecord(requestedBizId);
    const tenantCheck = await verifyBusinessTenantAccess(req, business.id);
    if (!tenantCheck.allowed) {
      return NextResponse.json(
        { success: false, error: tenantCheck.reason || 'Access denied.' },
        { status: tenantCheck.status || 403 }
      );
    }

    const creds = await getSocialCredsForBusiness(business.id);

    const connectedPlatforms: Array<{ id: SocialPlatform; label: string; connected: boolean }> = [
      {
        id: 'instagram',
        label: 'Instagram',
        connected: Boolean(creds.instagram?.accessToken),
      },
      {
        id: 'threads',
        label: 'Threads',
        connected: Boolean(creds.threads?.accessToken),
      },
      {
        id: 'facebook',
        label: 'Facebook',
        connected: Boolean(creds.facebook?.accessToken),
      },
      {
        id: 'x',
        label: 'X (Twitter)',
        connected: Boolean(
          creds.x?.accessToken || (creds.x?.apiKey && creds.x?.accessTokenSecret)
        ),
      },
    ];

    const activePlatform: SocialPlatform =
      requestedPlatform && connectedPlatforms.some((p) => p.id === requestedPlatform && p.connected)
        ? requestedPlatform
        : connectedPlatforms.find((p) => p.connected)?.id || 'instagram';

    const activeCred = creds[activePlatform];
    if (!activeCred?.accessToken) {
      return NextResponse.json({
        success: true,
        connectedPlatforms,
        activePlatform,
        profile: null,
        summary: { views: 0, likes: 0, comments: 0, shares: 0, followers: 0, postsCount: 0 },
        posts: [],
        error: `No ${activePlatform} credentials connected yet. Connect it in Integrations.`,
      });
    }

    let profile: { name: string; username?: string; followers?: number } | null = null;
    const posts: PostMetricItem[] = [];
    let totalViews = 0;
    let totalLikes = 0;
    let totalComments = 0;
    let totalShares = 0;
    let apiError: string | null = null;

    if (activePlatform === 'instagram') {
      const token = activeCred.accessToken;
      const igId = activeCred.igUserId || activeCred.accountId || 'me';
      const profRes = await fetch(
        `https://graph.facebook.com/v20.0/${igId}?fields=id,username,name,followers_count,media_count&access_token=${encodeURIComponent(token)}`
      );
      const profData = await profRes.json();
      if (!profRes.ok || profData.error) {
        apiError = profData.error?.message || `Instagram API error (${profRes.status})`;
      } else {
        profile = {
          name: profData.name || profData.username || 'Instagram',
          username: profData.username ? `@${profData.username}` : undefined,
          followers: Number(profData.followers_count || 0),
        };
        const mediaRes = await fetch(
          `https://graph.facebook.com/v20.0/${profData.id}/media?fields=id,caption,media_type,media_product_type,timestamp,like_count,comments_count,permalink&limit=15&access_token=${encodeURIComponent(token)}`
        );
        const mediaData = await mediaRes.json();
        if (mediaRes.ok && Array.isArray(mediaData.data)) {
          const enrichedIg = await Promise.all(
            mediaData.data.map(async (m: any) => {
              const likes = Number(m.like_count || 0);
              const comments = Number(m.comments_count || 0);
              let views = 0;
              try {
                if (m.media_product_type === 'REELS' || m.media_type === 'VIDEO') {
                  const vRes = await fetch(
                    `https://graph.facebook.com/v20.0/${m.id}/insights?metric=views&access_token=${encodeURIComponent(token)}`
                  );
                  const vData = await vRes.json();
                  if (vRes.ok && Array.isArray(vData.data) && vData.data.length > 0) {
                    views = Number(vData.data[0]?.values?.[0]?.value ?? 0);
                  } else {
                    const pRes = await fetch(
                      `https://graph.facebook.com/v20.0/${m.id}/insights?metric=plays&access_token=${encodeURIComponent(token)}`
                    );
                    const pData = await pRes.json();
                    if (pRes.ok && Array.isArray(pData.data) && pData.data.length > 0) {
                      views = Number(pData.data[0]?.values?.[0]?.value ?? 0);
                    } else if (!apiError && (vData.error?.message || pData.error?.message)) {
                      apiError = `Instagram Insights: ${vData.error?.message || pData.error?.message}`;
                    }
                  }
                }
              } catch {}
              return {
                id: m.id,
                caption: (m.caption || 'Instagram Post').slice(0, 140),
                timestamp: m.timestamp || '',
                permalink: m.permalink,
                views,
                likes,
                comments,
                shares: 0,
              };
            })
          );
          for (const item of enrichedIg) {
            totalViews += item.views;
            totalLikes += item.likes;
            totalComments += item.comments;
            posts.push(item);
          }
        }
      }
    } else if (activePlatform === 'threads') {
      const token = activeCred.accessToken;
      const profRes = await fetch(
        `https://graph.threads.net/v1.0/me?fields=id,username,name&access_token=${encodeURIComponent(token)}`
      );
      const profData = await profRes.json();
      if (!profRes.ok || profData.error) {
        apiError = profData.error?.message || `Threads API error (${profRes.status})`;
      } else {
        profile = {
          name: profData.name || profData.username || 'Threads',
          username: profData.username ? `@${profData.username}` : undefined,
        };
        const listRes = await fetch(
          `https://graph.threads.net/v1.0/me/threads?fields=id,text,timestamp,permalink&limit=8&access_token=${encodeURIComponent(token)}`
        );
        const listData = await listRes.json();
        if (listRes.ok && Array.isArray(listData.data)) {
          const enriched = await Promise.all(
            listData.data.map(async (t: any) => {
              let views = 0;
              let likes = 0;
              let comments = 0;
              let shares = 0;
              try {
                const insRes = await fetch(
                  `https://graph.threads.net/v1.0/${t.id}/insights?metric=views,likes,replies,reposts,quotes&access_token=${encodeURIComponent(token)}`
                );
                const insData = await insRes.json();
                if (insRes.ok && Array.isArray(insData.data)) {
                  for (const metric of insData.data) {
                    const val = Number(metric.values?.[0]?.value || 0);
                    if (metric.name === 'views') views = val;
                    if (metric.name === 'likes') likes = val;
                    if (metric.name === 'replies') comments = val;
                    if (metric.name === 'reposts' || metric.name === 'quotes') shares += val;
                  }
                }
              } catch {}
              return {
                id: t.id,
                caption: (t.text || 'Threads Post').slice(0, 140),
                timestamp: t.timestamp || '',
                permalink: t.permalink,
                views,
                likes,
                comments,
                shares,
              };
            })
          );
          for (const item of enriched) {
            totalViews += item.views;
            totalLikes += item.likes;
            totalComments += item.comments;
            totalShares += item.shares;
            posts.push(item);
          }
        }
      }
    } else if (activePlatform === 'facebook') {
      const token = activeCred.accessToken;
      const pageId = activeCred.pageId || activeCred.accountId || 'me';
      const profRes = await fetch(
        `https://graph.facebook.com/v20.0/${pageId}?fields=id,name,followers_count,fan_count&access_token=${encodeURIComponent(token)}`
      );
      const profData = await profRes.json();
      if (!profRes.ok || profData.error) {
        apiError = profData.error?.message || `Facebook API error (${profRes.status})`;
      } else {
        profile = {
          name: profData.name || 'Facebook Page',
          followers: Number(profData.followers_count || profData.fan_count || 0),
        };
        const feedRes = await fetch(
          `https://graph.facebook.com/v20.0/${profData.id}/posts?fields=id,message,created_time,permalink_url,shares,likes.summary(true),comments.summary(true)&limit=10&access_token=${encodeURIComponent(token)}`
        );
        const feedData = await feedRes.json();
        if (feedRes.ok && Array.isArray(feedData.data)) {
          for (const p of feedData.data) {
            const likes = Number(p.likes?.summary?.total_count || 0);
            const comments = Number(p.comments?.summary?.total_count || 0);
            const shares = Number(p.shares?.count || 0);
            totalLikes += likes;
            totalComments += comments;
            totalShares += shares;
            posts.push({
              id: p.id,
              caption: (p.message || 'Facebook Post').slice(0, 140),
              timestamp: p.created_time || '',
              permalink: p.permalink_url,
              views: 0,
              likes,
              comments,
              shares,
            });
          }
        }
      }
    } else if (activePlatform === 'x') {
      apiError = 'X (Twitter) live post metrics require active X API credits.';
    }

    return NextResponse.json({
      success: true,
      connectedPlatforms,
      activePlatform,
      profile,
      summary: {
        views: totalViews,
        likes: totalLikes,
        comments: totalComments,
        shares: totalShares,
        followers: profile?.followers || 0,
        postsCount: posts.length,
      },
      posts,
      error: apiError,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load social analytics.' },
      { status: 500 }
    );
  }
}
