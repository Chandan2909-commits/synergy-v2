import { NextResponse } from 'next/server';
import {
  getSocialCredsForBusiness,
  upsertSocialCredsForBusiness,
  resolveBusinessRecord,
} from '@/lib/server/workspaceDb';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const errorParam = url.searchParams.get('error_description') || url.searchParams.get('error');
  const businessIdParam = url.searchParams.get('state') || 'biz-crosstech';
  const origin = `${url.protocol}//${url.host}`;

  if (errorParam) {
    return NextResponse.redirect(
      `${origin}/integrations?oauth_error=${encodeURIComponent(errorParam)}`
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/integrations?oauth_error=${encodeURIComponent('Missing authorization code from Meta.')}`
    );
  }

  try {
    const business = await resolveBusinessRecord(businessIdParam);
    const existingCreds = await getSocialCredsForBusiness(business.id);
    const igCreds = existingCreds.instagram || {};
    const appId = String(igCreds.appId || '').trim();
    const appSecret = String(igCreds.appSecret || '').trim();

    if (!appId || !appSecret) {
      return NextResponse.redirect(
        `${origin}/integrations?oauth_error=${encodeURIComponent('Save Meta App ID and App Secret first before connecting.')}`
      );
    }

    const redirectUri = `${origin}/api/social/instagram/callback`;

    // 1. Exchange authorization code for short-lived token
    const tokenUrl = new URL('https://graph.facebook.com/v20.0/oauth/access_token');
    tokenUrl.searchParams.set('client_id', appId);
    tokenUrl.searchParams.set('client_secret', appSecret);
    tokenUrl.searchParams.set('redirect_uri', redirectUri);
    tokenUrl.searchParams.set('code', code);

    const tokenRes = await fetch(tokenUrl.toString());
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      const msg = tokenData?.error?.message || 'Failed to exchange OAuth code for token.';
      return NextResponse.redirect(
        `${origin}/integrations?oauth_error=${encodeURIComponent(msg)}`
      );
    }

    let finalToken = tokenData.access_token as string;

    // 2. Exchange for 60-day long-lived token
    const longUrl = new URL('https://graph.facebook.com/v20.0/oauth/access_token');
    longUrl.searchParams.set('grant_type', 'fb_exchange_token');
    longUrl.searchParams.set('client_id', appId);
    longUrl.searchParams.set('client_secret', appSecret);
    longUrl.searchParams.set('fb_exchange_token', finalToken);

    const longRes = await fetch(longUrl.toString());
    const longData = await longRes.json();
    if (longRes.ok && longData.access_token) {
      finalToken = longData.access_token;
    }

    // 3. Auto-discover connected Instagram Business Account ID & username
    let igAccountId = igCreds.accountId || '';
    let igUsername = igCreds.accountName || '';
    try {
      const pagesRes = await fetch(
        `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(finalToken)}`
      );
      const pagesData = await pagesRes.json();
      const pageWithIg = Array.isArray(pagesData?.data)
        ? pagesData.data.find((p: any) => p.instagram_business_account?.id)
        : null;
      if (pageWithIg?.instagram_business_account) {
        igAccountId = pageWithIg.instagram_business_account.id;
        igUsername = pageWithIg.instagram_business_account.username || pageWithIg.name || '';
      }
    } catch {
      // Non-fatal if user didn't link a Page yet
    }

    // 4. Persist to Supabase
    await upsertSocialCredsForBusiness(business.id, {
      instagram: {
        ...igCreds,
        appId,
        appSecret,
        accessToken: finalToken,
        accountId: igAccountId,
        accountName: igUsername,
        isConnected: true,
        status: 'Connected',
        tokenHealth: 'Healthy',
        lastSync: 'Just now',
      },
    });

    return NextResponse.redirect(`${origin}/integrations?connected=instagram`);
  } catch (err: any) {
    return NextResponse.redirect(
      `${origin}/integrations?oauth_error=${encodeURIComponent(err?.message || 'OAuth callback failed.')}`
    );
  }
}
