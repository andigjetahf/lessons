import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { coreBackendClient } from '../services/core-backend-client';
import { ensureLessonsAlphaBackfill, seedStarterLessons } from '../lib/seed';
import { seedStarterLearningContent } from '../lib/learning-seed';
import {
  MAX_LESSON_CONTENT_CHARS,
  decodeAndValidatePdfBase64,
  normalizeChallengeSlug,
  normalizeDifficulty,
  normalizeTeam,
  sanitizeExtraCategories,
  sanitizeExtraChallengeSlugs,
  sanitizeLessonLinks,
} from '../lib/validation';

function serializeAdminLesson(lesson: any) {
  return {
    id: lesson.id,
    title: lesson.title,
    summary: lesson.summary || '',
    content: lesson.content,
    category: lesson.category,
    extraCategories: Array.isArray(lesson.extraCategories) ? lesson.extraCategories : [],
    challengeSlug: lesson.challengeSlug ?? null,
    extraChallengeSlugs: Array.isArray(lesson.extraChallengeSlugs) ? lesson.extraChallengeSlugs : [],
    challengeName: lesson.challengeName ?? null,
    difficulty: lesson.difficulty,
    targetTeam: lesson.targetTeam ?? null,
    links: sanitizeLessonLinks(lesson.links),
    hasPdf: Boolean(lesson.pdfFileName && lesson.pdfSizeBytes),
    pdfFileName: lesson.pdfFileName ?? null,
    pdfSizeBytes: lesson.pdfSizeBytes ?? null,
    isPublished: Boolean(lesson.isPublished),
    shareWithSia: Boolean(lesson.shareWithSia),
    sortOrder: lesson.sortOrder ?? 0,
    completedCount: lesson._count?.progress ?? 0,
    createdBy: lesson.createdBy ?? null,
    createdAt: lesson.createdAt,
    updatedAt: lesson.updatedAt,
  };
}

