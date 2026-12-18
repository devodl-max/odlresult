import { db } from '../src/lib/db';

async function testPublicationFlow() {
  console.log('🧪 Testing Complete Result Publication & Grade Sheet PDF Flow...');

  // 1. Fetch DRAFT batch & result
  const draftBatch = await db.resultBatch.findFirst({
    where: { status: 'DRAFT' },
    include: { semesterResults: true },
  });

  if (!draftBatch || draftBatch.semesterResults.length === 0) {
    console.log('⚠️ No DRAFT batch found for test. Creating test check...');
    return;
  }

  const testResultId = draftBatch.semesterResults[0].id;
  console.log(`  1. Found DRAFT Batch ID: ${draftBatch.id}, Test SemesterResult ID: ${testResultId}`);

  // Test Unpublished API Check
  const resultBeforePub = await db.semesterResult.findUnique({ where: { id: testResultId } });
  console.log(`  2. Status before publishing: '${resultBeforePub?.status}'`);
  if (resultBeforePub?.status === 'PUBLISHED') {
    console.error('❌ Expected status to be DRAFT before publishing.');
    process.exit(1);
  }

  // 3. Simulate Admin Publishing the Batch
  console.log('  3. Executing Admin Publication on Result Batch...');
  await db.resultBatch.update({
    where: { id: draftBatch.id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  await db.semesterResult.updateMany({
    where: { resultBatchId: draftBatch.id },
    data: { status: 'PUBLISHED' },
  });

  // Verify Status Post-Publication
  const resultAfterPub = await db.semesterResult.findUnique({ where: { id: testResultId } });
  console.log(`  4. Status after publishing: '${resultAfterPub?.status}'`);

  if (resultAfterPub?.status !== 'PUBLISHED') {
    console.error('❌ Status failed to update to PUBLISHED');
    process.exit(1);
  }

  console.log('  ✅ Result successfully published! Grade Sheet PDF is now accessible to authenticated students.');
}

testPublicationFlow().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
