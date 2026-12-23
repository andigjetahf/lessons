import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { resolveLiveUserProfile } from '../middleware/auth';
import { canUserAccessLesson, normalizeChallengeSlug } from '../lib/validation';
import {
  evaluateExerciseAnswer,
  gradeQuizSubmission,
  type QuizAnswerSubmission,
} from '../lib/learning-validation';
import {
  buildGranularItemWhere,
  recalculateAndPersistLessonProgress,
} from '../services/lesson-progress.service';

// Limiti global kundër spam-it në radhën e moderimit Wiki të Adminit (përjashton ADMIN).
const MAX_PENDING_WIKI_DRAFTS_PER_USER = 5;

// Ndihmës i përbashkët: kontrollon nëse mësimi ekziston dhe nëse studenti ka akses (nivel/ekip).
async function ensureLessonAccessible(req: Request, lessonId: string) {
  const profile = await resolveLiveUserProfile(req);
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      title: true,
      category: true,
      extraCategories: true,
      challengeSlug: true,
      extraChallengeSlugs: true,
      isPublished: true,
      difficulty: true,
      targetTeam: true,
    },
  });
  if (!lesson || (!lesson.isPublished && profile.role !== 'ADMIN')) {
    return { ok: false as const, status: 404, error: 'Mësimi nuk u gjet.' };
  }
  const allowed = canUserAccessLesson({
    role: profile.role,
    isTester: profile.isTester,
    userLevel: profile.level,
    userTeam: profile.team,
    lessonDifficulty: lesson.difficulty,
    lessonTargetTeam: lesson.targetTeam,
  });
  if (!allowed) {
    return {
      ok: false as const,
      status: 403,
      error: 'Ky mësim nuk është i hapur për nivelin ose ekipin tuaj.',
    };
  }
  return { ok: true as const, profile, lesson };
}

// ============================================================================
// WIKI (Studentët lexojnë artikujt APPROVED + draftet e veta PENDING/REJECTED)
// ============================================================================

// GET /api/lessons/:id/wiki
export const listLessonWiki = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const scopeWhere = buildGranularItemWhere(access.lesson);
    const [approved, myDrafts] = await Promise.all([
      prisma.lessonWikiEntry.findMany({
        where: { status: 'APPROVED', ...scopeWhere },
        orderBy: [{ updatedAt: 'desc' }],
      }),
      prisma.lessonWikiEntry.findMany({
        where: {
          authorId: req.user.id,
          status: { in: ['PENDING', 'REJECTED'] },
          ...scopeWhere,
        },
        orderBy: [{ updatedAt: 'desc' }],
      }),
    ]);

    res.status(200).json({ entries: approved, mySubmissions: myDrafts });
  } catch (err) {
    console.error('[LearningController] listLessonWiki error:', err);
    res.status(500).json({ error: 'Dështoi ngarkimi i shënimeve Wiki.' });
  }
};

