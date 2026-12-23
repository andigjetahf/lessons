import { Router } from 'express';
import { authenticate, requireAdmin, requireNotInMaintenance } from '../middleware/auth';
import {
  downloadLessonPdf,
  getStudentLesson,
  listStudentLessons,
  markLessonSectionRead,
  toggleLessonComplete,
} from '../controllers/lessons.controller';
import {
  createAdminLesson,
  deleteAdminLesson,
  listAdminChallengesForLessons,
  listAdminLessons,
  seedAdminDefaultLessons,
  updateAdminLesson,
} from '../controllers/lessons-admin.controller';
import {
  checkLessonExercise,
  createLessonWikiEntry,
  deleteMyWikiDraft,
  getLessonQuiz,
  listLessonExercises,
  listLessonTutorials,
  listLessonWiki,
  proposeWikiEdit,
  submitLessonQuiz,
} from '../controllers/learning.controller';
import {
  createAdminExercise,
  createAdminQuizQuestion,
  createAdminTutorial,
  deleteAdminExercise,
  deleteAdminQuizQuestion,
  deleteAdminTutorial,
  deleteAdminWikiEntry,
  listAdminExercises,
  listAdminQuizQuestions,
  listAdminTutorials,
  listAdminWikiEntries,
  retryAdminWikiReward,
  reviewAdminWikiEntry,
  updateAdminExercise,
  updateAdminQuizQuestion,
  updateAdminTutorial,
} from '../controllers/learning-admin.controller';

const router = Router();

// Admin — Wiki moderation, Tutorials, Exercises & Quiz CRUD (deklaruar para `/:id`)
router.get('/admin/wiki', authenticate, requireAdmin, listAdminWikiEntries);
router.post('/admin/wiki/:entryId/review', authenticate, requireAdmin, reviewAdminWikiEntry);
router.post('/admin/wiki/:entryId/retry-reward', authenticate, requireAdmin, retryAdminWikiReward);
router.delete('/admin/wiki/:entryId', authenticate, requireAdmin, deleteAdminWikiEntry);

router.get('/admin/:lessonId/tutorials', authenticate, requireAdmin, listAdminTutorials);
router.post('/admin/:lessonId/tutorials', authenticate, requireAdmin, createAdminTutorial);
router.put('/admin/tutorials/:tutorialId', authenticate, requireAdmin, updateAdminTutorial);
router.delete('/admin/tutorials/:tutorialId', authenticate, requireAdmin, deleteAdminTutorial);

router.get('/admin/:lessonId/exercises', authenticate, requireAdmin, listAdminExercises);
router.post('/admin/:lessonId/exercises', authenticate, requireAdmin, createAdminExercise);
router.put('/admin/exercises/:exerciseId', authenticate, requireAdmin, updateAdminExercise);
router.delete('/admin/exercises/:exerciseId', authenticate, requireAdmin, deleteAdminExercise);

router.get('/admin/:lessonId/quiz', authenticate, requireAdmin, listAdminQuizQuestions);
router.post('/admin/:lessonId/quiz', authenticate, requireAdmin, createAdminQuizQuestion);
router.put('/admin/quiz/:questionId', authenticate, requireAdmin, updateAdminQuizQuestion);
router.delete('/admin/quiz/:questionId', authenticate, requireAdmin, deleteAdminQuizQuestion);

// Admin — Lessons CRUD
router.get('/admin/list', authenticate, requireAdmin, listAdminLessons);
router.get('/admin/challenges', authenticate, requireAdmin, listAdminChallengesForLessons);
router.post('/admin/seed-defaults', authenticate, requireAdmin, seedAdminDefaultLessons);
router.post('/admin', authenticate, requireAdmin, createAdminLesson);
router.put('/admin/:id', authenticate, requireAdmin, updateAdminLesson);
router.delete('/admin/:id', authenticate, requireAdmin, deleteAdminLesson);

// Student endpoints (respektojnë Maintenance Mode + filtrimin sipas nivelit/ekipit)
router.get('/', authenticate, requireNotInMaintenance, listStudentLessons);
router.get('/:id', authenticate, requireNotInMaintenance, getStudentLesson);
router.get('/:id/pdf', authenticate, requireNotInMaintenance, downloadLessonPdf);
router.post('/:id/complete', authenticate, requireNotInMaintenance, toggleLessonComplete);
router.post('/:id/section-read', authenticate, requireNotInMaintenance, markLessonSectionRead);

// Student — Wiki, Ushtrime dhe Test për çdo mësim
router.get('/:id/wiki', authenticate, requireNotInMaintenance, listLessonWiki);
router.post('/:id/wiki', authenticate, requireNotInMaintenance, createLessonWikiEntry);
router.post('/:id/wiki/:entryId/propose-edit', authenticate, requireNotInMaintenance, proposeWikiEdit);
router.delete('/:id/wiki/:entryId', authenticate, requireNotInMaintenance, deleteMyWikiDraft);

router.get('/:id/tutorials', authenticate, requireNotInMaintenance, listLessonTutorials);
router.get('/:id/exercises', authenticate, requireNotInMaintenance, listLessonExercises);
router.post('/:id/exercises/:exerciseId/check', authenticate, requireNotInMaintenance, checkLessonExercise);

router.get('/:id/quiz', authenticate, requireNotInMaintenance, getLessonQuiz);
router.post('/:id/quiz/submit', authenticate, requireNotInMaintenance, submitLessonQuiz);

export default router;