// GET /api/lessons/admin/list — liston të gjitha mësimet (edhe draft) për panelin e adminit.
export const listAdminLessons = async (_req: Request, res: Response): Promise<void> => {
  try {
    const lessons = await prisma.lesson.findMany({
      select: {
        id: true,
        title: true,
        summary: true,
        content: true,
        category: true,
        extraCategories: true,
        challengeSlug: true,
        extraChallengeSlugs: true,
        challengeName: true,
        difficulty: true,
        targetTeam: true,
        links: true,
        pdfFileName: true,
        pdfSizeBytes: true,
        isPublished: true,
        shareWithSia: true,
        sortOrder: true,
        createdBy: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { progress: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
    });

    const publishedCount = lessons.filter((l) => l.isPublished).length;
    const withPdfCount = lessons.filter((l) => Boolean(l.pdfFileName)).length;
    const sharedWithSiaCount = lessons.filter((l) => l.shareWithSia && l.isPublished).length;

    res.status(200).json({
      lessons: lessons.map(serializeAdminLesson),
      stats: {
        total: lessons.length,
        published: publishedCount,
        withPdf: withPdfCount,
        sharedWithSia: sharedWithSiaCount,
      },
    });
  } catch (err) {
    console.error('[LessonsAdmin] listAdminLessons error:', err);
    res.status(500).json({ error: 'Dështoi leximi i listës së mësimeve.' });
  }
};

// GET /api/lessons/admin/challenges — merr katalogun live të sfidave nga CT 118 për dropdown.
export const listAdminChallengesForLessons = async (_req: Request, res: Response): Promise<void> => {
  try {
    const challenges = await coreBackendClient.getChallengesCatalog(4000, true);
    res.status(200).json({ challenges });
  } catch (err) {
    console.error('[LessonsAdmin] listAdminChallengesForLessons error:', err);
    res.status(500).json({ error: 'Dështoi leximi i sfidave nga Core-Backend.' });
  }
};

// POST /api/lessons/admin — krijon një mësim të ri (tekst/Markdown, PDF opsional, linqe).
export const createAdminLesson = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim().slice(0, 220);
    const summary = String(body.summary || '').trim().slice(0, 500);
    const content = String(body.content || '').trim().slice(0, MAX_LESSON_CONTENT_CHARS);
    const category = String(body.category || 'GENERAL').trim().slice(0, 100) || 'GENERAL';
    const extraCategories = sanitizeExtraCategories(body.extraCategories);
    const challengeSlug = normalizeChallengeSlug(body.challengeSlug);
    const extraChallengeSlugs = sanitizeExtraChallengeSlugs(body.extraChallengeSlugs);
    const difficulty = normalizeDifficulty(body.difficulty);
    const targetTeam = normalizeTeam(body.targetTeam);
    const links = sanitizeLessonLinks(body.links);
    const isPublished = body.isPublished !== false;
    const shareWithSia = body.shareWithSia !== false;
    const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Math.floor(Number(body.sortOrder)) : 0;

    if (!title || title.length < 3) {
      res.status(400).json({ error: 'Titulli i mësimit është i detyrueshëm (min 3 karaktere).' });
      return;
    }

    let pdfFields: {
      pdfFileName?: string | null;
      pdfMimeType?: string | null;
      pdfSizeBytes?: number | null;
      pdfData?: Buffer | null;
    } = {};

    if (body.pdfBase64) {
      const pdfRes = decodeAndValidatePdfBase64(body.pdfBase64, body.pdfFileName);
      if (pdfRes.error || !pdfRes.buffer || !pdfRes.fileName) {
        res.status(400).json({ error: pdfRes.error || 'Skedari PDF nuk është i vlefshëm.' });
        return;
      }
      pdfFields = {
        pdfFileName: pdfRes.fileName,
        pdfMimeType: 'application/pdf',
        pdfSizeBytes: pdfRes.buffer.length,
        pdfData: pdfRes.buffer,
      };
    }

    if (!content && !pdfFields.pdfData) {
      res.status(400).json({ error: 'Shkruani përmbajtjen teorike ose ngarkoni një skedar PDF.' });
      return;
    }

    // Zgjidh emrin e sfidës nga katalogu live i Core-Backend nëse është lidhur me një slug.
    let challengeName: string | null = body.challengeName
      ? String(body.challengeName).trim().slice(0, 200)
      : null;
    if (challengeSlug) {
      const catalog = await coreBackendClient.getChallengesCatalog(3000, false);
      const matched = catalog.find((c) => c.slug.toLowerCase() === challengeSlug);
      if (matched) {
        challengeName = matched.name;
      }
    }

    const created = await prisma.lesson.create({
      data: {
        title,
        summary,
        content: content || `Material teorik PDF: ${pdfFields.pdfFileName}`,
        category,
        extraCategories,
        challengeSlug,
        extraChallengeSlugs,
        challengeName,
        difficulty,
        targetTeam,
        links: links as any,
        ...pdfFields,
        isPublished,
        shareWithSia,
        sortOrder,
        createdBy: req.user?.username || 'admin',
      },
      include: { _count: { select: { progress: true } } },
    });

    res.status(201).json({ lesson: serializeAdminLesson(created) });
  } catch (err) {
    console.error('[LessonsAdmin] createAdminLesson error:', err);
    res.status(500).json({ error: 'Dështoi krijimi i mësimit.' });
  }
};

