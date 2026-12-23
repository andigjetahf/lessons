import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import {
  WIKI_APPROVAL_REWARD_POINTS,
  getWikiStatusSortPriority,
  isEligibleForWikiReward,
  isSafeExerciseRegex,
  normalizeExerciseType,
  normalizeValidationMode,
  sanitizeQuizOptions,
} from '../lib/learning-validation';
import { normalizeChallengeSlug } from '../lib/validation';
import { coreBackendClient } from '../services/core-backend-client';

// Ndihmës i brendshëm: kryen claim atomik & akordon +200 pikë te CT 118 për një kontribut Wiki (vetëm USER/CTFTester).
async function tryAwardWikiReward(entry: {
  id: string;
  lessonId: string | null;
  title: string;
  authorId: string;
  authorUsername: string;
  rewardAwarded: boolean;
}): Promise<{
  rewardAwarded: boolean;
  rewardPoints: number;
  rewardWarning?: string;
  rewardSkippedReason?: string;
}> {
  if (!isEligibleForWikiReward({
    authorId: entry.authorId,
    authorUsername: entry.authorUsername,
    rewardAwarded: entry.rewardAwarded,
  })) {
    return {
      rewardAwarded: Boolean(entry.rewardAwarded),
      rewardPoints: entry.rewardAwarded ? WIKI_APPROVAL_REWARD_POINTS : 0,
      rewardSkippedReason: 'Kontributi nuk kualifikohet për shpërblim (sistem/arkivuar ose i shpërblyer më parë).',
    };
  }

  // Kontrollo rolin live te core-backend për të përjashtuar rreptësisht ADMIN.
  const users = await coreBackendClient.getUsersSnapshot(3000, false).catch(() => null);
  const authorSnap = users?.find((u) => u.id === entry.authorId);
  if (authorSnap && authorSnap.role === 'ADMIN') {
    return {
      rewardAwarded: false,
      rewardPoints: 0,
      rewardSkippedReason: 'Kontributet e krijuara nga ADMIN përjashtohen nga shpërblimi +200 pikë.',
    };
  }

  const claim = await prisma.lessonWikiEntry.updateMany({
    where: { id: entry.id, rewardAwarded: false },
    data: { rewardAwarded: true, rewardedAt: new Date(), rewardPoints: WIKI_APPROVAL_REWARD_POINTS },
  });
  if (claim.count !== 1) {
    return { rewardAwarded: true, rewardPoints: WIKI_APPROVAL_REWARD_POINTS };
  }

  try {
    const res = await coreBackendClient.awardWikiPoints({
      userId: entry.authorId,
      wikiEntryId: entry.id,
      title: entry.title,
      lessonId: entry.lessonId,
    });
    if (res.skipped) {
      await prisma.lessonWikiEntry.update({
        where: { id: entry.id },
        data: { rewardAwarded: false, rewardedAt: null, rewardPoints: 0, rewardAdjustmentId: null },
      });
      return {
        rewardAwarded: false,
        rewardPoints: 0,
        rewardSkippedReason: res.reason,
      };
    }
    await prisma.lessonWikiEntry.update({
      where: { id: entry.id },
      data: {
        rewardAwarded: true,
        rewardPoints: res.awardedPoints ?? WIKI_APPROVAL_REWARD_POINTS,
        rewardAdjustmentId: res.adjustmentId ?? null,
      },
    });
    return {
      rewardAwarded: true,
      rewardPoints: res.awardedPoints ?? WIKI_APPROVAL_REWARD_POINTS,
    };
  } catch (err: any) {
    await prisma.lessonWikiEntry
      .update({
        where: { id: entry.id },
        data: { rewardAwarded: false, rewardedAt: null, rewardPoints: 0 },
      })
      .catch(() => null);
    console.warn(`[LearningAdmin] Failed to award wiki +${WIKI_APPROVAL_REWARD_POINTS} pts for entry=${entry.id}:`, err?.message || err);
    return {
      rewardAwarded: false,
      rewardPoints: 0,
      rewardWarning: `Artikulli u miratua, por shpërblimi +${WIKI_APPROVAL_REWARD_POINTS} pikë nuk u sinkronizua ende me serverin kryesor.`,
    };
  }
}