// POST /api/lessons/:id/wiki — krijon një artikull të ri Wiki (`PENDING` derisa Admini ta miratojë).
export const createLessonWikiEntry = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const title = String(req.body?.title || '').trim().slice(0, 200);
    const content = String(req.body?.content || '').trim().slice(0, 25_000);
    if (title.length < 3) {
      res.status(400).json({ error: 'Titulli duhet të ketë minimumi 3 karaktere.' });
      return;
    }
    if (content.length < 10) {
      res.status(400).json({ error: 'Përmbajtja duhet të ketë minimumi 10 karaktere.' });
      return;
    }

    const category =
      String(req.body?.category || access.lesson.category || '').trim().slice(0, 100) ||
      access.lesson.category;
    const challengeSlug =
      req.body?.challengeSlug !== undefined
        ? normalizeChallengeSlug(req.body.challengeSlug)
        : access.lesson.challengeSlug ?? null;

    const isAdmin = access.profile.role === 'ADMIN';
    // Anti-spam: kufi global prej max 5 draftesh Wiki PENDING aktive për përdorues (jo-ADMIN).
    if (!isAdmin) {
      const pendingCount = await prisma.lessonWikiEntry.count({
        where: { authorId: req.user.id, status: 'PENDING' },
      });
      if (pendingCount >= MAX_PENDING_WIKI_DRAFTS_PER_USER) {
        res.status(429).json({
          error: `Keni arritur kufirin prej ${MAX_PENDING_WIKI_DRAFTS_PER_USER} propozimesh Wiki në pritje. Prisni shqyrtimin nga Administratori ose fshini një draft ekzistues.`,
        });
        return;
      }
    }

    const created = await prisma.lessonWikiEntry.create({
      data: {
        lessonId: access.lesson.id,
        category,
        challengeSlug,
        parentEntryId: null,
        title,
        content,
        authorId: req.user.id,
        authorUsername: req.user.username,
        authorDisplayName: req.user.displayName || req.user.username,
        status: isAdmin ? 'APPROVED' : 'PENDING',
        ...(isAdmin ? { reviewedBy: req.user.username, reviewedAt: new Date() } : {}),
      },
    });

    res.status(201).json({
      entry: created,
      message: isAdmin
        ? 'Artikulli Wiki u publikua menjëherë.'
        : 'Shënimi u dërgua për miratim nga Administratori para se të bëhet publik.',
    });
  } catch (err) {
    console.error('[LearningController] createLessonWikiEntry error:', err);
    res.status(500).json({ error: 'Dështoi dërgimi i shënimit Wiki.' });
  }
};

// POST /api/lessons/:id/wiki/:entryId/propose-edit
// Propozon një editim mbi një artikull ekzistues `APPROVED`.
// Versioni aktual mbetet i dukshëm për publikun derisa Admini të miratojë propozimin.
export const proposeWikiEdit = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const parent = await prisma.lessonWikiEntry.findUnique({
      where: { id: req.params.entryId },
    });
    if (!parent || parent.status !== 'APPROVED') {
      res.status(404).json({ error: 'Artikulli origjinal i miratuar nuk u gjet.' });
      return;
    }

    const scopeMatch = await prisma.lessonWikiEntry.findFirst({
      where: { id: parent.id, status: 'APPROVED', ...buildGranularItemWhere(access.lesson) },
      select: { id: true },
    });
    if (!scopeMatch) {
      res.status(404).json({ error: 'Artikulli origjinal nuk i përket këtij mësimi.' });
      return;
    }

    const title = String(req.body?.title || parent.title).trim().slice(0, 200);
    const content = String(req.body?.content || '').trim().slice(0, 25_000);
    const category =
      req.body?.category !== undefined
        ? String(req.body.category || '').trim().slice(0, 100) || parent.category || access.lesson.category
        : parent.category || access.lesson.category;
    const challengeSlug =
      req.body?.challengeSlug !== undefined
        ? normalizeChallengeSlug(req.body.challengeSlug)
        : parent.challengeSlug ?? access.lesson.challengeSlug ?? null;
    if (title.length < 3 || content.length < 10) {
      res.status(400).json({ error: 'Titulli dhe përmbajtja duhet të plotësohen.' });
      return;
    }

    const isAdmin = access.profile.role === 'ADMIN';
    if (isAdmin) {
      const updated = await prisma.lessonWikiEntry.update({
        where: { id: parent.id },
        data: {
          title,
          content,
          category,
          challengeSlug,
          editedByAdmin: true,
          reviewedBy: req.user.username,
          reviewedAt: new Date(),
        },
      });
      res.status(200).json({
        entry: updated,
        message: 'Artikulli Wiki u përditësua drejtpërdrejt.',
      });
      return;
    }

    // Anti-spam: kufi global prej max 5 draftesh Wiki PENDING aktive për përdorues (jo-ADMIN).
    const pendingCount = await prisma.lessonWikiEntry.count({
      where: { authorId: req.user.id, status: 'PENDING' },
    });
    if (pendingCount >= MAX_PENDING_WIKI_DRAFTS_PER_USER) {
      res.status(429).json({
        error: `Keni arritur kufirin prej ${MAX_PENDING_WIKI_DRAFTS_PER_USER} propozimesh Wiki në pritje. Prisni shqyrtimin nga Administratori ose fshini një draft ekzistues.`,
      });
      return;
    }

    const draft = await prisma.lessonWikiEntry.create({
      data: {
        lessonId: parent.lessonId ?? access.lesson.id,
        category,
        challengeSlug,
        parentEntryId: parent.id,
        title,
        content,
        authorId: req.user.id,
        authorUsername: req.user.username,
        authorDisplayName: req.user.displayName || req.user.username,
        status: 'PENDING',
      },
    });

    res.status(201).json({
      entry: draft,
      message:
        'Editimi u ruajt si propozim në pritje. Versioni i vjetër mbetet i dukshëm për të gjithë derisa Admini ta miratojë.',
    });
  } catch (err) {
    console.error('[LearningController] proposeWikiEdit error:', err);
    res.status(500).json({ error: 'Dështoi propozimi i editimit Wiki.' });
  }
};

