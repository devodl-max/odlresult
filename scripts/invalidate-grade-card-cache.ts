/**
 * One-time script to invalidate all stale cached Grade Card PDFs.
 * Deletes files under storage/grade-cards/ and clears GradeCard DB records
 * so every student gets the new official-format PDF on their next download.
 *
 * Usage: npx tsx scripts/invalidate-grade-card-cache.ts
 */

import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

async function main() {
  const db = new PrismaClient();

  // 1. Delete all cached PDF files
  const storageDir = path.join(process.cwd(), 'storage', 'grade-cards');
  if (fs.existsSync(storageDir)) {
    const files = fs.readdirSync(storageDir).filter((f) => f.endsWith('.pdf'));
    console.log(`Found ${files.length} cached Grade Card PDF(s) in ${storageDir}`);
    for (const file of files) {
      const filePath = path.join(storageDir, file);
      fs.unlinkSync(filePath);
      console.log(`  Deleted: ${file}`);
    }
  } else {
    console.log('No storage/grade-cards/ directory found — nothing to delete.');
  }

  // 2. Delete all GradeCard DB records
  const deleteResult = await db.gradeCard.deleteMany({});
  console.log(`Deleted ${deleteResult.count} GradeCard DB record(s).`);

  console.log('\n✅ Grade Card cache invalidated. Students will receive the new official-format PDF on their next download.');

  await db.$disconnect();
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