// ============================================================================
// ADMIN — WIKI MODERATION (Miratim / Editim / Refuzim / Fshirje)
// ============================================================================

// GET /api/lessons/admin/wiki?status=PENDING|APPROVED|MERGED|REJECTED|ALL&category=...&challengeSlug=...
export const listAdminWikiEntries = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawStatus = String(req.query.status || 'ALL').trim().toUpperCase();
    const categoryFilter = String(req.query.category || '').trim();
    const slugFilter = normalizeChallengeSlug(req.query.challengeSlug);
    const where: Record<string, any> = {};
    if (
      rawStatus === 'PENDING' ||
      rawStatus === 'APPROVED' ||
      rawStatus === 'MERGED' ||
      rawStatus === 'REJECTED'
    ) {
      where.status = rawStatus;
    }
    if (categoryFilter) {
      where.category = categoryFilter;
    }
    if (slugFilter) {
      where.challengeSlug = slugFilter;
    }

    const rawEntries = await prisma.lessonWikiEntry.findMany({
      where,
      include: {
        lesson: { select: { id: true, title: true, category: true } },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });

    // Renditje e saktë me prioritet: PENDING -> APPROVED -> MERGED -> REJECTED, pastaj updatedAt desc.
    const entries = rawEntries.sort((a, b) => {
      const pDiff = getWikiStatusSortPriority(a.status) - getWikiStatusSortPriority(b.status);
      if (pDiff !== 0) return pDiff;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    // Merr titujt origjinalë për propozimet e editimit (`parentEntryId`).
    const parentIds = Array.from(
      new Set(entries.map((e) => e.parentEntryId).filter((id): id is string => Boolean(id)))
    );
    const parents =
      parentIds.length > 0
        ? await prisma.lessonWikiEntry.findMany({
            where: { id: { in: parentIds } },
            select: { id: true, title: true, content: true },
          })
        : [];
    const parentMap = new Map(parents.map((p) => [p.id, p]));

    const pendingCount = await prisma.lessonWikiEntry.count({ where: { status: 'PENDING' } });

    res.status(200).json({
      entries: entries.map((e) => ({
        ...e,
        parentEntry: e.parentEntryId ? parentMap.get(e.parentEntryId) ?? null : null,
      })),
      pendingCount,
      wikiApprovalRewardPoints: WIKI_APPROVAL_REWARD_POINTS,
    });
  } catch (err) {
    console.error('[LearningAdmin] listAdminWikiEntries error:', err);
    res.status(500).json({ error: 'Dështoi leximi i artikujve Wiki.' });
  }
};

// POST /api/lessons/admin/wiki/:entryId/review
// Admini mund të bëjë editime të vogla direkte (`title`, `content`, `category`, `challengeSlug`) para publikimit.
// Miratimi i një editimi (`parentEntryId`) përditëson artikullin origjinal `APPROVED` dhe kalon draftin në `MERGED`
// (duke ruajtur autorin origjinal & gjurmën e shpërblimit +200 pikë).
export const reviewAdminWikiEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const decision = String(req.body?.decision || '').trim().toUpperCase();
    const adminNote = String(req.body?.adminNote || '').trim().slice(0, 500) || null;
    if (decision !== 'APPROVE' && decision !== 'REJECT') {
      res.status(400).json({ error: 'Vendimi duhet të jetë APPROVE ose REJECT.' });
      return;
    }

    const entry = await prisma.lessonWikiEntry.findUnique({
      where: { id: req.params.entryId },
    });
    if (!entry) {
      res.status(404).json({ error: 'Shënimi Wiki nuk u gjet.' });
      return;
    }

    const reviewer = req.user?.username || 'admin';
    const now = new Date();

    if (decision === 'REJECT') {
      // Mos lejo refuzimin e një shënimi të miratuar ose të bashkuar, pasi autori i ka marrë tashmë +200 pikët.
      if (entry.status === 'APPROVED' || entry.status === 'MERGED') {
        res.status(400).json({
          error:
            'Nuk mund të refuzohet një shënim Wiki tashmë i miratuar ose i bashkuar (autori i ka marrë tashmë +200 pikët). Mund ta editoni përmbajtjen e tij nëse nevojitet.',
        });
        return;
      }
      const updated = await prisma.lessonWikiEntry.update({
        where: { id: entry.id },
        data: { status: 'REJECTED', adminNote, reviewedBy: reviewer, reviewedAt: now },
      });
      res.status(200).json({ entry: updated, message: 'Propozimi Wiki u refuzua.' });
      return;
    }

    // Editime opsionale direkte nga Admini para miratimit (autori origjinal ruhet i pandryshuar!)
    const finalTitle =
      req.body?.title !== undefined ? String(req.body.title).trim().slice(0, 200) : entry.title;
    const finalContent =
      req.body?.content !== undefined ? String(req.body.content).trim().slice(0, 25_000) : entry.content;
    if (finalTitle.length < 3 || finalContent.length < 10) {
      res.status(400).json({ error: 'Titulli (min 3) dhe përmbajtja (min 10) janë të detyrueshme.' });
      return;
    }
    const finalCategory =
      req.body?.category !== undefined
        ? String(req.body.category || '').trim().slice(0, 100) || null
        : entry.category;
    const finalSlug =
      req.body?.challengeSlug !== undefined
        ? normalizeChallengeSlug(req.body.challengeSlug)
        : entry.challengeSlug;
    const editedByAdmin =
      entry.editedByAdmin || finalTitle !== entry.title || finalContent !== entry.content;

    // APPROVE — Propozim editimi (`parentEntryId`): përditëso prindin dhe kalo draftin në `MERGED`
    if (entry.parentEntryId) {
      const parent = await prisma.lessonWikiEntry.findUnique({
        where: { id: entry.parentEntryId },
      });
      if (parent) {
        const merged = await prisma.$transaction(async (tx) => {
          const updatedParent = await tx.lessonWikiEntry.update({
            where: { id: parent.id },
            data: {
              title: finalTitle,
              content: finalContent,
              category: finalCategory ?? parent.category,
              // Vala C: ruaj lidhjen ekzistuese të prindit me sfidën nëse drafti ka challengeSlug: null.
              challengeSlug: finalSlug ?? parent.challengeSlug,
              editedByAdmin,
              adminNote,
              reviewedBy: reviewer,
              reviewedAt: now,
              status: 'APPROVED',
            },
          });
          await tx.lessonWikiEntry.update({
            where: { id: entry.id },
            data: {
              title: finalTitle,
              content: finalContent,
              category: finalCategory,
              challengeSlug: finalSlug,
              status: 'MERGED',
              editedByAdmin,
              adminNote,
              reviewedBy: reviewer,
              reviewedAt: now,
            },
          });
          return updatedParent;
        });

        const reward = await tryAwardWikiReward({
          id: entry.id,
          lessonId: entry.lessonId,
          title: finalTitle,
          authorId: entry.authorId,
          authorUsername: entry.authorUsername,
          rewardAwarded: entry.rewardAwarded,
        });

        res.status(200).json({
          entry: merged,
          rewardAwarded: reward.rewardAwarded,
          rewardPoints: reward.rewardPoints,
          ...(reward.rewardWarning ? { rewardWarning: reward.rewardWarning } : {}),
          message: reward.rewardAwarded
            ? `Editimi u miratua (${editedByAdmin ? 'me redaktim nga Admini' : 'direkt'}) dhe autorit iu shtuan +${reward.rewardPoints} pikë!`
            : 'Editimi u miratua dhe u publikua mbi artikullin origjinal.',
        });
        return;
      }
    }

    // APPROVE — Artikull i ri
    const published = await prisma.lessonWikiEntry.update({
      where: { id: entry.id },
      data: {
        title: finalTitle,
        content: finalContent,
        category: finalCategory,
        challengeSlug: finalSlug,
        status: 'APPROVED',
        parentEntryId: null,
        editedByAdmin,
        adminNote,
        reviewedBy: reviewer,
        reviewedAt: now,
      },
    });

    const reward = await tryAwardWikiReward({
      id: published.id,
      lessonId: published.lessonId,
      title: published.title,
      authorId: published.authorId,
      authorUsername: published.authorUsername,
      rewardAwarded: published.rewardAwarded,
    });

    res.status(200).json({
      entry: {
        ...published,
        rewardAwarded: reward.rewardAwarded,
        rewardPoints: reward.rewardPoints,
      },
      rewardAwarded: reward.rewardAwarded,
      rewardPoints: reward.rewardPoints,
      ...(reward.rewardWarning ? { rewardWarning: reward.rewardWarning } : {}),
      message: reward.rewardAwarded
        ? `Artikulli Wiki u miratua (${editedByAdmin ? 'me redaktim nga Admini' : 'direkt'}) dhe autorit iu shtuan +${reward.rewardPoints} pikë!`
        : 'Artikulli Wiki u miratua për publikun.',
    });
  } catch (err) {
    console.error('[LearningAdmin] reviewAdminWikiEntry error:', err);
    res.status(500).json({ error: 'Dështoi shqyrtimi i artikullit Wiki.' });
  }
};

