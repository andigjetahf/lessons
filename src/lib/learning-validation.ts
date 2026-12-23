export type WikiStatus = 'PENDING' | 'APPROVED' | 'MERGED' | 'REJECTED';
export type ExerciseType = 'CALCULATION' | 'SYNTAX_CHECK';
export type ExerciseValidationMode = 'EXACT' | 'NUMBER' | 'CONTAINS' | 'REGEX';

export const QUIZ_PASS_RATIO = 0.7;

// Pragu strikt (> 75%) për shpërblimin (+100 pikë) dhe hapjen e sfidës së lidhur me mësimin.
export const LESSON_UNLOCK_THRESHOLD = 75;
export const LESSON_REWARD_POINTS = 100;

// Shpërblimi (+200 pikë) për miratimin e një kontributi/editimi Wiki nga një nxënës (USER / CTFTester).
export const WIKI_APPROVAL_REWARD_POINTS = 200;

// Standardi pedagogjik i rekomanduar (paralajmërim jo-bllokues në Fazën Alpha).
export const MIN_RECOMMENDED_EXERCISES = 3;
export const MIN_RECOMMENDED_QUIZ_QUESTIONS = 10;

// Kthen statusin pedagogjik për një mësim (sa ushtrime / pyetje testi mungojnë nga standardi).
export function evaluatePedagogicalReadiness(params: {
  exercisesCount: number;
  quizQuestionsCount: number;
}): {
  exercisesCount: number;
  minExercises: number;
  missingExercises: number;
  quizQuestionsCount: number;
  minQuizQuestions: number;
  missingQuizQuestions: number;
  isComplete: boolean;
} {
  const ex = Math.max(0, Math.floor(params.exercisesCount || 0));
  const q = Math.max(0, Math.floor(params.quizQuestionsCount || 0));
  const missingExercises = Math.max(0, MIN_RECOMMENDED_EXERCISES - ex);
  const missingQuizQuestions = Math.max(0, MIN_RECOMMENDED_QUIZ_QUESTIONS - q);
  return {
    exercisesCount: ex,
    minExercises: MIN_RECOMMENDED_EXERCISES,
    missingExercises,
    quizQuestionsCount: q,
    minQuizQuestions: MIN_RECOMMENDED_QUIZ_QUESTIONS,
    missingQuizQuestions,
    isComplete: missingExercises === 0 && missingQuizQuestions === 0,
  };
}

// Shabllon standard Cornell për Wiki (Cues / Notes / Summary) — pa migrim DB (KISS).
export const CORNELL_WIKI_TEMPLATE = `## Pyetje Kyçe (Cues)
- Çfarë koncepti kryesor po shpjegoj?
- Pse ka rëndësi për sigurinë web?

## Shënime (Notes)
- Shkruaj shpjegimet teknike koncize dhe shembuj të përgjithshëm (pa zgjidhje apo flag-e të gatshme!).

## Përmbledhje (Summary)
Përmblidh në 2–3 fjali lidhjen mes teorisë dhe praktikës së sigurt.`;

// Verifikon nëse një tekst Wiki ndjek strukturën Cornell (të paktën 3 seksionet kryesore).
export function hasCornellWikiStructure(content: string): boolean {
  const text = String(content || '').toLowerCase();
  const hasCues = /##\s*.*(cues|pyetje ky[cç]e)/i.test(text);
  const hasNotes = /##\s*.*(notes|sh[eë]nime)/i.test(text);
  const hasSummary = /##\s*.*(summary|p[eë]rmbledhje)/i.test(text);
  return hasCues && hasNotes && hasSummary;
}

export const ARCHIVED_AUTHOR_ID = 'archived-user';
export const ARCHIVED_AUTHOR_USERNAME = 'archived';
export const ARCHIVED_AUTHOR_DISPLAY_NAME = 'Student i arkivuar';

const WIKI_STATUS_SORT_PRIORITY: Record<string, number> = {
  PENDING: 1,
  APPROVED: 2,
  MERGED: 3,
  REJECTED: 4,
};

export function getWikiStatusSortPriority(status: string | null | undefined): number {
  const key = String(status || '').trim().toUpperCase();
  return WIKI_STATUS_SORT_PRIORITY[key] ?? 99;
}

// Vendos nëse një artikull Wiki meriton shpërblimin +200 pikë (vetëm nxënës realë USER / CTFTester).
export function isEligibleForWikiReward(params: {
  authorId: string | null | undefined;
  authorRole?: string | null;
  authorUsername?: string | null;
  rewardAwarded?: boolean;
}): boolean {
  if (params.rewardAwarded) return false;
  const authorId = String(params.authorId || '').trim();
  if (!authorId) return false;
  if (authorId === ARCHIVED_AUTHOR_ID || authorId === 'system-starter') return false;
  if (String(params.authorUsername || '').trim().toLowerCase() === 'academy') return false;
  if (String(params.authorRole || '').trim().toUpperCase() === 'ADMIN') return false;
  return true;
}

