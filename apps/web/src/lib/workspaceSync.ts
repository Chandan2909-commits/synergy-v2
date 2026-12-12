export interface SessionInfo {
  userId?: string;
  organizationId?: string;
  currentBusinessId?: string;
}

const SESSION_KEY = 'synergy_session';

export function readStoredSession(): SessionInfo {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionInfo) : {};
  } catch {
    return {};
  }
}

export function writeStoredSession(session: SessionInfo) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {}
}

export function clearStoredSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem('synergy_auth');
    // Purge cached tenant workspace data from browser storage (authoritative copy remains in Supabase)
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('synergy_brandkit_') ||
          k.startsWith('synergy_social_creds_') ||
          k.startsWith('synergy_global_ai_keys') ||
          k.startsWith('synergy_personas_') ||
          k.startsWith('synergy_custom_templates_') ||
          k.startsWith('synergy_author_profile_') ||
          k.startsWith('synergy_scheduled_posts_') ||
          k.startsWith('synergy_supabase_migrated_'))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {}
}

function readLocalJson<T>(key: string): T | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * One-time automatic migration per business of existing browser localStorage
 * company info, BrandKit, templates, AI keys, credentials, and scheduled posts
 * into Supabase PostgreSQL.
 */
export async function migrateLocalStorageToSupabase(
  businessId: string,
  organizationId: string
): Promise<void> {
  if (typeof window === 'undefined' || !businessId || !organizationId) return;

  const markerKey = `synergy_supabase_migrated_v1_${businessId}`;
  if (localStorage.getItem(markerKey) === 'done') return;

  const brandKit = readLocalJson<Record<string, any>>(`synergy_brandkit_${businessId}`);
  const socialCreds = readLocalJson<Record<string, any>>(`synergy_social_creds_${businessId}`);
  const globalAiKeys = readLocalJson<Record<string, string>>(
    `synergy_global_ai_keys_${organizationId}`
  );
  const personas = readLocalJson<Array<Record<string, any>>>(`synergy_personas_${businessId}`);
  const customTemplates = readLocalJson<Record<string, any>>(
    `synergy_custom_templates_${businessId}`
  );
  const authorProfile = readLocalJson<Record<string, any>>(
    `synergy_author_profile_${businessId}`
  );
  const scheduledPosts = readLocalJson<Array<Record<string, any>>>(
    `synergy_scheduled_posts_${businessId}`
  );

  const hasAnyLocalData = Boolean(
    brandKit ||
      socialCreds ||
      globalAiKeys ||
      (personas && personas.length > 0) ||
      (customTemplates && Object.keys(customTemplates).length > 0) ||
      authorProfile ||
      (scheduledPosts && scheduledPosts.length > 0)
  );

  if (!hasAnyLocalData) {
    localStorage.setItem(markerKey, 'done');
    return;
  }

  try {
    const res = await fetch('/api/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'migrate_local',
        organizationId,
        businessId,
        brandKit,
        socialCreds,
        globalAiKeys,
        personas,
        customTemplates,
        authorProfile,
        scheduledPosts,
      }),
    });
    if (res.ok) {
      localStorage.setItem(markerKey, 'done');
    }
  } catch {
    // Retry on next load if network temporarily failed
  }
}

export async function fetchWorkspaceSettingsFromSupabase(
  businessId: string,
  organizationId?: string
) {
  const params = new URLSearchParams({ businessId });
  if (organizationId) params.set('organizationId', organizationId);

  const res = await fetch(`/api/workspace/settings?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.success ? data : null;
}

export async function saveWorkspaceSettingsToSupabase(payload: {
  businessId: string;
  organizationId?: string;
  organizationName?: string;
  brandKit?: Record<string, any>;
  customTemplates?: Record<string, any>;
  authorProfile?: Record<string, any>;
  personas?: Array<Record<string, any>>;
  socialCreds?: Record<string, any>;
  globalAiKeys?: Record<string, string>;
}): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}
