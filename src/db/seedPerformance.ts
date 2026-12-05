import { getDatabase } from '@/db';
import { generateUuid } from '@/lib/uuid';
import { clearRepositoryCache } from '@/data/repositories';

/**
 * Generates N realistic study sessions across subjects and exams inside a single SQLite transaction.
 * Used for dev performance testing (e.g., 1,000+ sessions on mobile WebView).
 */
export async function seedRealisticSessions(count = 1000): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  const subjectNames = [
    'Physics',
    'Organic Chemistry',
    'Calculus',
    'Biology',
    'Logical Reasoning',
  ];
  const examNames = ['NEET PG 2027', 'JEE Advanced', 'Mock Series'];

  await db.runInTransaction(async () => {
    const existingProfile = await db.query<{ id: number }>(
      'SELECT id FROM profile WHERE id = 1'
    );
    if (existingProfile.length === 0) {
      await db.execute(
        'INSERT INTO profile (id, display_name, timezone, created_at, updated_at) VALUES (1, ?, ?, ?, ?)',
        ['Performance Tester', 'Asia/Kolkata', now, now]
      );
    }

    const subjectIds: string[] = [];
    for (const name of subjectNames) {
      const existing = await db.query<{ id: string }>(
        'SELECT id FROM subjects WHERE LOWER(name) = LOWER(?)',
        [name]
      );
      if (existing[0]) {
        subjectIds.push(existing[0].id);
      } else {
        const id = generateUuid();
        await db.execute(
          'INSERT INTO subjects (id, name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          [id, name, 'active', now, now]
        );
        subjectIds.push(id);
      }
    }

    const examIds: (string | null)[] = [null];
    for (const name of examNames) {
      const existing = await db.query<{ id: string }>(
        'SELECT id FROM exams WHERE LOWER(name) = LOWER(?)',
        [name]
      );
      if (existing[0]) {
        examIds.push(existing[0].id);
      } else {
        const id = generateUuid();
        await db.execute(
          'INSERT INTO exams (id, name, status, target_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [id, name, 'active', '2027-05-01', now, now]
        );
        examIds.push(id);
      }
    }

    const baseTime = new Date('2026-12-05T10:00:00Z').getTime();
    for (let i = 0; i < count; i += 1) {
      const daysAgo = Math.floor(i / 3);
      const date = new Date(baseTime - daysAgo * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const subjectId = subjectIds[i % subjectIds.length]!;
      const examId = examIds[i % examIds.length] ?? null;
      const duration = 25 + ((i * 17) % 95);
      const target = i % 5 === 0 ? null : 20 + ((i * 7) % 40);
      const correct = target !== null ? Math.floor(target * (0.6 + ((i % 30) / 100))) : null;
      const wrong = target !== null && correct !== null ? Math.min(target - correct, 3 + (i % 6)) : null;
      const skipped =
        target !== null && correct !== null && wrong !== null
          ? Math.max(0, target - correct - wrong)
          : null;

      await db.execute(
        `INSERT INTO study_sessions (
          id, subject_id, exam_id, study_date, duration_minutes,
          target_questions, correct_questions, wrong_questions, skipped_questions,
          notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          generateUuid(),
          subjectId,
          examId,
          date,
          duration,
          target,
          correct,
          wrong,
          skipped,
          i % 4 === 0 ? `Practice block #${i + 1}` : null,
          now,
          now,
        ]
      );
    }
  });

  clearRepositoryCache();
  return count;
}