// DELETE /api/lessons/:id/wiki/:entryId — autori mund të fshijë draftin e vet jo-të-miratuar.
export const deleteMyWikiDraft = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const entry = await prisma.lessonWikiEntry.findUnique({
      where: { id: req.params.entryId },
    });
    if (!entry || entry.lessonId !== access.lesson.id) {
      res.status(404).json({ error: 'Shënimi Wiki nuk u gjet.' });
      return;
    }

    const isAdmin = access.profile.role === 'ADMIN';
    if (!isAdmin && (entry.authorId !== req.user.id || entry.status === 'APPROVED')) {
      res.status(403).json({ error: 'Mund të fshini vetëm propozimet tuaja të pamiratuara.' });
      return;
    }

    await prisma.lessonWikiEntry.delete({ where: { id: entry.id } });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('[LearningController] deleteMyWikiDraft error:', err);
    res.status(500).json({ error: 'Dështoi fshirja e draftit Wiki.' });
  }
};

// ============================================================================
// TUTORIALE (Animacione SVG / JSON nga DB me fallback në frontend)
// ============================================================================

// GET /api/lessons/:id/tutorials
export const listLessonTutorials = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const tutorials = await prisma.lessonTutorial.findMany({
      where: { isPublished: true, ...buildGranularItemWhere(access.lesson) },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    res.status(200).json({ tutorials });
  } catch (err) {
    console.error('[LearningController] listLessonTutorials error:', err);
    res.status(500).json({ error: 'Dështoi ngarkimi i tutorialeve.' });
  }
};

// ============================================================================
// USHTRIME (Përllogaritje & Syntax Check — vetëm status progresi në CT 106)
// ============================================================================

// GET /api/lessons/:id/exercises
export const listLessonExercises = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const [exercises, attempts] = await Promise.all([
      prisma.lessonExercise.findMany({
        where: { isPublished: true, ...buildGranularItemWhere(access.lesson) },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          lessonId: true,
          category: true,
          challengeSlug: true,
          title: true,
          prompt: true,
          exerciseType: true,
          validationMode: true,
          hint: true,
          explanation: true,
          sortOrder: true,
        },
      }),
      prisma.lessonExerciseAttempt.findMany({
        where: { userId: req.user.id },
      }),
    ]);

    const attMap = new Map(attempts.map((a) => [a.exerciseId, a]));

    const items = exercises.map((ex) => {
      const att = attMap.get(ex.id);
      return {
        id: ex.id,
        lessonId: ex.lessonId,
        category: ex.category,
        challengeSlug: ex.challengeSlug,
        title: ex.title,
        prompt: ex.prompt,
        exerciseType: ex.exerciseType,
        validationMode: ex.validationMode,
        hint: ex.hint,
        // Shpjegimi shfaqet vetëm pasi studenti ta ketë zgjidhur ushtrimin.
        explanation: att?.isSolved ? ex.explanation : null,
        isSolved: Boolean(att?.isSolved),
        attemptsCount: att?.attemptsCount ?? 0,
        lastAnswer: att?.lastAnswer ?? '',
        solvedAt: att?.solvedAt ?? null,
      };
    });

    res.status(200).json({
      exercises: items,
      stats: {
        total: items.length,
        solved: items.filter((i) => i.isSolved).length,
      },
    });
  } catch (err) {
    console.error('[LearningController] listLessonExercises error:', err);
    res.status(500).json({ error: 'Dështoi ngarkimi i ushtrimeve.' });
  }
};

