import { config } from '../config';

export interface CoreUserSnapshot {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'USER';
  level: string;
  team?: 'RED' | 'PURPLE' | 'BLUE' | null;
  isTester?: boolean;
}

export interface CoreChallengeCatalogItem {
  slug: string;
  name: string;
  category: string;
  difficulty: string;
  targetTeam: 'RED' | 'PURPLE' | 'BLUE' | null;
  isEnabled: boolean;
}

async function requestCoreInternal<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  timeoutMs = 4000
): Promise<T> {
  const headers: Record<string, string> = {};
  if (config.lessonsInternalSecret) {
    headers['x-internal-secret'] = config.lessonsInternalSecret;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${config.coreBackendUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    let parsed: any = {};
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { error: text.slice(0, 200) };
      }
    }
    if (!res.ok) {
      throw new Error(parsed?.error || `Core-Backend HTTP ${res.status}`);
    }
    return parsed as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCoreInternal<T>(path: string, timeoutMs = 4000): Promise<T> {
  return requestCoreInternal<T>('GET', path, undefined, timeoutMs);
}

// Cache e shkurtër në memorie (si te Bank/Sia) për të mos mbingarkuar core-backend në ngarkesë.
const USERS_CACHE_TTL_MS = 5_000;
const STATUS_CACHE_TTL_MS = 3_000;
const CHALLENGES_CACHE_TTL_MS = 10_000;

let cachedUsers: { data: CoreUserSnapshot[]; expiresAt: number } | null = null;
let cachedChallenges: { data: CoreChallengeCatalogItem[]; expiresAt: number } | null = null;
let cachedStatus: {
  data: { maintenanceEnabled: boolean; maintenanceMessage: string | null };
  expiresAt: number;
} | null = null;
let lastKnownStatus: { maintenanceEnabled: boolean; maintenanceMessage: string | null } | null = null;

export const coreBackendClient = {
  async getUsersSnapshot(timeoutMs = 4000, forceFresh = false): Promise<CoreUserSnapshot[]> {
    if (!config.lessonsInternalSecret) {
      throw new Error('LESSONS_INTERNAL_SECRET is not configured');
    }
    const now = Date.now();
    if (!forceFresh && cachedUsers && now < cachedUsers.expiresAt) {
      return cachedUsers.data;
    }
    const res = await fetchCoreInternal<{ users: CoreUserSnapshot[] }>(
      '/api/internal/lessons/users',
      timeoutMs
    );
    const list = Array.isArray(res.users) ? res.users : [];
    cachedUsers = { data: list, expiresAt: Date.now() + USERS_CACHE_TTL_MS };
    return list;
  },

  async getChallengesCatalog(timeoutMs = 4000, forceFresh = false): Promise<CoreChallengeCatalogItem[]> {
    if (!config.lessonsInternalSecret) return [];
    const now = Date.now();
    if (!forceFresh && cachedChallenges && now < cachedChallenges.expiresAt) {
      return cachedChallenges.data;
    }
    try {
      const res = await fetchCoreInternal<{ challenges: CoreChallengeCatalogItem[] }>(
        '/api/internal/lessons/challenges',
        timeoutMs
      );
      const list = Array.isArray(res.challenges) ? res.challenges : [];
      cachedChallenges = { data: list, expiresAt: Date.now() + CHALLENGES_CACHE_TTL_MS };
      return list;
    } catch {
      return cachedChallenges?.data ?? [];
    }
  },

  async getSystemStatus(timeoutMs = 1500): Promise<{
    maintenanceEnabled: boolean;
    maintenanceMessage: string | null;
  }> {
    const now = Date.now();
    if (cachedStatus && now < cachedStatus.expiresAt) {
      return cachedStatus.data;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${config.coreBackendUrl}/api/system/status`, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!res.ok) {
        // Vala C: fail-open (njësoj si auth-service) kur core-backend është përkohësisht offline.
        return lastKnownStatus ?? {
          maintenanceEnabled: false,
          maintenanceMessage: null,
        };
      }
      const data = (await res.json().catch(() => null)) as {
        maintenanceEnabled?: boolean;
        maintenanceMessage?: string | null;
      } | null;
      const result = {
        maintenanceEnabled: Boolean(data?.maintenanceEnabled),
        maintenanceMessage: data?.maintenanceMessage ?? null,
      };
      cachedStatus = { data: result, expiresAt: Date.now() + STATUS_CACHE_TTL_MS };
      lastKnownStatus = result;
      return result;
    } catch {
      // Vala C: mos i blloko studentët jashtë Mësimeve gjatë rinisjes/nisjes së ftohtë të CT 118.
      return lastKnownStatus ?? {
        maintenanceEnabled: false,
        maintenanceMessage: null,
      };
    } finally {
      clearTimeout(timer);
    }
  },

  // Dërgon kërkesën idempotente te CT 118 për t'i dhënë +100 pikë studentit kur kalon >75% të mësimit.
  async awardLessonPoints(params: {
    userId: string;
    lessonId: string;
    lessonTitle: string;
    points: number;
  }): Promise<{
    ok: boolean;
    // Vala C: përfshin `skipped` dhe `reason` për ADMIN / system-starter / archived-user.
    skipped?: boolean;
    alreadyAwarded: boolean;
    adjustmentId?: string;
    awardedPoints?: number;
    reason?: string;
  }> {
    if (!config.lessonsInternalSecret) {
      throw new Error('LESSONS_INTERNAL_SECRET is not configured');
    }
    return requestCoreInternal('POST', '/api/internal/lessons/award-points', params, 5000);
  },

  // Dërgon kërkesën idempotente te CT 118 për t'i dhënë +200 pikë autorit (vetëm USER/CTFTester) kur miratohet një artikull/editim Wiki.
  async awardWikiPoints(params: {
    userId: string;
    wikiEntryId: string;
    title: string;
    lessonId?: string | null;
  }): Promise<{
    ok: boolean;
    skipped?: boolean;
    alreadyAwarded: boolean;
    adjustmentId?: string;
    awardedPoints?: number;
    reason?: string;
  }> {
    if (!config.lessonsInternalSecret) {
      throw new Error('LESSONS_INTERNAL_SECRET is not configured');
    }
    return requestCoreInternal('POST', '/api/internal/lessons/award-wiki-points', params, 5000);
  },
};