// POST /api/lessons/admin/wiki/:entryId/retry-reward — riprovon akordimin +200 pikë nëse CT 118 ishte offline.
export const retryAdminWikiReward = async (req: Request, res: Response): Promise<void> => {
  try {
    const entry = await prisma.lessonWikiEntry.findUnique({ where: { id: req.params.entryId } });
    if (!entry) {
      res.status(404).json({ error: 'Shënimi Wiki nuk u gjet.' });
      return;
    }
    if (entry.status !== 'APPROVED' && entry.status !== 'MERGED') {
      res.status(400).json({ error: 'Shpërblimi mund të riprovohet vetëm për artikuj APPROVED/MERGED.' });
      return;
    }
    const reward = await tryAwardWikiReward({
      id: entry.id,
      lessonId: entry.lessonId,
      title: entry.title,
      authorId: entry.authorId,
      authorUsername: entry.authorUsername,
      rewardAwarded: entry.rewardAwarded,
    });
    res.status(200).json({
      ...reward,
      message: reward.rewardAwarded
        ? `Shpërblimi +${reward.rewardPoints} pikë u sinkronizua me sukses.`
        : reward.rewardWarning || reward.rewardSkippedReason || 'Shpërblimi nuk u aplikua.',
    });
  } catch (err) {
    console.error('[LearningAdmin] retryAdminWikiReward error:', err);
    res.status(500).json({ error: 'Dështoi riprovimi i shpërblimit Wiki.' });
  }
};