// POST /api/lessons/:id/exercises/:exerciseId/check
export const checkLessonExercise = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const exercise = await prisma.lessonExercise.findFirst({
      where: {
        id: req.params.exerciseId,
        isPublished: true,
        ...buildGranularItemWhere(access.lesson),
      },
    });
    if (!exercise) {
      res.status(404).json({ error: 'Ushtrimi nuk u gjet.' });
      return;
    }

    const userAnswer = String(req.body?.answer || '').trim().slice(0, 500);
    if (!userAnswer) {
      res.status(400).json({ error: 'Shkruani një përgjigje para se të kontrolloni.' });
      return;
    }

    const isCorrect = evaluateExerciseAnswer({
      exerciseType: exercise.exerciseType,
      validationMode: exercise.validationMode,
      expectedAnswer: exercise.expectedAnswer,
      userAnswer,
    });

    const prev = await prisma.lessonExerciseAttempt.findUnique({
      where: {
        exerciseId_userId: { exerciseId: exercise.id, userId: req.user.id },
      },
    });

    const solvedNow = Boolean(prev?.isSolved || isCorrect);
    const updated = await prisma.lessonExerciseAttempt.upsert({
      where: {
        exerciseId_userId: { exerciseId: exercise.id, userId: req.user.id },
      },
      create: {
        lessonId: access.lesson.id,
        exerciseId: exercise.id,
        userId: req.user.id,
        isSolved: isCorrect,
        lastAnswer: userAnswer,
        attemptsCount: 1,
        solvedAt: isCorrect ? new Date() : null,
      },
      update: {
        isSolved: solvedNow,
        lastAnswer: userAnswer,
        attemptsCount: { increment: 1 },
        ...(isCorrect && !prev?.solvedAt ? { solvedAt: new Date() } : {}),
      },
    });

    // Rillogarit progresin e mësimit kur zgjidhet një ushtrim (>75% -> +100 pikë & hap sfidën).
    const progressUpdate = await recalculateAndPersistLessonProgress({
      userId: req.user.id,
      lessonId: access.lesson.id,
      lessonTitle: access.lesson.title,
    });

    res.status(200).json({
      isCorrect,
      isSolved: updated.isSolved,
      attemptsCount: updated.attemptsCount,
      explanation: isCorrect ? exercise.explanation ?? null : null,
      message: isCorrect
        ? 'Saktë! Progresi u ruajt për këtë ushtrim.'
        : 'Përgjigjja nuk përputhet ende. Kontrollo hint-in dhe provo përsëri.',
      progress: progressUpdate.progress,
      rewardJustAwarded: progressUpdate.rewardJustAwarded,
      ...(progressUpdate.rewardWarning ? { rewardWarning: progressUpdate.rewardWarning } : {}),
    });
  } catch (err) {
    console.error('[LearningController] checkLessonExercise error:', err);
    res.status(500).json({ error: 'Dështoi verifikimi i ushtrimit.' });
  }
};

// ============================================================================
// TEST (Pyetje me alternativa — vetëm status progresi në CT 106)
// ============================================================================

