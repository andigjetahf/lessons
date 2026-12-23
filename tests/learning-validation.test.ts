import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORNELL_WIKI_TEMPLATE,
  LESSON_REWARD_POINTS,
  MIN_RECOMMENDED_EXERCISES,
  MIN_RECOMMENDED_QUIZ_QUESTIONS,
  WIKI_APPROVAL_REWARD_POINTS,
  computeLessonProgressSummary,
  evaluateExerciseAnswer,
  evaluatePedagogicalReadiness,
  getWikiStatusSortPriority,
  gradeQuizSubmission,
  hasCornellWikiStructure,
  isEligibleForWikiReward,
  sanitizeQuizOptions,
} from '../src/lib/learning-validation';
import {
  sanitizeExtraCategories,
  sanitizeExtraChallengeSlugs,
} from '../src/lib/validation';

test('evaluateExerciseAnswer supports NUMBER, EXACT, CONTAINS, and REGEX modes', () => {
  assert.equal(
    evaluateExerciseAnswer({
      exerciseType: 'CALCULATION',
      validationMode: 'NUMBER',
      expectedAnswer: '2',
      userAnswer: ' 2.0 ',
    }),
    true
  );
  assert.equal(
    evaluateExerciseAnswer({
      exerciseType: 'CALCULATION',
      validationMode: 'NUMBER',
      expectedAnswer: '403',
      userAnswer: '404',
    }),
    false
  );
  assert.equal(
    evaluateExerciseAnswer({
      exerciseType: 'SYNTAX_CHECK',
      validationMode: 'EXACT',
      expectedAnswer: '/robots.txt',
      userAnswer: '/ROBOTS.TXT',
    }),
    true
  );
  assert.equal(
    evaluateExerciseAnswer({
      exerciseType: 'SYNTAX_CHECK',
      validationMode: 'CONTAINS',
      expectedAnswer: 'jwt.verify(',
      userAnswer: 'const data = jwt.verify(token, secret)',
    }),
    true
  );
  assert.equal(
    evaluateExerciseAnswer({
      exerciseType: 'SYNTAX_CHECK',
      validationMode: 'REGEX',
      expectedAnswer: "algorithms\\s*:\\s*\\[\\s*['\"]HS256['\"]\\s*\\]",
      userAnswer: "algorithms: ['HS256']",
    }),
    true
  );
});

test('gradeQuizSubmission computes score and 70% pass threshold correctly', () => {
  const questions = [
    { id: 'q1', correctIndex: 1, explanation: 'e1' },
    { id: 'q2', correctIndex: 0, explanation: 'e2' },
    { id: 'q3', correctIndex: 2, explanation: 'e3' },
  ];
  const pass = gradeQuizSubmission(questions, [
    { questionId: 'q1', selectedIndex: 1 },
    { questionId: 'q2', selectedIndex: 0 },
    { questionId: 'q3', selectedIndex: 2 },
  ]);
  assert.equal(pass.score, 3);
  assert.equal(pass.passed, true);

  const fail = gradeQuizSubmission(questions, [
    { questionId: 'q1', selectedIndex: 1 },
    { questionId: 'q2', selectedIndex: 2 },
    { questionId: 'q3', selectedIndex: 2 },
  ]);
  assert.equal(fail.score, 2);
  assert.equal(fail.passed, false);
});

test('sanitizeQuizOptions trims empty items and caps at 6', () => {
  const out = sanitizeQuizOptions([' A ', '', 'B', 'C', 'D', 'E', 'F', 'G']);
  assert.deepEqual(out, ['A', 'B', 'C', 'D', 'E', 'F']);
});