// DELETE /api/lessons/admin/wiki/:entryId
export const deleteAdminWikiEntry = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lessonWikiEntry.findUnique({
      where: { id: req.params.entryId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Shënimi Wiki nuk u gjet.' });
      return;
    }
    await prisma.lessonWikiEntry.deleteMany({
      where: { OR: [{ id: existing.id }, { parentEntryId: existing.id }] },
    });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('[LearningAdmin] deleteAdminWikiEntry error:', err);
    res.status(500).json({ error: 'Dështoi fshirja e shënimit Wiki.' });
  }
};

// ============================================================================
// ADMIN — TUTORIALE (CRUD)
// ============================================================================

export const listAdminTutorials = async (req: Request, res: Response): Promise<void> => {
  try {
    const tutorials = await prisma.lessonTutorial.findMany({
      where: { lessonId: req.params.lessonId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    res.status(200).json({ tutorials });
  } catch (err) {
    console.error('[LearningAdmin] listAdminTutorials error:', err);
    res.status(500).json({ error: 'Dështoi leximi i tutorialeve.' });
  }
};

export const createAdminTutorial = async (req: Request, res: Response): Promise<void> => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.lessonId },
      select: { id: true, category: true, challengeSlug: true },
    });
    if (!lesson) {
      res.status(404).json({ error: 'Mësimi nuk u gjet.' });
      return;
    }
    const b = req.body || {};
    const title = String(b.title || '').trim().slice(0, 200);
    const subtitle = String(b.subtitle || '').trim().slice(0, 500);
    const scenarioKey = b.scenarioKey ? String(b.scenarioKey).trim().slice(0, 80) : null;
    const category =
      b.category !== undefined ? String(b.category || '').trim().slice(0, 100) || null : lesson.category;
    const challengeSlug =
      b.challengeSlug !== undefined
        ? normalizeChallengeSlug(b.challengeSlug)
        : lesson.challengeSlug ?? null;
    const steps = Array.isArray(b.steps) ? b.steps : null;
    const sortOrder = Number.isFinite(Number(b.sortOrder)) ? Math.floor(Number(b.sortOrder)) : 0;
    const isPublished = b.isPublished !== false;

    if (!title) {
      res.status(400).json({ error: 'Titulli i tutorialit është i detyrueshëm.' });
      return;
    }

    const created = await prisma.lessonTutorial.create({
      data: {
        lessonId: lesson.id,
        category,
        challengeSlug,
        title,
        subtitle,
        scenarioKey,
        steps: steps !== null ? (steps as Prisma.InputJsonValue) : Prisma.DbNull,
        sortOrder,
        isPublished,
      },
    });
    res.status(201).json({ tutorial: created });
  } catch (err) {
    console.error('[LearningAdmin] createAdminTutorial error:', err);
    res.status(500).json({ error: 'Dështoi krijimi i tutorialit.' });
  }
};

