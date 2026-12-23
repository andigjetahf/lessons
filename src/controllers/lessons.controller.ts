import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { resolveLiveUserProfile } from '../middleware/auth';
import {
  canUserAccessLesson,
  getDifficultyRank,
  sanitizeLessonLinks,
  sanitizePdfFileName,
} from '../lib/validation';
import {
  LESSON_REWARD_POINTS,
  WIKI_APPROVAL_REWARD_POINTS,
  type LessonProgressSummary,
} from '../lib/learning-validation';
import {
  buildUserProgressSummaryMap,
  recalculateAndPersistLessonProgress,
} from '../services/lesson-progress.service';

// Formaton një mësim pa ekspozuar buffer-in binar `pdfData` në përgjigjet JSON.
function serializeStudentLesson(lesson: any, progress?: LessonProgressSummary) {
  const fallbackProgress: LessonProgressSummary = progress || {
    progressPercent: 0,
    activeSectionsCount: 2,
    curriculumRead: false,
    wikiRead: false,
    tutorialRead: false,
    isUnlocked: false,
    rewardAwarded: false,
    rewardedAt: null,
    sections: {
      curriculum: { active: true, done: false },
      wiki: { active: false, done: false, count: 0 },
      tutorial: { active: true, done: false },
      exercises: { active: false, done: false, solved: 0, total: 0 },
      quiz: { active: false, done: false, passed: false, total: 0 },
    },
  };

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
    shareWithSia: Boolean(lesson.shareWithSia),
    sortOrder: lesson.sortOrder ?? 0,
    // `isCompleted` pasqyron përfundimin real (>75% ose shpërblimi i marrë një herë).
    isCompleted: fallbackProgress.isUnlocked,
    progressPercent: fallbackProgress.progressPercent,
    isUnlocked: fallbackProgress.isUnlocked,
    curriculumRead: fallbackProgress.curriculumRead,
    wikiRead: fallbackProgress.wikiRead,
    tutorialRead: fallbackProgress.tutorialRead,
    rewardAwarded: fallbackProgress.rewardAwarded,
    rewardedAt: fallbackProgress.rewardedAt,
    sections: fallbackProgress.sections,
    updatedAt: lesson.updatedAt,
  };
}

// GET /api/lessons — kthen mësimet e publikuara të filtruara sipas nivelit/ekipit të studentit.
export const listStudentLessons = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  try {
    const profile = await resolveLiveUserProfile(req);
    const lessons = await prisma.lesson.findMany({
      where: { isPublished: true },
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
        shareWithSia: true,
        sortOrder: true,
        updatedAt: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const filtered = lessons
      .filter((l) =>
        canUserAccessLesson({
          role: profile.role,
          isTester: profile.isTester,
          userLevel: profile.level,
          userTeam: profile.team,
          lessonDifficulty: l.difficulty,
          lessonTargetTeam: l.targetTeam,
        })
      )
      .sort(
        (a, b) =>
          (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
          getDifficultyRank(a.difficulty) - getDifficultyRank(b.difficulty) ||
          a.title.localeCompare(b.title)
      );

    const progressMap = await buildUserProgressSummaryMap(
      req.user.id,
      filtered.map((l) => l.id)
    );

    const accessible = filtered.map((l) => serializeStudentLesson(l, progressMap.get(l.id)));
    const completedCount = accessible.filter((l) => l.isCompleted).length;
    const rewardedCount = accessible.filter((l) => l.rewardAwarded).length;

    res.status(200).json({
      lessons: accessible,
      stats: {
        total: accessible.length,
        completed: completedCount,
        rewarded: rewardedCount,
        earnedPoints: rewardedCount * LESSON_REWARD_POINTS,
        rewardPointsPerLesson: LESSON_REWARD_POINTS,
        wikiApprovalRewardPoints: WIKI_APPROVAL_REWARD_POINTS,
      },
    });
  } catch (err) {
    console.error('[LessonsController] listStudentLessons error:', err);
    res.status(500).json({ error: 'Dështoi ngarkimi i mësimeve.' });
  }
};

// GET /api/lessons/:id — detajet e një mësimi të vetëm (me kontroll aksesi).
export const getStudentLesson = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const profile = await resolveLiveUserProfile(req);
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.id },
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
        updatedAt: true,
      },
    });

    if (!lesson || (!lesson.isPublished && profile.role !== 'ADMIN')) {
      res.status(404).json({ error: 'Mësimi nuk u gjet.' });
      return;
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
      res.status(403).json({ error: 'Ky mësim nuk është i hapur për nivelin ose ekipin tuaj.' });
      return;
    }

    const progressMap = await buildUserProgressSummaryMap(req.user.id, [lesson.id]);

    res.status(200).json({ lesson: serializeStudentLesson(lesson, progressMap.get(lesson.id)) });
  } catch (err) {
    console.error('[LessonsController] getStudentLesson error:', err);
    res.status(500).json({ error: 'Dështoi leximi i mësimit.' });
  }
};