// PUT /api/lessons/admin/:id — përditëson një mësim (përfshirë zëvendësimin ose heqjen e PDF-së).
export const updateAdminLesson = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lesson.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ error: 'Mësimi nuk u gjet.' });
      return;
    }

    const body = req.body || {};
    const data: Record<string, any> = {};

    if (body.title !== undefined) {
      const title = String(body.title).trim().slice(0, 220);
      if (!title || title.length < 3) {
        res.status(400).json({ error: 'Titulli duhet të ketë minimumi 3 karaktere.' });
        return;
      }
      data.title = title;
    }
    if (body.summary !== undefined) {
      data.summary = String(body.summary).trim().slice(0, 500);
    }
    if (body.content !== undefined) {
      data.content = String(body.content).trim().slice(0, MAX_LESSON_CONTENT_CHARS);
    }
    if (body.category !== undefined) {
      data.category = String(body.category).trim().slice(0, 100) || 'GENERAL';
    }
    if (body.extraCategories !== undefined) {
      data.extraCategories = sanitizeExtraCategories(body.extraCategories);
    }
    if (body.extraChallengeSlugs !== undefined) {
      data.extraChallengeSlugs = sanitizeExtraChallengeSlugs(body.extraChallengeSlugs);
    }
    if (body.difficulty !== undefined) {
      data.difficulty = normalizeDifficulty(body.difficulty);
    }
    if (body.targetTeam !== undefined) {
      data.targetTeam = normalizeTeam(body.targetTeam);
    }
    if (body.links !== undefined) {
      data.links = sanitizeLessonLinks(body.links);
    }
    if (body.isPublished !== undefined) {
      data.isPublished = Boolean(body.isPublished);
    }
    if (body.shareWithSia !== undefined) {
      data.shareWithSia = Boolean(body.shareWithSia);
    }
    if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) {
      data.sortOrder = Math.floor(Number(body.sortOrder));
    }

    if (body.challengeSlug !== undefined) {
      const slug = normalizeChallengeSlug(body.challengeSlug);
      data.challengeSlug = slug;
      if (!slug) {
        data.challengeName = null;
      } else {
        const catalog = await coreBackendClient.getChallengesCatalog(3000, false);
        const matched = catalog.find((c) => c.slug.toLowerCase() === slug);
        data.challengeName = matched?.name ?? (body.challengeName ? String(body.challengeName).trim().slice(0, 200) : existing.challengeName);
      }
    }

    if (body.removePdf === true) {
      data.pdfFileName = null;
      data.pdfMimeType = null;
      data.pdfSizeBytes = null;
      data.pdfData = null;
    } else if (body.pdfBase64) {
      const pdfRes = decodeAndValidatePdfBase64(body.pdfBase64, body.pdfFileName);
      if (pdfRes.error || !pdfRes.buffer || !pdfRes.fileName) {
        res.status(400).json({ error: pdfRes.error || 'Skedari PDF nuk është i vlefshëm.' });
        return;
      }
      data.pdfFileName = pdfRes.fileName;
      data.pdfMimeType = 'application/pdf';
      data.pdfSizeBytes = pdfRes.buffer.length;
      data.pdfData = pdfRes.buffer;
    }

    const updated = await prisma.lesson.update({
      where: { id: existing.id },
      data,
      include: { _count: { select: { progress: true } } },
    });

    res.status(200).json({ lesson: serializeAdminLesson(updated) });
  } catch (err) {
    console.error('[LessonsAdmin] updateAdminLesson error:', err);
    res.status(500).json({ error: 'Dështoi përditësimi i mësimit.' });
  }
};

// DELETE /api/lessons/admin/:id
export const deleteAdminLesson = async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await prisma.lesson.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ error: 'Mësimi nuk u gjet.' });
      return;
    }
    await prisma.lesson.delete({ where: { id: existing.id } });
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('[LessonsAdmin] deleteAdminLesson error:', err);
    res.status(500).json({ error: 'Dështoi fshirja e mësimit.' });
  }
};

// POST /api/lessons/admin/seed-defaults — shton mësimet fillestare që mungojnë (idempotent).
export const seedAdminDefaultLessons = async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await seedStarterLessons(req.user?.username || 'admin-seed');
    const learning = await seedStarterLearningContent();
    await ensureLessonsAlphaBackfill();
    res.status(200).json({
      success: true,
      inserted: result.inserted,
      skipped: result.skipped,
      ...learning,
      message: `Mësime: +${result.inserted} (${result.skipped} ekz.). Tutoriale: +${learning.tutorialsInserted}, Ushtrime: +${learning.exercisesInserted}, Test: +${learning.quizzesInserted}, Wiki: +${learning.wikiInserted}.`,
    });
  } catch (err) {
    console.error('[LessonsAdmin] seedAdminDefaultLessons error:', err);
    res.status(500).json({ error: 'Dështoi ngarkimi i mësimeve fillestare.' });
  }
};