export const updateAdminTutorial = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lessonTutorial.findUnique({ where: { id: req.params.tutorialId } });
    if (!existing) {
      res.status(404).json({ error: 'Tutoriali nuk u gjet.' });
      return;
    }
    const b = req.body || {};
    const updated = await prisma.lessonTutorial.update({
      where: { id: existing.id },
      data: {
        ...(b.title !== undefined ? { title: String(b.title).trim().slice(0, 200) } : {}),
        ...(b.subtitle !== undefined ? { subtitle: String(b.subtitle || '').trim().slice(0, 500) } : {}),
        ...(b.scenarioKey !== undefined
          ? { scenarioKey: b.scenarioKey ? String(b.scenarioKey).trim().slice(0, 80) : null }
          : {}),
        ...(b.category !== undefined
          ? { category: String(b.category || '').trim().slice(0, 100) || null }
          : {}),
        ...(b.challengeSlug !== undefined
          ? { challengeSlug: normalizeChallengeSlug(b.challengeSlug) }
          : {}),
        ...(b.steps !== undefined
          ? { steps: Array.isArray(b.steps) ? (b.steps as Prisma.InputJsonValue) : Prisma.DbNull }
          : {}),
        ...(b.sortOrder !== undefined && Number.isFinite(Number(b.sortOrder))
          ? { sortOrder: Math.floor(Number(b.sortOrder)) }
          : {}),
        ...(b.isPublished !== undefined ? { isPublished: Boolean(b.isPublished) } : {}),
      },
    });
    res.status(200).json({ tutorial: updated });
  } catch (err) {
    console.error('[LearningAdmin] updateAdminTutorial error:', err);
    res.status(500).json({ error: 'Dështoi përditësimi i tutorialit.' });
  }
};

