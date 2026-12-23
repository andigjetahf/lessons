export const MAX_LESSON_PDF_BYTES = 10 * 1024 * 1024; // 10 MB limit për PDF
export const MAX_LESSON_CONTENT_CHARS = 50_000;
export const MAX_LESSON_LINKS = 10;

export const DIFFICULTY_LEVELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Legendary'] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export type TeamType = 'RED' | 'PURPLE' | 'BLUE';

export interface LessonLink {
  label: string;
  url: string;
}

const DIFFICULTY_RANK: Record<string, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
  expert: 4,
  legendary: 5,
  insane: 4,
};

// Normalizon vështirësinë te një nga 5 nivelet kanonike të platformës.
export function normalizeDifficulty(raw: unknown): DifficultyLevel {
  const cleaned = String(raw || '').trim().toLowerCase();
  switch (cleaned) {
    case 'medium':
      return 'Medium';
    case 'hard':
      return 'Hard';
    case 'expert':
    case 'insane':
      return 'Expert';
    case 'legendary':
      return 'Legendary';
    default:
      return 'Easy';
  }
}

export function getDifficultyRank(raw: unknown, fallbackRank = 1): number {
  const cleaned = String(raw || '').trim().toLowerCase();
  return DIFFICULTY_RANK[cleaned] ?? fallbackRank;
}

// Normalizon ekipin (`RED`, `PURPLE`, `BLUE` ose `null` për të gjithë).
export function normalizeTeam(raw: unknown): TeamType | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).trim().toUpperCase().replace(/[\s_-]+TEAM$/i, '');
  if (cleaned === 'RED' || cleaned === 'PURPLE' || cleaned === 'BLUE') {
    return cleaned;
  }
  return null;
}

// Normalizon slug-un e sfidës që të përputhet me `core-backend`.
export function normalizeChallengeSlug(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 100);
  return cleaned || null;
}

// Normalizon listën e kategorive shtesë (unike, max 20).
export function sanitizeExtraCategories(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= 20) break;
    const cleaned = String(item || '').trim().slice(0, 100);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

// Normalizon listën e slug-eve shtesë të sfidave (unike, max 30).
export function sanitizeExtraChallengeSlugs(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= 30) break;
    const cleaned = normalizeChallengeSlug(item);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

// Kontrollon nëse përdoruesi lejohet ta shohë mësimin (i njëjti rregull si sfidat).
// - ADMIN dhe CTFTester i shohin të gjitha.
// - PURPLE sheh edhe RED edhe BLUE.
// - Studentët e rregullt shohin vetëm mësimet <= niveli i tyre dhe ekipit të tyre (ose pa ekip).
export function canUserAccessLesson(params: {
  role: string | null | undefined;
  isTester?: boolean;
  userLevel: string | null | undefined;
  userTeam: string | null | undefined;
  lessonDifficulty: string | null | undefined;
  lessonTargetTeam: string | null | undefined;
}): boolean {
  if (params.role === 'ADMIN' || params.isTester) {
    return true;
  }

  const userRank = getDifficultyRank(params.userLevel, 1);
  const lessonRank = getDifficultyRank(params.lessonDifficulty, 5);
  if (lessonRank > userRank) {
    return false;
  }

  const targetTeam = normalizeTeam(params.lessonTargetTeam);
  if (!targetTeam) {
    return true;
  }

  const userTeam = normalizeTeam(params.userTeam);
  if (!userTeam) {
    return false;
  }
  if (userTeam === 'PURPLE') {
    return true;
  }
  return userTeam === targetTeam;
}

// Pastron emrin e skedarit PDF nga path traversal ose karaktere të pasigurta.
export function sanitizePdfFileName(raw: unknown): string {
  const base = String(raw || 'mesim.pdf')
    .replace(/[/\\]/g, '_')
    .replace(/[^\w.\-()\s]/g, '_')
    .trim();
  const safe = base || 'mesim.pdf';
  return safe.toLowerCase().endsWith('.pdf') ? safe.slice(0, 180) : `${safe.slice(0, 175)}.pdf`;
}

// Valido base64 PDF duke kontrolluar madhësinë dhe nënshkrimin `%PDF-`.
export function decodeAndValidatePdfBase64(
  rawBase64: unknown,
  rawFileName?: unknown
): { buffer?: Buffer; fileName?: string; error?: string } {
  if (typeof rawBase64 !== 'string' || !rawBase64.trim()) {
    return { error: 'Skedari PDF është i detyrueshëm.' };
  }

  let base64Body = rawBase64.trim();
  const dataPrefixMatch = base64Body.match(/^data:([^;]+);base64,(.*)$/i);
  if (dataPrefixMatch) {
    const mime = dataPrefixMatch[1].toLowerCase();
    if (!mime.includes('pdf') && mime !== 'application/octet-stream') {
      return { error: 'Lejohen vetëm skedarë në formatin PDF (.pdf).' };
    }
    base64Body = dataPrefixMatch[2];
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (!buffer || buffer.length === 0) {
    return { error: 'Skedari PDF është bosh ose i dëmtuar.' };
  }
  if (buffer.length > MAX_LESSON_PDF_BYTES) {
    return { error: 'Skedari PDF tejkalon limitin maksimal prej 10 MB.' };
  }
  if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return { error: 'Skedari i ngarkuar nuk është një PDF i vlefshëm (%PDF-).' };
  }

  return {
    buffer,
    fileName: sanitizePdfFileName(rawFileName),
  };
}

// Pastron linqet shtesë duke lejuar vetëm protokollet `http://` dhe `https://`.
export function sanitizeLessonLinks(raw: unknown): LessonLink[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: LessonLink[] = [];
  for (const item of raw) {
    if (cleaned.length >= MAX_LESSON_LINKS) break;
    if (!item || typeof item !== 'object') continue;
    const rawUrl = String((item as any).url || '').trim();
    const rawLabel = String((item as any).label || '').trim();
    if (!rawUrl) continue;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      cleaned.push({
        label: (rawLabel || parsed.hostname).slice(0, 120),
        url: parsed.toString().slice(0, 1000),
      });
    } catch {
      continue;
    }
  }
  return cleaned;
}

// Përpilon një fragment të shkurtër dhe të sigurt të mësimit për kontekstin e Sia AI.
export function buildLessonExcerptForSia(content: string, summary: string, maxChars = 750): string {
  const combined = [summary.trim(), content.trim()].filter(Boolean).join('\n\n');
  if (combined.length <= maxChars) return combined;
  return `${combined.slice(0, maxChars - 3).trimEnd()}...`;
}

// Heq diakritikat dhe ndan tekstin në fjalë kyçe për kërkim të thjeshtë (pa varësi të jashtme).
export function extractSearchKeywords(raw: string): string[] {
  const normalized = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, ' ');
  return Array.from(
    new Set(normalized.split(/\s+/).filter((t) => t.length >= 3))
  ).slice(0, 20);
}
