import { prisma } from '../lib/prisma';
import {
  LESSON_REWARD_POINTS,
  LESSON_UNLOCK_THRESHOLD,
  computeLessonProgressSummary,
  type LessonProgressSummary,
} from '../lib/learning-validation';
import { coreBackendClient } from './core-backend-client';

export type LessonSectionKey = 'CURRICULUM' | 'WIKI' | 'TUTORIAL';

interface LessonSectionCounts {
  wikiApprovedCount: number;
  exercisesTotal: number;
  quizTotal: number;
}

interface UserLessonAttemptStats {
  exercisesSolved: number;
  quizPassed: boolean;
}

export interface LessonScopeForGranularMatch {
  id: string;
  category: string;
  extraCategories?: string[] | null;
  challengeSlug?: string | null;
  extraChallengeSlugs?: string[] | null;
}

// Ndërton kushtin Prisma OR për të gjetur elementet (Wiki/Tutorial/Ushtrim/Test) që i përkasin një mësimi
// në nivel direkt (`lessonId`), sipas sfidës (`challengeSlug`), ose sipas kategorisë (`category` / `extraCategories`).
export function buildGranularItemWhere(lesson: LessonScopeForGranularMatch): Record<string, any> {
  const orClauses: Record<string, any>[] = [{ lessonId: lesson.id }];
  const slugs = Array.from(
    new Set(
      [lesson.challengeSlug, ...(lesson.extraChallengeSlugs || [])]
        .map((s) => String(s || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
  if (slugs.length > 0) {
    orClauses.push({ challengeSlug: { in: slugs } });
  }
  if (!lesson.challengeSlug) {
    const cats = Array.from(
      new Set(
        [lesson.category, ...(lesson.extraCategories || [])]
          .map((c) => String(c || '').trim())
          .filter(Boolean)
      )
    );
    if (cats.length > 0) {
      orClauses.push({
        challengeSlug: null,
        category: { in: cats },
      });
    }
  }
  return { OR: orClauses };
}

// Lexon në grup numrin e shënimeve Wiki të miratuara, ushtrimeve dhe pyetjeve të testit.
// Mbështet si lidhjen direkte (`lessonId`) ashtu edhe lidhjen granulare sipas kategorisë/sfidës.
export async function getLessonSectionCountsMap(
  lessonIds: string[]
): Promise<Map<string, LessonSectionCounts>> {
  const map = new Map<string, LessonSectionCounts>();
  if (lessonIds.length === 0) return map;

  for (const id of lessonIds) {
    map.set(id, { wikiApprovedCount: 0, exercisesTotal: 0, quizTotal: 0 });
  }

  const lessonScopes = await prisma.lesson.findMany({
    where: { id: { in: lessonIds } },
    select: {
      id: true,
      category: true,
      extraCategories: true,
      challengeSlug: true,
      extraChallengeSlugs: true,
    },
  });

  await Promise.all(
    lessonScopes.map(async (scope) => {
      const scopeWhere = buildGranularItemWhere(scope);
      const [wikiCount, exCount, quizCount] = await Promise.all([
        prisma.lessonWikiEntry.count({
          where: { status: 'APPROVED', ...scopeWhere },
        }),
        prisma.lessonExercise.count({
          where: { isPublished: true, ...scopeWhere },
        }),
        prisma.lessonQuizQuestion.count({
          where: { isPublished: true, ...scopeWhere },
        }),
      ]);
      map.set(scope.id, {
        wikiApprovedCount: wikiCount,
        exercisesTotal: exCount,
        quizTotal: quizCount,
      });
    })
  );

  return map;
}

// Lexon në grup progresin e ushtrimeve të zgjidhura dhe testeve të kaluara për një student.
export async function getUserLessonAttemptsMap(
  userId: string,
  lessonIds: string[]
): Promise<Map<string, UserLessonAttemptStats>> {
  const map = new Map<string, UserLessonAttemptStats>();
  if (lessonIds.length === 0 || !userId) return map;

  for (const id of lessonIds) {
    map.set(id, { exercisesSolved: 0, quizPassed: false });
  }

  const lessonScopes = await prisma.lesson.findMany({
    where: { id: { in: lessonIds } },
    select: {
      id: true,
      category: true,
      extraCategories: true,
      challengeSlug: true,
      extraChallengeSlugs: true,
    },
  });

  const [solvedAttempts, passedQuizGroups] = await Promise.all([
    prisma.lessonExerciseAttempt.findMany({
      where: { userId, isSolved: true },
      select: { exerciseId: true, lessonId: true },
    }),
    prisma.lessonQuizAttempt.groupBy({
      by: ['lessonId'],
      where: { userId, lessonId: { in: lessonIds }, passed: true },
      _count: { _all: true },
    }),
  ]);

  const solvedExerciseIds = new Set(solvedAttempts.map((a) => a.exerciseId));
  const passedByLesson = new Set(
    passedQuizGroups.filter((g) => g._count._all > 0 && g.lessonId).map((g) => g.lessonId!)
  );

  await Promise.all(
    lessonScopes.map(async (scope) => {
      let exercisesSolved = 0;
      if (solvedExerciseIds.size > 0) {
        const matchedExercises = await prisma.lessonExercise.findMany({
          where: {
            isPublished: true,
            id: { in: Array.from(solvedExerciseIds) },
            ...buildGranularItemWhere(scope),
          },
          select: { id: true },
        });
        exercisesSolved = matchedExercises.length;
      }
      map.set(scope.id, {
        exercisesSolved,
        quizPassed: passedByLesson.has(scope.id),
      });
    })
  );

  return map;
}

// Ndërton përmbledhjen e progresit për një listë mësimesh (pa ndryshuar DB-në).
export async function buildUserProgressSummaryMap(
  userId: string,
  lessonIds: string[]
): Promise<Map<string, LessonProgressSummary>> {
  const result = new Map<string, LessonProgressSummary>();
  if (lessonIds.length === 0) return result;

  const [progressRows, countsMap, attemptsMap] = await Promise.all([
    prisma.lessonProgress.findMany({
      where: { userId, lessonId: { in: lessonIds } },
    }),
    getLessonSectionCountsMap(lessonIds),
    getUserLessonAttemptsMap(userId, lessonIds),
  ]);

  const progressByLesson = new Map(progressRows.map((p) => [p.lessonId, p]));

  for (const lessonId of lessonIds) {
    const row = progressByLesson.get(lessonId);
    const counts = countsMap.get(lessonId) || {
      wikiApprovedCount: 0,
      exercisesTotal: 0,
      quizTotal: 0,
    };
    const attempts = attemptsMap.get(lessonId) || {
      exercisesSolved: 0,
      quizPassed: false,
    };

    result.set(
      lessonId,
      computeLessonProgressSummary({
        curriculumRead: Boolean(row?.curriculumRead),
        wikiRead: Boolean(row?.wikiRead),
        tutorialRead: Boolean(row?.tutorialRead),
        wikiApprovedCount: counts.wikiApprovedCount,
        exercisesTotal: counts.exercisesTotal,
        exercisesSolved: attempts.exercisesSolved,
        quizTotal: counts.quizTotal,
        quizPassed: attempts.quizPassed,
        rewardAwarded: Boolean(row?.rewardAwarded),
        rewardedAt: row?.rewardedAt ?? null,
      })
    );
  }

  return result;
}

// Përditëson progresin e një mësimi, ruan `progressPercent` në DB dhe nëse kalon strikt > 75%
// jep një herë të vetme shpërblimin +100 pikë përmes CT 118 (Core-Backend).
export async function recalculateAndPersistLessonProgress(params: {
  userId: string;
  lessonId: string;
  lessonTitle?: string;
  patch?: Partial<{
    curriculumRead: boolean;
    wikiRead: boolean;
    tutorialRead: boolean;
  }>;
}): Promise<{
  progress: LessonProgressSummary;
  rewardJustAwarded: boolean;
  rewardWarning?: string;
}> {
  const { userId, lessonId, patch } = params;

  const [existing, countsMap, attemptsMap, lessonMeta] = await Promise.all([
    prisma.lessonProgress.findUnique({
      where: { lessonId_userId: { lessonId, userId } },
    }),
    getLessonSectionCountsMap([lessonId]),
    getUserLessonAttemptsMap(userId, [lessonId]),
    params.lessonTitle
      ? Promise.resolve({ title: params.lessonTitle })
      : prisma.lesson.findUnique({ where: { id: lessonId }, select: { title: true } }),
  ]);

  const counts = countsMap.get(lessonId) || {
    wikiApprovedCount: 0,
    exercisesTotal: 0,
    quizTotal: 0,
  };
  const attempts = attemptsMap.get(lessonId) || {
    exercisesSolved: 0,
    quizPassed: false,
  };

  const nextCurriculumRead =
    patch?.curriculumRead !== undefined
      ? Boolean(patch.curriculumRead)
      : Boolean(existing?.curriculumRead);
  const nextWikiRead =
    patch?.wikiRead !== undefined ? Boolean(patch.wikiRead) : Boolean(existing?.wikiRead);
  const nextTutorialRead =
    patch?.tutorialRead !== undefined
      ? Boolean(patch.tutorialRead)
      : Boolean(existing?.tutorialRead);

  const summary = computeLessonProgressSummary({
    curriculumRead: nextCurriculumRead,
    wikiRead: nextWikiRead,
    tutorialRead: nextTutorialRead,
    wikiApprovedCount: counts.wikiApprovedCount,
    exercisesTotal: counts.exercisesTotal,
    exercisesSolved: attempts.exercisesSolved,
    quizTotal: counts.quizTotal,
    quizPassed: attempts.quizPassed,
    rewardAwarded: Boolean(existing?.rewardAwarded),
    rewardedAt: existing?.rewardedAt ?? null,
  });

  const saved = await prisma.lessonProgress.upsert({
    where: { lessonId_userId: { lessonId, userId } },
    create: {
      lessonId,
      userId,
      curriculumRead: nextCurriculumRead,
      wikiRead: nextWikiRead,
      tutorialRead: nextTutorialRead,
      progressPercent: summary.progressPercent,
      rewardAwarded: false,
      rewardedAt: null,
    },
    update: {
      curriculumRead: nextCurriculumRead,
      wikiRead: nextWikiRead,
      tutorialRead: nextTutorialRead,
      progressPercent: summary.progressPercent,
    },
  });

  let rewardJustAwarded = false;
  let rewardWarning: string | undefined;

  // Shpërblimi jepet vetëm një herë kur progresi kalon strikt > 75%.
  if (summary.progressPercent > LESSON_UNLOCK_THRESHOLD && !saved.rewardAwarded) {
    const claim = await prisma.lessonProgress.updateMany({
      where: { id: saved.id, rewardAwarded: false },
      data: { rewardAwarded: true, rewardedAt: new Date() },
    });

    if (claim.count === 1) {
      try {
        const awardRes = await coreBackendClient.awardLessonPoints({
          userId,
          lessonId,
          lessonTitle: lessonMeta?.title || 'Mësim',
          points: LESSON_REWARD_POINTS,
        });
        // Vala C: kur CT 118 e anashkalon shpërblimin (p.sh. ADMIN / system-starter), mos e shëno si të fituar.
        if (awardRes.skipped) {
          await prisma.lessonProgress
            .update({
              where: { id: saved.id },
              data: { rewardAwarded: false, rewardedAt: null },
            })
            .catch(() => null);
          summary.rewardAwarded = false;
          summary.rewardedAt = null;
          rewardJustAwarded = false;
        } else {
          summary.rewardAwarded = true;
          summary.isUnlocked = true;
          summary.rewardedAt = new Date().toISOString();
          rewardJustAwarded = !awardRes.alreadyAwarded;
        }
      } catch (err: any) {
        // Kthejmë mbrapsht flamurin që tentativën tjetër të riprovojë automatikisht.
        await prisma.lessonProgress
          .update({
            where: { id: saved.id },
            data: { rewardAwarded: false, rewardedAt: null },
          })
          .catch(() => null);
        rewardWarning =
          'Progresi u ruajt, por shpërblimi +100 pikë nuk u sinkronizua ende me serverin kryesor.';
        console.warn(
          `[LessonProgress] Failed to award +${LESSON_REWARD_POINTS} pts for user=${userId} lesson=${lessonId}:`,
          err?.message || err
        );
      }
    }
  }

  return { progress: summary, rewardJustAwarded, ...(rewardWarning ? { rewardWarning } : {}) };
}