export const deleteAdminTutorial = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lessonTutorial.findUnique({
      where: { id: req.params.tutorialId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Tutoriali nuk u gjet.' });
      return;
    }
    await prisma.lessonTutorial.delete({ where: { id: existing.id } });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('[LearningAdmin] deleteAdminTutorial error:', err);
    res.status(500).json({ error: 'Dështoi fshirja e tutorialit.' });
  }
};

// ============================================================================
// ADMIN — USHTRIME (CRUD)
// ============================================================================

// GET /api/lessons/admin/:lessonId/exercises
export const listAdminExercises = async (req: Request, res: Response): Promise<void> => {
  try {
    const exercises = await prisma.lessonExercise.findMany({
      where: { lessonId: req.params.lessonId },
      include: { _count: { select: { attempts: true } } },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    res.status(200).json({ exercises });
  } catch (err) {
    console.error('[LearningAdmin] listAdminExercises error:', err);
    res.status(500).json({ error: 'Dështoi leximi i ushtrimeve.' });
  }
};

// POST /api/lessons/admin/:lessonId/exercises
export const createAdminExercise = async (req: Request, res: Response): Promise<void> => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.lessonId },
      select: { id: true, category: true, challengeSlug: true },
    });
    if (!lesson) {
      res.status(404).json({ error: 'Mësimi nuk u gjet.' });
      return;
    }
    const b = req.body || {};
    const title = String(b.title || '').trim().slice(0, 200);
    const prompt = String(b.prompt || '').trim().slice(0, 4000);
    const exerciseType = normalizeExerciseType(b.exerciseType);
    const validationMode = normalizeValidationMode(b.validationMode, exerciseType);
    const expectedAnswer = String(b.expectedAnswer || '').trim().slice(0, 500);
    const hint = String(b.hint || '').trim().slice(0, 500) || null;
    const explanation = String(b.explanation || '').trim().slice(0, 1500) || null;
    const category =
      b.category !== undefined ? String(b.category || '').trim().slice(0, 100) || null : lesson.category;
    const challengeSlug =
      b.challengeSlug !== undefined
        ? normalizeChallengeSlug(b.challengeSlug)
        : lesson.challengeSlug ?? null;
    const sortOrder = Number.isFinite(Number(b.sortOrder)) ? Math.floor(Number(b.sortOrder)) : 0;
    const isPublished = b.isPublished !== false;

    if (!title || !prompt || !expectedAnswer) {
      res.status(400).json({ error: 'Titulli, kërkesa dhe përgjigjja e pritur janë të detyrueshme.' });
      return;
    }
    // Vala C: refuzo regex të pasigurt (ReDoS) ose sintaksisht të gabuar që në ruajtje.
    if (validationMode === 'REGEX' && !isSafeExerciseRegex(expectedAnswer)) {
      res.status(400).json({
        error: 'Shprehja REGEX është e pavlefshme, shumë e gjatë (>250) ose përmban kuantifikues të rrezikshëm.',
      });
      return;
    }

    const created = await prisma.lessonExercise.create({
      data: {
        lessonId: lesson.id,
        category,
        challengeSlug,
        title,
        prompt,
        exerciseType,
        validationMode,
        expectedAnswer,
        hint,
        explanation,
        sortOrder,
        isPublished,
      },
    });
    res.status(201).json({ exercise: created });
  } catch (err) {
    console.error('[LearningAdmin] createAdminExercise error:', err);
    res.status(500).json({ error: 'Dështoi krijimi i ushtrimit.' });
  }
};