test('computeLessonProgressSummary applies equal weight over active sections and strict >75% unlock', () => {
  // 5 seksione aktive: 3/5 = 60% (bllokuar), 4/5 = 80% (e hapur)
  const threeOfFive = computeLessonProgressSummary({
    curriculumRead: true,
    wikiRead: true,
    tutorialRead: true,
    wikiApprovedCount: 1,
    exercisesTotal: 2,
    exercisesSolved: 0,
    quizTotal: 3,
    quizPassed: false,
  });
  assert.equal(threeOfFive.activeSectionsCount, 5);
  assert.equal(threeOfFive.progressPercent, 60);
  assert.equal(threeOfFive.isUnlocked, false);

  const fourOfFive = computeLessonProgressSummary({
    curriculumRead: true,
    wikiRead: true,
    tutorialRead: true,
    wikiApprovedCount: 1,
    exercisesTotal: 2,
    exercisesSolved: 2,
    quizTotal: 3,
    quizPassed: false,
  });
  assert.equal(fourOfFive.progressPercent, 80);
  assert.equal(fourOfFive.isUnlocked, true);

  // 4 seksione aktive (pa Wiki): 3/4 = 75% -> strikt >75% => e MBYLLUR ende!
  const exactly75 = computeLessonProgressSummary({
    curriculumRead: true,
    wikiRead: false,
    tutorialRead: true,
    wikiApprovedCount: 0,
    exercisesTotal: 2,
    exercisesSolved: 2,
    quizTotal: 2,
    quizPassed: false,
  });
  assert.equal(exactly75.activeSectionsCount, 4);
  assert.equal(exactly75.progressPercent, 75);
  assert.equal(exactly75.isUnlocked, false);

  // Nëse shpërblimi është marrë më parë, sfida mbetet e hapur edhe nëse shtohen pyetje të reja.
  const keptUnlocked = computeLessonProgressSummary({
    curriculumRead: true,
    wikiRead: false,
    tutorialRead: true,
    wikiApprovedCount: 0,
    exercisesTotal: 4,
    exercisesSolved: 1,
    quizTotal: 5,
    quizPassed: false,
    rewardAwarded: true,
  });
  assert.equal(keptUnlocked.isUnlocked, true);
  assert.equal(keptUnlocked.rewardAwarded, true);
});

test('Wiki reward constants, eligibility, and status priority sorting behave strictly as specified', () => {
  assert.equal(LESSON_REWARD_POINTS, 100);
  assert.equal(WIKI_APPROVAL_REWARD_POINTS, 200);

  // Vetëm USER / CTFTester përfitojnë +200 pikë; ADMIN, system-starter dhe archived-user përjashtohen.
  assert.equal(isEligibleForWikiReward({ authorId: 'u1', authorRole: 'USER' }), true);
  assert.equal(isEligibleForWikiReward({ authorId: 'u2', authorRole: 'USER', rewardAwarded: true }), false);
  assert.equal(isEligibleForWikiReward({ authorId: 'a1', authorRole: 'ADMIN' }), false);
  assert.equal(isEligibleForWikiReward({ authorId: 'system-starter', authorRole: 'USER' }), false);
  assert.equal(isEligibleForWikiReward({ authorId: 'archived-user', authorRole: 'USER' }), false);
  assert.equal(isEligibleForWikiReward({ authorId: 'u3', authorUsername: 'academy' }), false);

  // Renditja e statusit Wiki: PENDING -> APPROVED -> MERGED -> REJECTED
  const sorted = ['REJECTED', 'APPROVED', 'MERGED', 'PENDING'].sort(
    (a, b) => getWikiStatusSortPriority(a) - getWikiStatusSortPriority(b)
  );
  assert.deepEqual(sorted, ['PENDING', 'APPROVED', 'MERGED', 'REJECTED']);
});

test('sanitizeExtraCategories and sanitizeExtraChallengeSlugs deduplicate and normalize values', () => {
  assert.deepEqual(
    sanitizeExtraCategories([' Unvalidated Redirects ', 'unvalidated redirects', '', 'XSS']),
    ['Unvalidated Redirects', 'XSS']
  );
  assert.deepEqual(
    sanitizeExtraChallengeSlugs([' Juice-09-Outdated-Allowlist ', 'juice-09-outdated-allowlist', 'bad slug!!']),
    ['juice-09-outdated-allowlist', 'badslug']
  );
});

test('pedagogical readiness checks min 3 exercises / 10 quiz questions and Cornell structure', () => {
  assert.equal(MIN_RECOMMENDED_EXERCISES, 3);
  assert.equal(MIN_RECOMMENDED_QUIZ_QUESTIONS, 10);

  const partial = evaluatePedagogicalReadiness({ exercisesCount: 2, quizQuestionsCount: 7 });
  assert.equal(partial.isComplete, false);
  assert.equal(partial.missingExercises, 1);
  assert.equal(partial.missingQuizQuestions, 3);

  const full = evaluatePedagogicalReadiness({ exercisesCount: 4, quizQuestionsCount: 10 });
  assert.equal(full.isComplete, true);
  assert.equal(full.missingExercises, 0);
  assert.equal(full.missingQuizQuestions, 0);

  assert.equal(hasCornellWikiStructure(CORNELL_WIKI_TEMPLATE), true);
  assert.equal(hasCornellWikiStructure('Vetëm një paragraf i thjeshtë pa seksione'), false);
});