// GET /api/lessons/:id/quiz — nuk kthen `correctIndex` për studentët para dorëzimit.
export const getLessonQuiz = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const [questions, attempts] = await Promise.all([
      prisma.lessonQuizQuestion.findMany({
        where: { isPublished: true, ...buildGranularItemWhere(access.lesson) },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          category: true,
          challengeSlug: true,
          question: true,
          options: true,
          sortOrder: true,
        },
      }),
      prisma.lessonQuizAttempt.findMany({
        where: { lessonId: access.lesson.id, userId: req.user.id },
        orderBy: { submittedAt: 'desc' },
        take: 5,
      }),
    ]);

    const bestScore = attempts.reduce((max, a) => Math.max(max, a.score), 0);
    const passed = attempts.some((a) => a.passed);

    res.status(200).json({
      questions: questions.map((q) => ({
        id: q.id,
        question: q.question,
        options: Array.isArray(q.options) ? q.options : [],
      })),
      progress: {
        attemptsCount: attempts.length,
        bestScore,
        totalQuestions: questions.length,
        passed,
        lastAttempt: attempts[0]
          ? {
              score: attempts[0].score,
              totalQuestions: attempts[0].totalQuestions,
              passed: attempts[0].passed,
              submittedAt: attempts[0].submittedAt,
            }
          : null,
      },
    });
  } catch (err) {
    console.error('[LearningController] getLessonQuiz error:', err);
    res.status(500).json({ error: 'Dështoi ngarkimi i testit.' });
  }
};

// POST /api/lessons/:id/quiz/submit
export const submitLessonQuiz = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const access = await ensureLessonAccessible(req, req.params.id);
    if (!access.ok) {
      res.status(access.status).json({ error: access.error });
      return;
    }

    const questions = await prisma.lessonQuizQuestion.findMany({
      where: { isPublished: true, ...buildGranularItemWhere(access.lesson) },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    if (questions.length === 0) {
      res.status(400).json({ error: 'Ky mësim nuk ka ende pyetje testi.' });
      return;
    }

    // Sanitizojmë dhe kufizojmë `answers` në vetëm pyetjet reale të testit (pa payload arbitrar në JSON).
    const validQuestionIds = new Set(questions.map((q) => q.id));
    const rawAnswersList = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const seenQuestionIds = new Set<string>();
    const rawAnswers: QuizAnswerSubmission[] = [];
    for (const item of rawAnswersList) {
      if (!item || typeof item !== 'object') continue;
      const questionId = typeof (item as any).questionId === 'string' ? (item as any).questionId.trim() : '';
      const selectedIndex = (item as any).selectedIndex;
      if (
        !questionId ||
        !validQuestionIds.has(questionId) ||
        seenQuestionIds.has(questionId) ||
        !Number.isInteger(selectedIndex) ||
        selectedIndex < 0 ||
        selectedIndex > 10
      ) {
        continue;
      }
      seenQuestionIds.add(questionId);
      rawAnswers.push({ questionId, selectedIndex });
    }

    const graded = gradeQuizSubmission(
      questions.map((q) => ({
        id: q.id,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      })),
      rawAnswers
    );

    const attempt = await prisma.lessonQuizAttempt.create({
      data: {
        lessonId: access.lesson.id,
        userId: req.user.id,
        score: graded.score,
        totalQuestions: graded.totalQuestions,
        passed: graded.passed,
        answers: rawAnswers as any,
      },
    });

    // Rillogarit progresin e mësimit pas dorëzimit të testit (>75% -> +100 pikë & hap sfidën).
    const progressUpdate = await recalculateAndPersistLessonProgress({
      userId: req.user.id,
      lessonId: access.lesson.id,
      lessonTitle: access.lesson.title,
    });

    res.status(200).json({
      attemptId: attempt.id,
      score: graded.score,
      totalQuestions: graded.totalQuestions,
      passed: graded.passed,
      results: graded.results,
      submittedAt: attempt.submittedAt,
      progress: progressUpdate.progress,
      rewardJustAwarded: progressUpdate.rewardJustAwarded,
      ...(progressUpdate.rewardWarning ? { rewardWarning: progressUpdate.rewardWarning } : {}),
    });
  } catch (err) {
    console.error('[LearningController] submitLessonQuiz error:', err);
    res.status(500).json({ error: 'Dështoi dorëzimi i testit.' });
  }
};