// PUT /api/lessons/admin/exercises/:exerciseId
export const updateAdminExercise = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lessonExercise.findUnique({
      where: { id: req.params.exerciseId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Ushtrimi nuk u gjet.' });
      return;
    }
    const b = req.body || {};
    const nextType =
      b.exerciseType !== undefined
        ? normalizeExerciseType(b.exerciseType)
        : normalizeExerciseType(existing.exerciseType);

    const nextMode =
      b.validationMode !== undefined
        ? normalizeValidationMode(b.validationMode, nextType)
        : normalizeValidationMode(existing.validationMode, nextType);
    const nextExpected =
      b.expectedAnswer !== undefined
        ? String(b.expectedAnswer).trim().slice(0, 500)
        : existing.expectedAnswer;
    // Vala C: refuzo regex të pasigurt (ReDoS) ose sintaksisht të gabuar edhe gjatë përditësimit.
    if (nextMode === 'REGEX' && !isSafeExerciseRegex(nextExpected)) {
      res.status(400).json({
        error: 'Shprehja REGEX është e pavlefshme, shumë e gjatë (>250) ose përmban kuantifikues të rrezikshëm.',
      });
      return;
    }

    const updated = await prisma.lessonExercise.update({
      where: { id: existing.id },
      data: {
        ...(b.title !== undefined ? { title: String(b.title).trim().slice(0, 200) } : {}),
        ...(b.category !== undefined
          ? { category: String(b.category || '').trim().slice(0, 100) || null }
          : {}),
        ...(b.challengeSlug !== undefined
          ? { challengeSlug: normalizeChallengeSlug(b.challengeSlug) }
          : {}),
        ...(b.prompt !== undefined ? { prompt: String(b.prompt).trim().slice(0, 4000) } : {}),
        exerciseType: nextType,
        ...(b.validationMode !== undefined
          ? { validationMode: nextMode }
          : {}),
        ...(b.expectedAnswer !== undefined
          ? { expectedAnswer: nextExpected }
          : {}),
        ...(b.hint !== undefined ? { hint: String(b.hint || '').trim().slice(0, 500) || null } : {}),
        ...(b.explanation !== undefined
          ? { explanation: String(b.explanation || '').trim().slice(0, 1500) || null }
          : {}),
        ...(b.sortOrder !== undefined && Number.isFinite(Number(b.sortOrder))
          ? { sortOrder: Math.floor(Number(b.sortOrder)) }
          : {}),
        ...(b.isPublished !== undefined ? { isPublished: Boolean(b.isPublished) } : {}),
      },
    });
    res.status(200).json({ exercise: updated });
  } catch (err) {
    console.error('[LearningAdmin] updateAdminExercise error:', err);
    res.status(500).json({ error: 'Dështoi përditësimi i ushtrimit.' });
  }
};

// DELETE /api/lessons/admin/exercises/:exerciseId
export const deleteAdminExercise = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lessonExercise.findUnique({
      where: { id: req.params.exerciseId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Ushtrimi nuk u gjet.' });
      return;
    }
    await prisma.lessonExercise.delete({ where: { id: existing.id } });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('[LearningAdmin] deleteAdminExercise error:', err);
    res.status(500).json({ error: 'Dështoi fshirja e ushtrimit.' });
  }
};

// ============================================================================
// ADMIN — TEST / QUIZ (CRUD)
// ============================================================================

