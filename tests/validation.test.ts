import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLessonExcerptForSia,
  canUserAccessLesson,
  decodeAndValidatePdfBase64,
  normalizeChallengeSlug,
  sanitizeLessonLinks,
  sanitizePdfFileName,
} from '../src/lib/validation';

test('canUserAccessLesson enforces level and team rules while allowing ADMIN and CTFTester', () => {
  assert.equal(
    canUserAccessLesson({
      role: 'USER',
      userLevel: 'Easy',
      userTeam: null,
      lessonDifficulty: 'Easy',
      lessonTargetTeam: null,
    }),
    true
  );
  assert.equal(
    canUserAccessLesson({
      role: 'USER',
      userLevel: 'Easy',
      userTeam: 'RED',
      lessonDifficulty: 'Medium',
      lessonTargetTeam: 'RED',
    }),
    false
  );
  assert.equal(
    canUserAccessLesson({
      role: 'USER',
      userLevel: 'Medium',
      userTeam: 'RED',
      lessonDifficulty: 'Medium',
      lessonTargetTeam: 'BLUE',
    }),
    false
  );
  assert.equal(
    canUserAccessLesson({
      role: 'USER',
      userLevel: 'Medium',
      userTeam: 'PURPLE',
      lessonDifficulty: 'Medium',
      lessonTargetTeam: 'BLUE',
    }),
    true
  );
  assert.equal(
    canUserAccessLesson({
      role: 'USER',
      isTester: true,
      userLevel: 'Easy',
      userTeam: null,
      lessonDifficulty: 'Legendary',
      lessonTargetTeam: 'BLUE',
    }),
    true
  );
  assert.equal(
    canUserAccessLesson({
      role: 'ADMIN',
      userLevel: 'Easy',
      userTeam: null,
      lessonDifficulty: 'Legendary',
      lessonTargetTeam: 'RED',
    }),
    true
  );
});

test('decodeAndValidatePdfBase64 accepts valid %PDF- and rejects forged payloads', () => {
  const validB64 = Buffer.from('%PDF-1.7\nhello', 'ascii').toString('base64');
  const ok = decodeAndValidatePdfBase64(`data:application/pdf;base64,${validB64}`, '../evil/guide');
  assert.equal(ok.error, undefined);
  assert.equal(ok.fileName, '.._evil_guide.pdf');
  assert.ok(ok.buffer && ok.buffer.length > 5);

  const badMagic = Buffer.from('not-a-pdf', 'ascii').toString('base64');
  const bad = decodeAndValidatePdfBase64(badMagic, 'test.pdf');
  assert.ok(bad.error);
});

test('sanitizeLessonLinks allows only http and https URLs', () => {
  const cleaned = sanitizeLessonLinks([
    { label: 'OWASP', url: 'https://owasp.org' },
    { label: 'Evil', url: 'javascript:alert(1)' },
    { label: 'Local', url: 'http://example.com/guide' },
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].label, 'OWASP');
  assert.equal(cleaned[1].url, 'http://example.com/guide');
});

test('helpers normalize slugs, filenames, and SIA excerpts safely', () => {
  assert.equal(normalizeChallengeSlug(' JWT-Casino_Red! '), 'jwt-casino_red');
  assert.equal(sanitizePdfFileName('a/b\\c.pdf'), 'a_b_c.pdf');
  const excerpt = buildLessonExcerptForSia('A'.repeat(200), 'Intro', 60);
  assert.equal(excerpt.length, 60);
  assert.ok(excerpt.endsWith('...'));
});