// GET /api/lessons/:id/pdf — shërben skedarin PDF të bashkëngjitur (`?download=1` për shkarkim).
export const downloadLessonPdf = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const profile = await resolveLiveUserProfile(req);
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        difficulty: true,
        targetTeam: true,
        isPublished: true,
        pdfFileName: true,
        pdfMimeType: true,
        pdfData: true,
      },
    });

    if (!lesson || !lesson.pdfData || (!lesson.isPublished && profile.role !== 'ADMIN')) {
      res.status(404).json({ error: 'Skedari PDF nuk u gjet për këtë mësim.' });
      return;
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
      res.status(403).json({ error: 'Nuk keni akses në këtë material PDF.' });
      return;
    }

    const safeName = sanitizePdfFileName(lesson.pdfFileName || 'mesim.pdf');
    const disposition = String(req.query.download || '') === '1' ? 'attachment' : 'inline';
    // Siguri XSS: forco gjithmonë application/pdf (mos beso pdfMimeType të ruajtur në DB).
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
    res.status(200).send(Buffer.from(lesson.pdfData));
  } catch (err) {
    console.error('[LessonsController] downloadLessonPdf error:', err);
    res.status(500).json({ error: 'Dështoi hapja e skedarit PDF.' });
  }
};

// POST /api/lessons/:id/complete — shënon/heq leximin e Kurrikulës dhe rillogarit progresin total (>75% -> +100 pikë).
export const toggleLessonComplete = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const profile = await resolveLiveUserProfile(req);
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.id },
      select: { id: true, title: true, isPublished: true, difficulty: true, targetTeam: true },
    });
    if (!lesson || (!lesson.isPublished && profile.role !== 'ADMIN')) {
      res.status(404).json({ error: 'Mësimi nuk u gjet.' });
      return;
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
      res.status(403).json({ error: 'Nuk keni akses në këtë mësim.' });
      return;
    }

    const wantCompleted =
      typeof req.body?.completed === 'boolean' ? req.body.completed : null;

    const existing = await prisma.lessonProgress.findUnique({
      where: { lessonId_userId: { lessonId: lesson.id, userId: req.user.id } },
      select: { curriculumRead: true },
    });

    const targetCurriculumRead = wantCompleted !== null ? wantCompleted : !existing?.curriculumRead;

    const updated = await recalculateAndPersistLessonProgress({
      userId: req.user.id,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      patch: { curriculumRead: targetCurriculumRead },
    });

    res.status(200).json({
      lessonId: lesson.id,
      isCompleted: updated.progress.isUnlocked,
      progress: updated.progress,
      rewardJustAwarded: updated.rewardJustAwarded,
      ...(updated.rewardWarning ? { rewardWarning: updated.rewardWarning } : {}),
    });
  } catch (err) {
    console.error('[LessonsController] toggleLessonComplete error:', err);
    res.status(500).json({ error: 'Dështoi përditësimi i progresit.' });
  }
};

// POST /api/lessons/:id/section-read — shënon si të lexuar një seksion (CURRICULUM | WIKI | TUTORIAL)
// dhe nëse progresi i mësimit kalon strikt > 75%, jep +100 pikë (vetëm një herë) dhe hap sfidën.
export const markLessonSectionRead = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  try {
    const profile = await resolveLiveUserProfile(req);
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.id },
      select: { id: true, title: true, isPublished: true, difficulty: true, targetTeam: true },
    });
    if (!lesson || (!lesson.isPublished && profile.role !== 'ADMIN')) {
      res.status(404).json({ error: 'Mësimi nuk u gjet.' });
      return;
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
      res.status(403).json({ error: 'Nuk keni akses në këtë mësim.' });
      return;
    }

    const sectionRaw = String(req.body?.section || '').trim().toUpperCase();
    let patch: { curriculumRead?: boolean; wikiRead?: boolean; tutorialRead?: boolean } = {};
    if (sectionRaw === 'CURRICULUM') {
      patch = { curriculumRead: true };
    } else if (sectionRaw === 'WIKI') {
      patch = { wikiRead: true };
    } else if (sectionRaw === 'TUTORIAL' || sectionRaw === 'TUTORIALS') {
      patch = { tutorialRead: true };
    } else {
      res.status(400).json({ error: 'Seksioni i pavlefshëm. Përdorni CURRICULUM, WIKI ose TUTORIAL.' });
      return;
    }

    const updated = await recalculateAndPersistLessonProgress({
      userId: req.user.id,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      patch,
    });

    res.status(200).json({
      lessonId: lesson.id,
      isCompleted: updated.progress.isUnlocked,
      progress: updated.progress,
      rewardJustAwarded: updated.rewardJustAwarded,
      ...(updated.rewardWarning ? { rewardWarning: updated.rewardWarning } : {}),
    });
  } catch (err) {
    console.error('[LessonsController] markLessonSectionRead error:', err);
    res.status(500).json({ error: 'Dështoi regjistrimi i seksionit të lexuar.' });
  }
};