// GET /api/lessons/admin/:lessonId/quiz
export const listAdminQuizQuestions = async (req: Request, res: Response): Promise<void> => {
  try {
    const questions = await prisma.lessonQuizQuestion.findMany({
      where: { lessonId: req.params.lessonId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    res.status(200).json({ questions });
  } catch (err) {
    console.error('[LearningAdmin] listAdminQuizQuestions error:', err);
    res.status(500).json({ error: 'Dështoi leximi i pyetjeve të testit.' });
  }
};

// POST /api/lessons/admin/:lessonId/quiz
export const createAdminQuizQuestion = async (req: Request, res: Response): Promise<void> => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.lessonId },
      select: { id: true, category: true, challengeSlug: true },
    });
    if (!lesson) {
      res.status(404).json({ error: 'Mësimi nuk u gjet.' });
      return;
    }
    const b = req.body || {};
    const question = String(b.question || '').trim().slice(0, 1500);
    const options = sanitizeQuizOptions(b.options);
    const correctIndex = Number(b.correctIndex);
    const explanation = String(b.explanation || '').trim().slice(0, 1500) || null;
    const category =
      b.category !== undefined ? String(b.category || '').trim().slice(0, 100) || null : lesson.category;
    const challengeSlug =
      b.challengeSlug !== undefined
        ? normalizeChallengeSlug(b.challengeSlug)
        : lesson.challengeSlug ?? null;
    const sortOrder = Number.isFinite(Number(b.sortOrder)) ? Math.floor(Number(b.sortOrder)) : 0;
    const isPublished = b.isPublished !== false;

    if (!question || options.length < 2) {
      res.status(400).json({ error: 'Shkruani pyetjen dhe minimumi 2 alternativa.' });
      return;
    }
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      res.status(400).json({ error: 'Zgjidhni alternativën e saktë.' });
      return;
    }

    const created = await prisma.lessonQuizQuestion.create({
      data: {
        lessonId: lesson.id,
        category,
        challengeSlug,
        question,
        options,
        correctIndex,
        explanation,
        sortOrder,
        isPublished,
      },
    });
    res.status(201).json({ question: created });
  } catch (err) {
    console.error('[LearningAdmin] createAdminQuizQuestion error:', err);
    res.status(500).json({ error: 'Dështoi krijimi i pyetjes.' });
  }
};

// PUT /api/lessons/admin/quiz/:questionId
export const updateAdminQuizQuestion = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lessonQuizQuestion.findUnique({
      where: { id: req.params.questionId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Pyetja nuk u gjet.' });
      return;
    }
    const b = req.body || {};
    const nextOptions =
      b.options !== undefined
        ? sanitizeQuizOptions(b.options)
        : Array.isArray(existing.options)
        ? (existing.options as string[])
        : [];
    const nextCorrect = b.correctIndex !== undefined ? Number(b.correctIndex) : existing.correctIndex;

    if (nextOptions.length < 2) {
      res.status(400).json({ error: 'Duhen minimumi 2 alternativa.' });
      return;
    }
    if (!Number.isInteger(nextCorrect) || nextCorrect < 0 || nextCorrect >= nextOptions.length) {
      res.status(400).json({ error: 'Indeksi i përgjigjes së saktë është jashtë kufijve.' });
      return;
    }

    const updated = await prisma.lessonQuizQuestion.update({
      where: { id: existing.id },
      data: {
        ...(b.question !== undefined ? { question: String(b.question).trim().slice(0, 1500) } : {}),
        ...(b.category !== undefined
          ? { category: String(b.category || '').trim().slice(0, 100) || null }
          : {}),
        ...(b.challengeSlug !== undefined
          ? { challengeSlug: normalizeChallengeSlug(b.challengeSlug) }
          : {}),
        options: nextOptions,
        correctIndex: nextCorrect,
        ...(b.explanation !== undefined
          ? { explanation: String(b.explanation || '').trim().slice(0, 1500) || null }
          : {}),
        ...(b.sortOrder !== undefined && Number.isFinite(Number(b.sortOrder))
          ? { sortOrder: Math.floor(Number(b.sortOrder)) }
          : {}),
        ...(b.isPublished !== undefined ? { isPublished: Boolean(b.isPublished) } : {}),
      },
    });
    res.status(200).json({ question: updated });
  } catch (err) {
    console.error('[LearningAdmin] updateAdminQuizQuestion error:', err);
    res.status(500).json({ error: 'Dështoi përditësimi i pyetjes.' });
  }
};

// DELETE /api/lessons/admin/quiz/:questionId
export const deleteAdminQuizQuestion = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lessonQuizQuestion.findUnique({
      where: { id: req.params.questionId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Pyetja nuk u gjet.' });
      return;
    }
    await prisma.lessonQuizQuestion.delete({ where: { id: existing.id } });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('[LearningAdmin] deleteAdminQuizQuestion error:', err);
    res.status(500).json({ error: 'Dështoi fshirja e pyetjes.' });
  }
};