export interface LessonProgressSectionState {
  curriculum: { active: true; done: boolean };
  wiki: { active: boolean; done: boolean; count: number };
  tutorial: { active: true; done: boolean };
  exercises: { active: boolean; done: boolean; solved: number; total: number };
  quiz: { active: boolean; done: boolean; passed: boolean; total: number };
}

export interface LessonProgressSummary {
  progressPercent: number;
  activeSectionsCount: number;
  curriculumRead: boolean;
  wikiRead: boolean;
  tutorialRead: boolean;
  isUnlocked: boolean;
  rewardAwarded: boolean;
  rewardedAt: string | null;
  sections: LessonProgressSectionState;
}

// Llogarit progresin (%) e një mësimi me peshë të barabartë mbi seksionet aktive
// (Kurrikula, Tutoriale + Wiki/Ushtrime/Test vetëm nëse kanë realisht përmbajtje).
// Shpërblimi (+100 pikë) dhe hapja e sfidës ndodhin kur progresi kalon strikt > 75%.
export function computeLessonProgressSummary(params: {
  curriculumRead: boolean;
  wikiRead: boolean;
  tutorialRead: boolean;
  wikiApprovedCount: number;
  exercisesTotal: number;
  exercisesSolved: number;
  quizTotal: number;
  quizPassed: boolean;
  rewardAwarded?: boolean;
  rewardedAt?: Date | string | null;
}): LessonProgressSummary {
  const wikiCount = Math.max(0, Math.floor(params.wikiApprovedCount || 0));
  const exTotal = Math.max(0, Math.floor(params.exercisesTotal || 0));
  const exSolved = Math.min(exTotal, Math.max(0, Math.floor(params.exercisesSolved || 0)));
  const qTotal = Math.max(0, Math.floor(params.quizTotal || 0));

  const ratios: number[] = [];

  // 1. Kurrikula — gjithmonë aktive
  ratios.push(params.curriculumRead ? 1 : 0);

  // 2. Tutoriale (animacion SVG interaktiv) — gjithmonë aktive
  ratios.push(params.tutorialRead ? 1 : 0);

  // 3. Wiki — aktive vetëm kur ka shënime të miratuara (APPROVED)
  const wikiActive = wikiCount > 0;
  if (wikiActive) {
    ratios.push(params.wikiRead ? 1 : 0);
  }

  // 4. Ushtrime — aktive vetëm kur ka ushtrime të publikuara
  const exercisesActive = exTotal > 0;
  if (exercisesActive) {
    ratios.push(exSolved / exTotal);
  }

  // 5. Test — aktive vetëm kur ka pyetje të publikuara
  const quizActive = qTotal > 0;
  if (quizActive) {
    ratios.push(params.quizPassed ? 1 : 0);
  }

  const totalRatio = ratios.reduce((acc, r) => acc + r, 0);
  const progressPercent = ratios.length > 0 ? Math.round((totalRatio / ratios.length) * 100) : 0;
  const rewardAwarded = Boolean(params.rewardAwarded);
  // Nëse studenti e ka fituar një herë shpërblimin (>75%), sfida mbetet e hapur edhe nëse admini shton më vonë pyetje të reja.
  const isUnlocked = progressPercent > LESSON_UNLOCK_THRESHOLD || rewardAwarded;

  const rewardedAtIso =
    params.rewardedAt instanceof Date
      ? params.rewardedAt.toISOString()
      : params.rewardedAt
      ? String(params.rewardedAt)
      : null;

  return {
    progressPercent,
    activeSectionsCount: ratios.length,
    curriculumRead: Boolean(params.curriculumRead),
    wikiRead: Boolean(params.wikiRead),
    tutorialRead: Boolean(params.tutorialRead),
    isUnlocked,
    rewardAwarded,
    rewardedAt: rewardedAtIso,
    sections: {
      curriculum: { active: true, done: Boolean(params.curriculumRead) },
      wiki: { active: wikiActive, done: wikiActive && Boolean(params.wikiRead), count: wikiCount },
      tutorial: { active: true, done: Boolean(params.tutorialRead) },
      exercises: {
        active: exercisesActive,
        done: exercisesActive && exSolved >= exTotal,
        solved: exSolved,
        total: exTotal,
      },
      quiz: {
        active: quizActive,
        done: quizActive && Boolean(params.quizPassed),
        passed: Boolean(params.quizPassed),
        total: qTotal,
      },
    },
  };
}

