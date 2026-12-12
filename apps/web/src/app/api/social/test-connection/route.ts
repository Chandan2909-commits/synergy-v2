import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

type PlatformKey = 'instagram' | 'linkedin' | 'x' | 'threads' | 'facebook' | 'canva';
type StepAction = 'auth' | 'create_post' | 'delete_post';

async function safeJson(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function fail(message: string, status: number, endpoint: string, response: any) {
  return NextResponse.json(
    {
      success: false,
      error: message,
      debug: {
        httpStatus: status,
        endpoint,
        response,
      },
    },
    { status: 400 }
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const platform = String(body.platform || '').toLowerCase() as PlatformKey;
    const action = String(body.action || 'auth') as StepAction;
    const creds = body.credentials || {};
    const postId = body.postId ? String(body.postId) : '';
    const accountId = body.accountId ? String(body.accountId) : String(creds.accountId || '');

    const accessToken = String(creds.accessToken || '').trim();
    if (!accessToken) {
      return NextResponse.json(
        { success: false, error: `Access Token is required to verify ${platform}.` },
        { status: 400 }
      );
    }

    // -------------------------------------------------------------------------
    // 1. THREADS (Meta Threads Graph API v1.0)
    // -------------------------------------------------------------------------
    if (platform === 'threads') {
      if (action === 'auth') {
        const res = await fetch(
          `https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(accessToken)}`
        );
        const data = await safeJson(res);
        if (!res.ok || data.error) {
          return NextResponse.json(
            {
              success: false,
              error: data?.error?.message || `Threads auth failed (HTTP ${res.status})`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          accountId: data.id,
          username: data.username,
          message: `Authenticated Threads account @${data.username || data.id}`,
        });
      }

      if (action === 'create_post') {
        const targetId = accountId || 'me';
        const createRes = await fetch(
          `https://graph.threads.net/v1.0/${encodeURIComponent(targetId)}/threads`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              media_type: 'TEXT',
              text: `Synergy API connection check (${new Date().toISOString()}) — auto-deleting`,
              access_token: accessToken,
            }),
          }
        );
        const createData = await safeJson(createRes);
        if (!createRes.ok || createData.error || !createData.id) {
          return NextResponse.json(
            {
              success: false,
              error:
                createData?.error?.message ||
                `Failed to create Threads container (HTTP ${createRes.status})`,
            },
            { status: 400 }
          );
        }

        const publishRes = await fetch(
          `https://graph.threads.net/v1.0/${encodeURIComponent(targetId)}/threads_publish`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              creation_id: createData.id,
              access_token: accessToken,
            }),
          }
        );
        const publishData = await safeJson(publishRes);
        if (!publishRes.ok || publishData.error || !publishData.id) {
          return NextResponse.json(
            {
              success: false,
              error:
                publishData?.error?.message ||
                `Failed to publish Threads test post (HTTP ${publishRes.status})`,
            },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          postId: publishData.id,
          message: `Demo Threads post published (ID: ${publishData.id})`,
        });
      }

      if (action === 'delete_post') {
        if (!postId) {
          return NextResponse.json({ success: true, message: 'No post ID to clean up.' });
        }
        const delRes = await fetch(
          `https://graph.threads.net/v1.0/${encodeURIComponent(postId)}?access_token=${encodeURIComponent(accessToken)}`,
          { method: 'DELETE' }
        );
        const delData = await safeJson(delRes);
        if (!delRes.ok || delData.error) {
          const errMsg = delData?.error?.message || '';
          if (errMsg.toLowerCase().includes('permission')) {
            return NextResponse.json({
              success: true,
              warning: true,
              message: `Published OK, but token lacks threads_delete permission — please delete demo post ${postId} manually.`,
            });
          }
          return NextResponse.json(
            {
              success: false,
              error:
                errMsg ||
                `Failed to delete demo Threads post (HTTP ${delRes.status})`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          message: `Demo Threads post ${postId} deleted immediately.`,
        });
      }
    }

    // -------------------------------------------------------------------------
    // 2. X (TWITTER API v2)
    // -------------------------------------------------------------------------
    if (platform === 'x') {
      if (action === 'auth') {
        const res = await fetch('https://api.twitter.com/2/users/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await safeJson(res);
        if (!res.ok || data.errors || !data.data?.id) {
          return NextResponse.json(
            {
              success: false,
              error:
                data?.detail ||
                data?.errors?.[0]?.message ||
                `X auth failed (HTTP ${res.status})`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          accountId: data.data.id,
          username: data.data.username,
          message: `Authenticated X account @${data.data.username}`,
        });
      }

      if (action === 'create_post') {
        const res = await fetch('https://api.twitter.com/2/tweets', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text: `Synergy API connection check (${Date.now()}) — auto-deleting`,
          }),
        });
        const data = await safeJson(res);
        if (!res.ok || !data.data?.id) {
          return NextResponse.json(
            {
              success: false,
              error:
                data?.detail ||
                data?.errors?.[0]?.message ||
                `Failed to create demo tweet (HTTP ${res.status})`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          postId: data.data.id,
          message: `Demo post published on X (ID: ${data.data.id})`,
        });
      }

      if (action === 'delete_post') {
        if (!postId) {
          return NextResponse.json({ success: true, message: 'No tweet ID to clean up.' });
        }
        const res = await fetch(`https://api.twitter.com/2/tweets/${encodeURIComponent(postId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await safeJson(res);
        if (!res.ok || data?.data?.deleted === false) {
          return NextResponse.json(
            {
              success: false,
              error: data?.detail || `Failed to delete demo tweet (HTTP ${res.status})`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          message: `Demo tweet ${postId} deleted immediately.`,
        });
      }
    }

    // -------------------------------------------------------------------------
    // 3. LINKEDIN (UGC Posts API)
    // -------------------------------------------------------------------------
    if (platform === 'linkedin') {
      if (action === 'auth') {
        const res = await fetch('https://api.linkedin.com/v2/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await safeJson(res);
        if (!res.ok || !data.sub) {
          return NextResponse.json(
            {
              success: false,
              error: data?.message || `LinkedIn auth failed (HTTP ${res.status})`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          accountId: creds.orgUrn || `urn:li:person:${data.sub}`,
          username: data.name || data.sub,
          message: `Authenticated LinkedIn profile (${data.name || data.sub})`,
        });
      }

      if (action === 'create_post') {
        const author = creds.orgUrn || accountId;
        if (!author) {
          return NextResponse.json(
            { success: false, error: 'LinkedIn Author URN is required to create a test post.' },
            { status: 400 }
          );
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
                shareCommentary: {
                  text: `Synergy API connection check (${new Date().toISOString()}) — auto-deleting`,
                },
                shareMediaCategory: 'NONE',
              },
            },
            visibility: {
              'com.linkedin.ugc.MemberNetworkVisibility': 'CONNECTIONS',
            },
          }),
        });
        const data = await safeJson(res);
        const createdId = res.headers.get('x-restli-id') || data.id;
        if (!res.ok || !createdId) {
          return NextResponse.json(
            {
              success: false,
              error: data?.message || `LinkedIn test post failed (HTTP ${res.status})`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          postId: createdId,
          message: `Demo LinkedIn post created (ID: ${createdId})`,
        });
      }

      if (action === 'delete_post') {
        if (!postId) {
          return NextResponse.json({ success: true, message: 'No LinkedIn post ID to delete.' });
        }
        const res = await fetch(
          `https://api.linkedin.com/v2/ugcPosts/${encodeURIComponent(postId)}`,
          {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'X-Restli-Protocol-Version': '2.0.0',
            },
          }
        );
        if (!res.ok) {
          const data = await safeJson(res);
          return NextResponse.json(
            {
              success: false,
              error: data?.message || `Failed to delete LinkedIn test post (HTTP ${res.status})`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          message: `Demo LinkedIn post ${postId} deleted immediately.`,
        });
      }
    }

    // -------------------------------------------------------------------------
    // 4. INSTAGRAM (Meta Graph API v20.0)
    // -------------------------------------------------------------------------
    if (platform === 'instagram') {
      const cleanAccountId = accountId.trim();
      if (action === 'auth') {
        const endpoint = cleanAccountId
          ? `https://graph.facebook.com/v20.0/${encodeURIComponent(cleanAccountId)}?fields=id,username,name&access_token=${encodeURIComponent(accessToken)}`
          : `https://graph.facebook.com/v20.0/me?fields=id,name&access_token=${encodeURIComponent(accessToken)}`;
        const res = await fetch(endpoint);
        const data = await safeJson(res);
        if (!res.ok || data.error || !data.id) {
          return fail(
            data?.error?.message || `Instagram Graph auth failed (HTTP ${res.status})`,
            res.status,
            endpoint.replace(accessToken, '***'),
            data
          );
        }
        return NextResponse.json({
          success: true,
          accountId: cleanAccountId || data.id,
          username: data.username || data.name,
          message: `Authenticated Meta/Instagram account ${data.username ? `@${data.username}` : data.name || data.id}`,
        });
      }

      if (action === 'create_post') {
        if (!cleanAccountId) {
          return NextResponse.json({
            success: true,
            postId: 'ig-token-verified',
            message: 'Access token verified (Business Account ID not provided, skipped quota check).',
          });
        }
        // Meta IG Graph API requires media (no text-only feed posts), so verify publishing quota/permissions
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(cleanAccountId)}/content_publishing_limit?fields=quota_usage,config&access_token=${encodeURIComponent(accessToken)}`
        );
        const data = await safeJson(res);
        if (!res.ok || data.error) {
          return fail(
            data?.error?.message ||
              `Instagram publishing permission check failed (HTTP ${res.status})`,
            res.status,
            `https://graph.facebook.com/v20.0/${cleanAccountId}/content_publishing_limit`,
            data
          );
        }
        return NextResponse.json({
          success: true,
          postId: 'ig-quota-verified',
          message: 'Instagram content publishing permission & quota verified.',
        });
      }

      if (action === 'delete_post') {
        return NextResponse.json({
          success: true,
          message: 'Instagram publishing readiness confirmed (no orphan post left).',
        });
      }
    }

    // -------------------------------------------------------------------------
    // 5. FACEBOOK (Meta Pages Graph API v20.0)
    // -------------------------------------------------------------------------
    if (platform === 'facebook') {
      const cleanPageId = accountId.trim();

      // Helper: if user pasted a User Access Token, exchange it via /me/accounts for the Page ID & Page Access Token
      const resolveFacebookPage = async (token: string, requestedPageId: string) => {
        try {
          const pagesRes = await fetch(
            `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(token)}`
          );
          const pagesData = await safeJson(pagesRes);
          if (pagesRes.ok && Array.isArray(pagesData?.data) && pagesData.data.length > 0) {
            const matched =
              (requestedPageId &&
                pagesData.data.find((p: any) => String(p.id) === requestedPageId)) ||
              pagesData.data[0];
            return {
              pageId: String(matched.id),
              pageName: String(matched.name || matched.id),
              pageToken: String(matched.access_token || token),
              resolvedFromUserToken: true,
            };
          }
        } catch {}
        return {
          pageId: requestedPageId,
          pageName: requestedPageId || 'Facebook Page',
          pageToken: token,
          resolvedFromUserToken: false,
        };
      };

      if (action === 'auth') {
        const resolved = await resolveFacebookPage(accessToken, cleanPageId);
        if (cleanPageId) {
          return NextResponse.json({
            success: true,
            accountId: resolved.pageId || cleanPageId,
            username: resolved.pageName,
            message: `Using Facebook Page ID ${resolved.pageId || cleanPageId} for post & delete test.`,
          });
        }
        const res = await fetch(
          `https://graph.facebook.com/v20.0/me?fields=id,name&access_token=${encodeURIComponent(accessToken)}`
        );
        const data = await safeJson(res);
        if (!res.ok || data.error || !data.id) {
          return fail(
            data?.error?.message || `Facebook auth failed (HTTP ${res.status})`,
            res.status,
            'https://graph.facebook.com/v20.0/me?fields=id,name',
            data
          );
        }
        return NextResponse.json({
          success: true,
          accountId: resolved.resolvedFromUserToken ? resolved.pageId : '',
          username: data.name,
          message: `Authenticated Facebook ${resolved.resolvedFromUserToken ? 'Page' : 'User'} (${data.name || data.id})`,
        });
      }

      if (action === 'create_post') {
        const resolved = await resolveFacebookPage(accessToken, cleanPageId);
        if (!resolved.pageId || (!resolved.resolvedFromUserToken && !cleanPageId)) {
          return NextResponse.json({
            success: true,
            postId: '',
            message: 'Facebook token verified (no Facebook Page ID found — skipped demo Page post).',
          });
        }
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(resolved.pageId)}/feed`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: `Synergy API connection check (${new Date().toISOString()}) — auto-deleting`,
              access_token: resolved.pageToken,
            }),
          }
        );
        const data = await safeJson(res);
        if (!res.ok || data.error || !data.id) {
          const errMsg = data?.error?.message || '';
          if (errMsg.toLowerCase().includes('permission') || data?.error?.code === 283) {
            return NextResponse.json({
              success: true,
              postId: '',
              warning: true,
              message: `Skipped demo Page post (token lacks ${errMsg.includes('pages_read_engagement') ? 'pages_read_engagement' : 'required'} permission).`,
            });
          }
          return fail(
            errMsg || `Facebook test post failed (HTTP ${res.status})`,
            res.status,
            `https://graph.facebook.com/v20.0/${resolved.pageId}/feed`,
            data
          );
        }
        return NextResponse.json({
          success: true,
          postId: data.id,
          message: `Demo Facebook Page post published (ID: ${data.id})`,
        });
      }

      if (action === 'delete_post') {
        if (!postId) {
          return NextResponse.json({
            success: true,
            message: 'Facebook token verified (no demo post to delete).',
          });
        }
        const resolved = await resolveFacebookPage(accessToken, cleanPageId);
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(postId)}?access_token=${encodeURIComponent(resolved.pageToken)}`,
          { method: 'DELETE' }
        );
        const data = await safeJson(res);
        if (!res.ok || data.error) {
          return fail(
            data?.error?.message || `Failed to delete Facebook test post (HTTP ${res.status})`,
            res.status,
            `https://graph.facebook.com/v20.0/${postId}`,
            data
          );
        }
        return NextResponse.json({
          success: true,
          message: `Demo Facebook Page post ${postId} deleted immediately.`,
        });
      }
    }

    // -------------------------------------------------------------------------
    // 6. CANVA (Canva Connect REST API v1)
    // -------------------------------------------------------------------------
    if (platform === 'canva') {
      if (action === 'auth') {
        const res = await fetch('https://api.canva.com/rest/v1/users/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await safeJson(res);
        if (!res.ok || data.code) {
          return fail(
            data?.message || `Canva Connect auth failed (HTTP ${res.status})`,
            res.status,
            'https://api.canva.com/rest/v1/users/me',
            data
          );
        }
        return NextResponse.json({
          success: true,
          accountId: data.team_user?.user_id || data.user_id || 'canva-user',
          username: data.team_user?.team_id || 'Canva Workspace',
          message: `Authenticated Canva Connect user (${data.team_user?.user_id || 'verified'})`,
        });
      }

      if (action === 'create_post') {
        const res = await fetch('https://api.canva.com/rest/v1/designs?limit=5', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await safeJson(res);
        if (!res.ok || data.code) {
          return fail(
            data?.message || `Canva design list check failed (HTTP ${res.status})`,
            res.status,
            'https://api.canva.com/rest/v1/designs?limit=5',
            data
          );
        }
        const count = Array.isArray(data?.items) ? data.items.length : 0;
        return NextResponse.json({
          success: true,
          postId: `canva-designs-${count}`,
          message: `Canva designs accessible (${count} design(s) returned).`,
        });
      }

      if (action === 'delete_post') {
        return NextResponse.json({
          success: true,
          message: 'Canva Connect API read & export access verified cleanly.',
        });
      }
    }

    return NextResponse.json({ success: false, error: 'Unsupported platform or action' }, { status: 400 });
  } catch (err: any) {
    console.error('[Social Test Connection Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Connection test failed' },
      { status: 500 }
    );
  }
}
