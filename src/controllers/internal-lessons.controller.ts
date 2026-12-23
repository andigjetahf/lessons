import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import {
  buildLessonExcerptForSia,
  canUserAccessLesson,
  decodeAndValidatePdfBase64,
  extractSearchKeywords,
  normalizeChallengeSlug,
  sanitizeExtraCategories,
  sanitizeExtraChallengeSlugs,
  sanitizeLessonLinks,
} from '../lib/validation';
import {
  ARCHIVED_AUTHOR_DISPLAY_NAME,
  ARCHIVED_AUTHOR_ID,
  ARCHIVED_AUTHOR_USERNAME,
} from '../lib/learning-validation';
import { buildUserProgressSummaryMap } from '../services/lesson-progress.service';

// GET /api/internal/lessons/unlocks/:userId — përdoret nga CT 118 (Core-Backend) për të kontrolluar
// nëse studenti e ka kaluar >75% të mësimit përkatës për çdo sfidë (fail-open në CT 118).
export const getLessonUnlocksForUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = String(req.params.userId || '').trim();
    if (!userId) {
      res.status(400).json({ error: 'Missing userId' });
      return;
    }

    const userLevel = String(req.query.level || 'Easy');
    const userTeam = req.query.team ? String(req.query.team) : null;
    const isAdmin = String(req.query.isAdmin || '') === 'true';
    const isTester = String(req.query.isTester || '') === 'true';

    const lessons = await prisma.lesson.findMany({
      where: { isPublished: true },
      select: {
        id: true,
        title: true,
        category: true,
        extraCategories: true,
        challengeSlug: true,
        extraChallengeSlugs: true,
        difficulty: true,
        targetTeam: true,
        sortOrder: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const accessible = lessons.filter((l) =>
      canUserAccessLesson({
        role: isAdmin ? 'ADMIN' : 'USER',
        isTester,
        userLevel,
        userTeam,
        lessonDifficulty: l.difficulty,
        lessonTargetTeam: l.targetTeam,
      })
    );

    const progressMap = await buildUserProgressSummaryMap(
      userId,
      accessible.map((l) => l.id)
    );

    res.status(200).json({
      userId,
      lessons: accessible.map((l) => {
        const p = progressMap.get(l.id);
        return {
          lessonId: l.id,
          title: l.title,
          category: l.category,
          extraCategories: Array.isArray(l.extraCategories) ? l.extraCategories : [],
          challengeSlug: l.challengeSlug ?? null,
          extraChallengeSlugs: Array.isArray(l.extraChallengeSlugs) ? l.extraChallengeSlugs : [],
          progressPercent: p?.progressPercent ?? 0,
          isUnlocked: Boolean(p?.isUnlocked),
          rewardAwarded: Boolean(p?.rewardAwarded),
        };
      }),
    });
  } catch (err) {
    console.error('[InternalLessons] getLessonUnlocksForUser error:', err);
    res.status(500).json({ error: 'Failed to compute lesson unlocks' });
  }
};

// GET /api/internal/lessons/context — përdoret nga CT 126 (Sia AI) për të pasuruar përgjigjet
// me Kurrikulën, Wiki-n Cornell (APPROVED) dhe Tutorialet 5W (`shareWithSia = true`).
export const getLessonsContextForSia = async (req: Request, res: Response): Promise<void> => {
  try {
    const challengeSlug = normalizeChallengeSlug(req.query.challengeSlug);
    const categoryQuery = String(req.query.category || '').trim().toLowerCase();
    const rawQuery = String(req.query.query || '').trim();
    const userLevel = String(req.query.level || 'Easy');
    const userTeam = req.query.team ? String(req.query.team) : null;
    const isAdmin = String(req.query.isAdmin || '') === 'true';
    const isTester = String(req.query.isTester || '') === 'true';

    const keywords = extractSearchKeywords(rawQuery);
    const lessons = await prisma.lesson.findMany({
      where: { isPublished: true, shareWithSia: true },
      select: {
        id: true,
        title: true,
        summary: true,
        content: true,
        category: true,
        extraCategories: true,
        challengeSlug: true,
        extraChallengeSlugs: true,
        difficulty: true,
        targetTeam: true,
        sortOrder: true,
      },
    });

    const scored = lessons
      .filter((l) =>
        canUserAccessLesson({
          role: isAdmin ? 'ADMIN' : 'USER',
          isTester,
          userLevel,
          userTeam,
          lessonDifficulty: l.difficulty,
          lessonTargetTeam: l.targetTeam,
        })
      )
      .map((l) => {
        let score = 0;
        const lSlug = (l.challengeSlug || '').toLowerCase();
        const extraSlugs = (l.extraChallengeSlugs || []).map((s) => s.toLowerCase());
        const lCat = (l.category || '').toLowerCase();
        const extraCats = (l.extraCategories || []).map((c) => c.toLowerCase());
        const hay = `${l.title} ${l.summary} ${l.content} ${l.category} ${extraCats.join(' ')}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');

        if (challengeSlug && (lSlug === challengeSlug || extraSlugs.includes(challengeSlug))) {
          score += 120;
        } else if (challengeSlug && lSlug && lSlug !== challengeSlug) {
          score -= 25;
        }

        if (categoryQuery && (lCat === categoryQuery || extraCats.includes(categoryQuery))) {
          score += 50;
        }
        for (const kw of keywords) {
          if (hay.includes(kw)) score += 12;
        }
        return { lesson: l, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || (a.lesson.sortOrder ?? 0) - (b.lesson.sortOrder ?? 0))
      .slice(0, 3);

    // Shto Wiki Cornell (APPROVED) dhe Tutoriale 5W për mësimet relevante, që Sia të udhëzojë me pyetje Sokratike.
    const enriched = await Promise.all(
      scored.map(async ({ lesson }) => {
        const [wikiRows, tutorialRows] = await Promise.all([
          prisma.lessonWikiEntry.findMany({
            where: { lessonId: lesson.id, status: 'APPROVED' },
            orderBy: { updatedAt: 'desc' },
            take: 2,
            select: { title: true, content: true },
          }),
          prisma.lessonTutorial.findMany({
            where: { lessonId: lesson.id, isPublished: true },
            orderBy: { sortOrder: 'asc' },
            take: 1,
            select: { title: true, subtitle: true, steps: true },
          }),
        ]);

        const wikiPart = wikiRows
          .map((w) => `[Wiki Cornell: ${w.title}]\n${w.content.slice(0, 900)}`)
          .join('\n\n');

        const tutorialPart = tutorialRows
          .map((t) => {
            const stepsArr = Array.isArray(t.steps) ? (t.steps as Array<any>) : [];
            const stepsSummary = stepsArr
              .slice(0, 5)
              .map((s) => `- ${String(s?.title || '')}: ${String(s?.caption || '')}`.trim())
              .filter(Boolean)
              .join('\n');
            return `[Tutorial 5W: ${t.title}]\n${stepsSummary || t.subtitle}`.trim();
          })
          .join('\n\n');

        const combinedBody = [
          buildLessonExcerptForSia(lesson.content, lesson.summary, 1400),
          wikiPart,
          tutorialPart,
        ]
          .filter(Boolean)
          .join('\n\n')
          .slice(0, 2800);

        return {
          id: lesson.id,
          title: lesson.title,
          category: lesson.category,
          challengeSlug: lesson.challengeSlug ?? lesson.extraChallengeSlugs?.[0] ?? null,
          excerpt: combinedBody,
        };
      })
    );

    res.status(200).json({ lessons: enriched });
  } catch (err) {
    console.error('[InternalLessons] getLessonsContextForSia error:', err);
    res.status(500).json({ error: 'Failed to load lessons context' });
  }
};

// GET /api/internal/lessons/export — eksport i plotë JSON për Backup-in e unifikuar në CT 118.
export const exportLessonsBackup = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [lessons, progress, wikiEntries, tutorials, exercises, exerciseAttempts, quizQuestions, quizAttempts] =
      await Promise.all([
        prisma.lesson.findMany({ orderBy: { createdAt: 'asc' } }),
        prisma.lessonProgress.findMany({ orderBy: { completedAt: 'asc' } }),
        prisma.lessonWikiEntry.findMany({ orderBy: { createdAt: 'asc' } }),
        prisma.lessonTutorial.findMany({ orderBy: { createdAt: 'asc' } }),
        prisma.lessonExercise.findMany({ orderBy: { createdAt: 'asc' } }),
        prisma.lessonExerciseAttempt.findMany({ orderBy: { updatedAt: 'asc' } }),
        prisma.lessonQuizQuestion.findMany({ orderBy: { createdAt: 'asc' } }),
        prisma.lessonQuizAttempt.findMany({ orderBy: { submittedAt: 'asc' } }),
      ]);

    res.status(200).json({
      lessons: {
        lessons: lessons.map((l) => ({
          id: l.id,
          title: l.title,
          summary: l.summary,
          content: l.content,
          category: l.category,
          extraCategories: Array.isArray(l.extraCategories) ? l.extraCategories : [],
          challengeSlug: l.challengeSlug,
          extraChallengeSlugs: Array.isArray(l.extraChallengeSlugs) ? l.extraChallengeSlugs : [],
          challengeName: l.challengeName,
          difficulty: l.difficulty,
          targetTeam: l.targetTeam,
          links: sanitizeLessonLinks(l.links),
          pdfFileName: l.pdfFileName,
          pdfMimeType: l.pdfMimeType,
          pdfSizeBytes: l.pdfSizeBytes,
          pdfBase64: l.pdfData ? Buffer.from(l.pdfData).toString('base64') : null,
          isPublished: l.isPublished,
          shareWithSia: l.shareWithSia,
          sortOrder: l.sortOrder,
          createdBy: l.createdBy,
          createdAt: l.createdAt.toISOString(),
          updatedAt: l.updatedAt.toISOString(),
        })),
        progress: progress.map((p) => ({
          id: p.id,
          lessonId: p.lessonId,
          userId: p.userId,
          curriculumRead: Boolean(p.curriculumRead),
          wikiRead: Boolean(p.wikiRead),
          tutorialRead: Boolean(p.tutorialRead),
          progressPercent: p.progressPercent ?? 0,
          rewardAwarded: Boolean(p.rewardAwarded),
          rewardedAt: p.rewardedAt ? p.rewardedAt.toISOString() : null,
          completedAt: p.completedAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        })),
        wikiEntries: wikiEntries.map((w) => ({
          ...w,
          rewardedAt: w.rewardedAt ? w.rewardedAt.toISOString() : null,
          reviewedAt: w.reviewedAt ? w.reviewedAt.toISOString() : null,
          createdAt: w.createdAt.toISOString(),
          updatedAt: w.updatedAt.toISOString(),
        })),
        tutorials: tutorials.map((t) => ({
          ...t,
          createdAt: t.createdAt.toISOString(),
          updatedAt: t.updatedAt.toISOString(),
        })),
        exercises: exercises.map((e) => ({
          ...e,
          createdAt: e.createdAt.toISOString(),
          updatedAt: e.updatedAt.toISOString(),
        })),
        exerciseAttempts: exerciseAttempts.map((a) => ({
          ...a,
          solvedAt: a.solvedAt ? a.solvedAt.toISOString() : null,
          updatedAt: a.updatedAt.toISOString(),
        })),
        quizQuestions: quizQuestions.map((q) => ({
          ...q,
          createdAt: q.createdAt.toISOString(),
          updatedAt: q.updatedAt.toISOString(),
        })),
        quizAttempts: quizAttempts.map((a) => ({
          ...a,
          submittedAt: a.submittedAt.toISOString(),
        })),
      },
    });
  } catch (err) {
    console.error('[InternalLessons] exportLessonsBackup error:', err);
    res.status(500).json({ error: 'Failed to export lessons backup' });
  }
};

// POST /api/internal/lessons/restore — rikthen mësimet & progresin nga Backup-i i unifikuar.
export const restoreLessonsBackup = async (req: Request, res: Response): Promise<void> => {
  try {
    const mode = req.body?.mode === 'replace_all' ? 'replace_all' : 'merge';
    const data = req.body?.data;
    if (!data || !Array.isArray(data.lessons)) {
      res.status(400).json({ error: 'Invalid lessons backup payload' });
      return;
    }

    let restoredLessons = 0;
    let restoredProgress = 0;

    await prisma.$transaction(async (tx) => {
      if (mode === 'replace_all') {
        await tx.lessonQuizAttempt.deleteMany({});
        await tx.lessonQuizQuestion.deleteMany({});
        await tx.lessonExerciseAttempt.deleteMany({});
        await tx.lessonExercise.deleteMany({});
        await tx.lessonTutorial.deleteMany({});
        await tx.lessonWikiEntry.deleteMany({});
        await tx.lessonProgress.deleteMany({});
        await tx.lesson.deleteMany({});
      }

      for (const item of data.lessons) {
        if (!item?.id || !item?.title) continue;
        // Siguri & Graceful Degradation: valido PDF-në (%PDF- + max 10 MB); nëse është e pavlefshme, anashkaloje (null).
        let pdfFileName: string | null = null;
        let pdfMimeType: string | null = null;
        let pdfSizeBytes: number | null = null;
        let pdfBuf: Buffer | null = null;
        if (typeof item.pdfBase64 === 'string' && item.pdfBase64.trim()) {
          const parsedPdf = decodeAndValidatePdfBase64(item.pdfBase64, item.pdfFileName || 'mesim.pdf');
          if (parsedPdf.error || !parsedPdf.buffer || !parsedPdf.fileName) {
            console.warn(
              `[InternalLessons] Skipping invalid PDF during restore for lesson id=${String(item.id)}: ${parsedPdf.error || 'invalid PDF'}`
            );
          } else {
            pdfBuf = parsedPdf.buffer;
            pdfFileName = parsedPdf.fileName;
            pdfMimeType = 'application/pdf';
            pdfSizeBytes = pdfBuf.length;
          }
        }
        await tx.lesson.upsert({
          where: { id: String(item.id) },
          create: {
            id: String(item.id),
            title: String(item.title),
            summary: String(item.summary || ''),
            content: String(item.content || ''),
            category: String(item.category || 'GENERAL'),
            extraCategories: sanitizeExtraCategories(item.extraCategories),
            challengeSlug: item.challengeSlug ? String(item.challengeSlug) : null,
            extraChallengeSlugs: sanitizeExtraChallengeSlugs(item.extraChallengeSlugs),
            challengeName: item.challengeName ? String(item.challengeName) : null,
            difficulty: String(item.difficulty || 'Easy'),
            targetTeam: item.targetTeam ? String(item.targetTeam) : null,
            links: sanitizeLessonLinks(item.links) as any,
            pdfFileName,
            pdfMimeType,
            pdfSizeBytes,
            pdfData: pdfBuf,
            isPublished: item.isPublished !== false,
            shareWithSia: item.shareWithSia !== false,
            sortOrder: Number.isFinite(Number(item.sortOrder)) ? Math.floor(Number(item.sortOrder)) : 0,
            createdBy: item.createdBy ? String(item.createdBy) : null,
          },
          update: {
            title: String(item.title),
            summary: String(item.summary || ''),
            content: String(item.content || ''),
            category: String(item.category || 'GENERAL'),
            extraCategories: sanitizeExtraCategories(item.extraCategories),
            challengeSlug: item.challengeSlug ? String(item.challengeSlug) : null,
            extraChallengeSlugs: sanitizeExtraChallengeSlugs(item.extraChallengeSlugs),
            challengeName: item.challengeName ? String(item.challengeName) : null,
            difficulty: String(item.difficulty || 'Easy'),
            targetTeam: item.targetTeam ? String(item.targetTeam) : null,
            links: sanitizeLessonLinks(item.links) as any,
            pdfFileName,
            pdfMimeType,
            pdfSizeBytes,
            pdfData: pdfBuf,
            isPublished: item.isPublished !== false,
            shareWithSia: item.shareWithSia !== false,
            sortOrder: Number.isFinite(Number(item.sortOrder)) ? Math.floor(Number(item.sortOrder)) : 0,
          },
        });
        restoredLessons += 1;
      }

      if (Array.isArray(data.progress)) {
        const validIds = new Set(
          (await tx.lesson.findMany({ select: { id: true } })).map((l) => l.id)
        );
        for (const p of data.progress) {
          if (!p?.lessonId || !p?.userId || !validIds.has(String(p.lessonId))) continue;
          await tx.lessonProgress.upsert({
            where: {
              lessonId_userId: { lessonId: String(p.lessonId), userId: String(p.userId) },
            },
            create: {
              lessonId: String(p.lessonId),
              userId: String(p.userId),
              curriculumRead: Boolean(p.curriculumRead),
              wikiRead: Boolean(p.wikiRead),
              tutorialRead: Boolean(p.tutorialRead),
              progressPercent: Math.max(0, Math.min(100, Math.floor(Number(p.progressPercent) || 0))),
              rewardAwarded: Boolean(p.rewardAwarded),
              rewardedAt: p.rewardedAt ? new Date(p.rewardedAt) : null,
              completedAt: p.completedAt ? new Date(p.completedAt) : new Date(),
            },
            update: {
              curriculumRead: Boolean(p.curriculumRead),
              wikiRead: Boolean(p.wikiRead),
              tutorialRead: Boolean(p.tutorialRead),
              progressPercent: Math.max(0, Math.min(100, Math.floor(Number(p.progressPercent) || 0))),
              rewardAwarded: Boolean(p.rewardAwarded),
              rewardedAt: p.rewardedAt ? new Date(p.rewardedAt) : null,
            },
          });
          restoredProgress += 1;
        }
      }

      const validLessonIds = new Set(
        (await tx.lesson.findMany({ select: { id: true } })).map((l) => l.id)
      );

      if (Array.isArray(data.wikiEntries)) {
        for (const w of data.wikiEntries) {
          if (!w?.id) continue;
          const resolvedLessonId =
            w.lessonId && validLessonIds.has(String(w.lessonId)) ? String(w.lessonId) : null;
          if (!resolvedLessonId && !w.category && !w.challengeSlug) continue;
          const safeStatus = ['PENDING', 'APPROVED', 'MERGED', 'REJECTED'].includes(String(w.status))
            ? String(w.status)
            : 'PENDING';
          await tx.lessonWikiEntry.upsert({
            where: { id: String(w.id) },
            create: {
              id: String(w.id),
              lessonId: resolvedLessonId,
              category: w.category ? String(w.category) : null,
              challengeSlug: w.challengeSlug ? normalizeChallengeSlug(w.challengeSlug) : null,
              parentEntryId: w.parentEntryId ? String(w.parentEntryId) : null,
              title: String(w.title || 'Shënim Wiki'),
              content: String(w.content || ''),
              authorId: String(w.authorId || 'unknown'),
              authorUsername: String(w.authorUsername || 'student'),
              authorDisplayName: String(w.authorDisplayName || 'Student'),
              status: safeStatus,
              editedByAdmin: Boolean(w.editedByAdmin),
              adminNote: w.adminNote ? String(w.adminNote) : null,
              reviewedBy: w.reviewedBy ? String(w.reviewedBy) : null,
              reviewedAt: w.reviewedAt ? new Date(w.reviewedAt) : null,
              rewardAwarded: Boolean(w.rewardAwarded),
              rewardedAt: w.rewardedAt ? new Date(w.rewardedAt) : null,
              rewardPoints: Number.isFinite(Number(w.rewardPoints)) ? Math.max(0, Math.floor(Number(w.rewardPoints))) : 0,
              rewardAdjustmentId: w.rewardAdjustmentId ? String(w.rewardAdjustmentId) : null,
            },
            update: {
              lessonId: resolvedLessonId,
              category: w.category ? String(w.category) : null,
              challengeSlug: w.challengeSlug ? normalizeChallengeSlug(w.challengeSlug) : null,
              title: String(w.title || 'Shënim Wiki'),
              content: String(w.content || ''),
              status: safeStatus,
              editedByAdmin: Boolean(w.editedByAdmin),
              adminNote: w.adminNote ? String(w.adminNote) : null,
              reviewedBy: w.reviewedBy ? String(w.reviewedBy) : null,
              reviewedAt: w.reviewedAt ? new Date(w.reviewedAt) : null,
              rewardAwarded: Boolean(w.rewardAwarded),
              rewardedAt: w.rewardedAt ? new Date(w.rewardedAt) : null,
              rewardPoints: Number.isFinite(Number(w.rewardPoints)) ? Math.max(0, Math.floor(Number(w.rewardPoints))) : 0,
              rewardAdjustmentId: w.rewardAdjustmentId ? String(w.rewardAdjustmentId) : null,
            },
          });
        }
      }

      if (Array.isArray(data.tutorials)) {
        for (const t of data.tutorials) {
          if (!t?.id || !t?.title) continue;
          const resolvedLessonId =
            t.lessonId && validLessonIds.has(String(t.lessonId)) ? String(t.lessonId) : null;
          await tx.lessonTutorial.upsert({
            where: { id: String(t.id) },
            create: {
              id: String(t.id),
              lessonId: resolvedLessonId,
              category: t.category ? String(t.category) : null,
              challengeSlug: t.challengeSlug ? normalizeChallengeSlug(t.challengeSlug) : null,
              title: String(t.title),
              subtitle: String(t.subtitle || ''),
              scenarioKey: t.scenarioKey ? String(t.scenarioKey) : null,
              steps: Array.isArray(t.steps) ? (t.steps as Prisma.InputJsonValue) : Prisma.DbNull,
              sortOrder: Number.isFinite(Number(t.sortOrder)) ? Math.floor(Number(t.sortOrder)) : 0,
              isPublished: t.isPublished !== false,
            },
            update: {
              lessonId: resolvedLessonId,
              category: t.category ? String(t.category) : null,
              challengeSlug: t.challengeSlug ? normalizeChallengeSlug(t.challengeSlug) : null,
              title: String(t.title),
              subtitle: String(t.subtitle || ''),
              scenarioKey: t.scenarioKey ? String(t.scenarioKey) : null,
              steps: Array.isArray(t.steps) ? (t.steps as Prisma.InputJsonValue) : Prisma.DbNull,
              sortOrder: Number.isFinite(Number(t.sortOrder)) ? Math.floor(Number(t.sortOrder)) : 0,
              isPublished: t.isPublished !== false,
            },
          });
        }
      }

      if (Array.isArray(data.exercises)) {
        for (const e of data.exercises) {
          if (!e?.id) continue;
          const resolvedLessonId =
            e.lessonId && validLessonIds.has(String(e.lessonId)) ? String(e.lessonId) : null;
          if (!resolvedLessonId && !e.category && !e.challengeSlug) continue;
          await tx.lessonExercise.upsert({
            where: { id: String(e.id) },
            create: {
              id: String(e.id),
              lessonId: resolvedLessonId,
              category: e.category ? String(e.category) : null,
              challengeSlug: e.challengeSlug ? normalizeChallengeSlug(e.challengeSlug) : null,
              title: String(e.title || ''),
              prompt: String(e.prompt || ''),
              exerciseType: String(e.exerciseType || 'SYNTAX_CHECK'),
              validationMode: String(e.validationMode || 'EXACT'),
              expectedAnswer: String(e.expectedAnswer || ''),
              hint: e.hint ? String(e.hint) : null,
              explanation: e.explanation ? String(e.explanation) : null,
              sortOrder: Number.isFinite(Number(e.sortOrder)) ? Math.floor(Number(e.sortOrder)) : 0,
              isPublished: e.isPublished !== false,
            },
            update: {
              lessonId: resolvedLessonId,
              category: e.category ? String(e.category) : null,
              challengeSlug: e.challengeSlug ? normalizeChallengeSlug(e.challengeSlug) : null,
              title: String(e.title || ''),
              prompt: String(e.prompt || ''),
              exerciseType: String(e.exerciseType || 'SYNTAX_CHECK'),
              validationMode: String(e.validationMode || 'EXACT'),
              expectedAnswer: String(e.expectedAnswer || ''),
              hint: e.hint ? String(e.hint) : null,
              explanation: e.explanation ? String(e.explanation) : null,
              sortOrder: Number.isFinite(Number(e.sortOrder)) ? Math.floor(Number(e.sortOrder)) : 0,
              isPublished: e.isPublished !== false,
            },
          });
        }
      }

      if (Array.isArray(data.exerciseAttempts)) {
        const validExIds = new Set(
          (await tx.lessonExercise.findMany({ select: { id: true } })).map((e) => e.id)
        );
        for (const a of data.exerciseAttempts) {
          if (!a?.exerciseId || !a?.userId || !validExIds.has(String(a.exerciseId))) {
            continue;
          }
          const resolvedLessonId =
            a.lessonId && validLessonIds.has(String(a.lessonId)) ? String(a.lessonId) : null;
          await tx.lessonExerciseAttempt.upsert({
            where: {
              exerciseId_userId: { exerciseId: String(a.exerciseId), userId: String(a.userId) },
            },
            create: {
              lessonId: resolvedLessonId,
              exerciseId: String(a.exerciseId),
              userId: String(a.userId),
              isSolved: Boolean(a.isSolved),
              lastAnswer: String(a.lastAnswer || ''),
              attemptsCount: Math.max(0, Number(a.attemptsCount) || 0),
              solvedAt: a.solvedAt ? new Date(a.solvedAt) : null,
            },
            update: {},
          });
        }
      }

      if (Array.isArray(data.quizQuestions)) {
        for (const q of data.quizQuestions) {
          if (!q?.id) continue;
          const resolvedLessonId =
            q.lessonId && validLessonIds.has(String(q.lessonId)) ? String(q.lessonId) : null;
          if (!resolvedLessonId && !q.category && !q.challengeSlug) continue;
          await tx.lessonQuizQuestion.upsert({
            where: { id: String(q.id) },
            create: {
              id: String(q.id),
              lessonId: resolvedLessonId,
              category: q.category ? String(q.category) : null,
              challengeSlug: q.challengeSlug ? normalizeChallengeSlug(q.challengeSlug) : null,
              question: String(q.question || ''),
              options: Array.isArray(q.options) ? q.options : [],
              correctIndex: Number.isInteger(Number(q.correctIndex)) ? Number(q.correctIndex) : 0,
              explanation: q.explanation ? String(q.explanation) : null,
              sortOrder: Number.isFinite(Number(q.sortOrder)) ? Math.floor(Number(q.sortOrder)) : 0,
              isPublished: q.isPublished !== false,
            },
            update: {
              lessonId: resolvedLessonId,
              category: q.category ? String(q.category) : null,
              challengeSlug: q.challengeSlug ? normalizeChallengeSlug(q.challengeSlug) : null,
              question: String(q.question || ''),
              options: Array.isArray(q.options) ? q.options : [],
              correctIndex: Number.isInteger(Number(q.correctIndex)) ? Number(q.correctIndex) : 0,
              explanation: q.explanation ? String(q.explanation) : null,
              sortOrder: Number.isFinite(Number(q.sortOrder)) ? Math.floor(Number(q.sortOrder)) : 0,
              isPublished: q.isPublished !== false,
            },
          });
        }
      }

      if (Array.isArray(data.quizAttempts)) {
        for (const a of data.quizAttempts) {
          if (!a?.id || !a?.userId) continue;
          const resolvedLessonId =
            a.lessonId && validLessonIds.has(String(a.lessonId)) ? String(a.lessonId) : null;
          await tx.lessonQuizAttempt.upsert({
            where: { id: String(a.id) },
            create: {
              id: String(a.id),
              lessonId: resolvedLessonId,
              userId: String(a.userId),
              score: Math.max(0, Number(a.score) || 0),
              totalQuestions: Math.max(0, Number(a.totalQuestions) || 0),
              passed: Boolean(a.passed),
              answers: Array.isArray(a.answers) ? a.answers : [],
              submittedAt: a.submittedAt ? new Date(a.submittedAt) : new Date(),
            },
            update: {},
          });
        }
      }
    });

    res.status(200).json({
      success: true,
      restoredLessons,
      restoredProgress,
    });
  } catch (err) {
    console.error('[InternalLessons] restoreLessonsBackup error:', err);
    res.status(500).json({ error: 'Failed to restore lessons backup' });
  }
};

// POST /api/internal/lessons/sync/challenge-updated
export const syncChallengeUpdated = async (req: Request, res: Response): Promise<void> => {
  try {
    const oldSlug = normalizeChallengeSlug(req.body?.oldSlug);
    const newSlug = normalizeChallengeSlug(req.body?.newSlug);
    const newName = String(req.body?.newName || '').trim().slice(0, 200);
    if (!oldSlug || !newSlug) {
      res.status(400).json({ error: 'Missing oldSlug or newSlug' });
      return;
    }
    const updated = await prisma.lesson.updateMany({
      where: { challengeSlug: oldSlug },
      data: {
        challengeSlug: newSlug,
        ...(newName ? { challengeName: newName } : {}),
      },
    });
    // Sinkronizojmë edhe slug-et sekondare brenda extraChallengeSlugs[].
    const extraMatches = await prisma.lesson.findMany({
      where: { extraChallengeSlugs: { has: oldSlug } },
      select: { id: true, extraChallengeSlugs: true },
    });
    let extraUpdatedCount = 0;
    for (const row of extraMatches) {
      const nextSlugs = sanitizeExtraChallengeSlugs(
        (row.extraChallengeSlugs || []).map((s) => (s.toLowerCase() === oldSlug ? newSlug : s))
      );
      await prisma.lesson.update({
        where: { id: row.id },
        data: { extraChallengeSlugs: nextSlugs },
      });
      extraUpdatedCount += 1;
    }
    res.status(200).json({ success: true, updatedCount: updated.count + extraUpdatedCount });
  } catch (err) {
    console.error('[InternalLessons] syncChallengeUpdated error:', err);
    res.status(500).json({ error: 'Failed to sync challenge update' });
  }
};

// POST /api/internal/lessons/sync/challenge-deleted — ruan mësimin, por heq lidhjen me sfidën e fshirë.
export const syncChallengeDeleted = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawList = Array.isArray(req.body?.slugs)
      ? req.body.slugs
      : req.body?.slug
      ? [req.body.slug]
      : [];
    const slugs = rawList
      .map((s: unknown) => normalizeChallengeSlug(s))
      .filter((s: string | null): s is string => Boolean(s));
    if (slugs.length === 0) {
      res.status(200).json({ success: true, updatedCount: 0 });
      return;
    }
    const slugSet = new Set(slugs);
    const updated = await prisma.lesson.updateMany({
      where: { challengeSlug: { in: slugs } },
      data: { challengeSlug: null, challengeName: null },
    });
    // Heqim slug-et e fshira edhe nga extraChallengeSlugs[].
    const extraMatches = await prisma.lesson.findMany({
      where: { extraChallengeSlugs: { hasSome: slugs } },
      select: { id: true, extraChallengeSlugs: true },
    });
    let extraUpdatedCount = 0;
    for (const row of extraMatches) {
      const nextSlugs = (row.extraChallengeSlugs || []).filter(
        (s) => !slugSet.has(s.toLowerCase())
      );
      await prisma.lesson.update({
        where: { id: row.id },
        data: { extraChallengeSlugs: nextSlugs },
      });
      extraUpdatedCount += 1;
    }
    res.status(200).json({ success: true, updatedCount: updated.count + extraUpdatedCount });
  } catch (err) {
    console.error('[InternalLessons] syncChallengeDeleted error:', err);
    res.status(500).json({ error: 'Failed to sync challenge deletion' });
  }
};

// POST /api/internal/lessons/sync/user-deleted
// - Pastron progresin, ushtrimet dhe kuizet e përdoruesit të fshirë.
// - Artikujt Wiki APPROVED/MERGED ruhen duke u anonimizuar si "Student i arkivuar".
// - Draftet Wiki PENDING/REJECTED të papublikuara fshihen nga databaza.
export const syncUserDeleted = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = String(req.body?.userId || '').trim();
    if (!userId) {
      res.status(200).json({ success: true, deletedCount: 0, anonymizedWikiCount: 0, deletedWikiDraftsCount: 0 });
      return;
    }
    const [deletedProg, deletedEx, deletedQuiz, anonymizedWiki, deletedWikiDrafts] = await Promise.all([
      prisma.lessonProgress.deleteMany({ where: { userId } }),
      prisma.lessonExerciseAttempt.deleteMany({ where: { userId } }),
      prisma.lessonQuizAttempt.deleteMany({ where: { userId } }),
      prisma.lessonWikiEntry.updateMany({
        where: { authorId: userId, status: { in: ['APPROVED', 'MERGED'] } },
        data: {
          authorId: ARCHIVED_AUTHOR_ID,
          authorUsername: ARCHIVED_AUTHOR_USERNAME,
          authorDisplayName: ARCHIVED_AUTHOR_DISPLAY_NAME,
        },
      }),
      prisma.lessonWikiEntry.deleteMany({
        where: { authorId: userId, status: { in: ['PENDING', 'REJECTED'] } },
      }),
    ]);
    res.status(200).json({
      success: true,
      deletedCount: deletedProg.count + deletedEx.count + deletedQuiz.count,
      anonymizedWikiCount: anonymizedWiki.count,
      deletedWikiDraftsCount: deletedWikiDrafts.count,
    });
  } catch (err) {
    console.error('[InternalLessons] syncUserDeleted error:', err);
    res.status(500).json({ error: 'Failed to sync user deletion' });
  }
};