export function normalizeExerciseType(raw: unknown): ExerciseType {
  return String(raw || '').trim().toUpperCase() === 'CALCULATION'
    ? 'CALCULATION'
    : 'SYNTAX_CHECK';
}

export function normalizeValidationMode(raw: unknown, fallbackType: ExerciseType): ExerciseValidationMode {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper === 'NUMBER' || upper === 'CONTAINS' || upper === 'REGEX' || upper === 'EXACT') {
    return upper;
  }
  return fallbackType === 'CALCULATION' ? 'NUMBER' : 'EXACT';
}

// Pastron alternativat e testit (min 2, max 6 alternativa jo-boshe).
export function sanitizeQuizOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: string[] = [];
  for (const item of raw) {
    if (cleaned.length >= 6) break;
    const text = String(item || '').trim().slice(0, 300);
    if (text) cleaned.push(text);
  }
  return cleaned;
}

// Vala C (Mbrojtje bazë ReDoS): refuzon kuantifikues të mbivendosur si (a+)+, (.*)*, (a|aa)+, etj.
const UNSAFE_NESTED_QUANTIFIER_RE = /\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)\s*(?:[+*]|\{\d+,?\d*\})/;

export function isSafeExerciseRegex(pattern: string): boolean {
  if (!pattern || pattern.length > 250) return false;
  if (UNSAFE_NESTED_QUANTIFIER_RE.test(pattern)) return false;
  try {
    new RegExp(pattern, 'i');
    return true;
  } catch {
    return false;
  }
}

// Kontrollon përgjigjen e një ushtrimi (përllogaritje ose syntax check) në mënyrë të sigurt.
export function evaluateExerciseAnswer(params: {
  exerciseType: string;
  validationMode: string;
  expectedAnswer: string;
  userAnswer: string;
}): boolean {
  const userRaw = String(params.userAnswer || '').trim().slice(0, 500);
  const expectedRaw = String(params.expectedAnswer || '').trim();
  if (!userRaw || !expectedRaw) return false;

  const mode = normalizeValidationMode(
    params.validationMode,
    normalizeExerciseType(params.exerciseType)
  );

  if (mode === 'NUMBER') {
    const uNum = Number(userRaw.replace(',', '.'));
    const eNum = Number(expectedRaw.replace(',', '.'));
    if (!Number.isFinite(uNum) || !Number.isFinite(eNum)) return false;
    return Math.abs(uNum - eNum) < 0.001;
  }

  if (mode === 'CONTAINS') {
    return userRaw.toLowerCase().includes(expectedRaw.toLowerCase());
  }

  if (mode === 'REGEX') {
    if (!isSafeExerciseRegex(expectedRaw)) return false;
    try {
      const re = new RegExp(expectedRaw, 'i');
      return re.test(userRaw);
    } catch {
      return false;
    }
  }

  // EXACT: krahason pa ndjeshmëri ndaj hapësirave të dyfishta apo shkronjave të mëdha/vogla.
  const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  return norm(userRaw) === norm(expectedRaw);
}

export interface QuizQuestionForGrading {
  id: string;
  correctIndex: number;
  explanation?: string | null;
}

export interface QuizAnswerSubmission {
  questionId: string;
  selectedIndex: number;
}

// Vlerëson një dorëzim testi me alternativa (pragu i kalimit = 70%).
export function gradeQuizSubmission(
  questions: QuizQuestionForGrading[],
  submissions: QuizAnswerSubmission[]
): {
  score: number;
  totalQuestions: number;
  passed: boolean;
  results: Array<{
    questionId: string;
    selectedIndex: number | null;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string | null;
  }>;
} {
  const answerMap = new Map<string, number>();
  for (const sub of submissions) {
    if (sub && typeof sub.questionId === 'string' && Number.isInteger(sub.selectedIndex)) {
      answerMap.set(sub.questionId, sub.selectedIndex);
    }
  }

  let score = 0;
  const results = questions.map((q) => {
    const selected = answerMap.has(q.id) ? answerMap.get(q.id)! : null;
    const isCorrect = selected !== null && selected === q.correctIndex;
    if (isCorrect) score += 1;
    return {
      questionId: q.id,
      selectedIndex: selected,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation ?? null,
    };
  });

  const totalQuestions = questions.length;
  const passed = totalQuestions > 0 && score / totalQuestions >= QUIZ_PASS_RATIO;

  return { score, totalQuestions, passed, results };
}
