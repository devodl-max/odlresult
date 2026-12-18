import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function runProductionCleanup() {
  console.log('----------------------------------------------------');
  console.log('🛡️  SRI SRI UNIVERSITY — PRODUCTION DATABASE CLEANUP');
  console.log('----------------------------------------------------');

  // 1. Inspect Pre-Cleanup Counts
  const studentCount = await prisma.student.count();
  const batchCount = await prisma.resultBatch.count();
  const semResultCount = await prisma.semesterResult.count();
  const courseResultCount = await prisma.courseResult.count();
  const gradeCardCount = await prisma.gradeCard.count();
  const importCount = await prisma.resultImport.count();
  const auditCount = await prisma.auditLog.count();

  const programmeCount = await prisma.programme.count();
  const courseCount = await prisma.course.count();
  const gradeScaleCount = await prisma.gradeScale.count();
  const adminCount = await prisma.adminUser.count();

  console.log('\n📊 PRE-CLEANUP DATABASE INSPECTION SUMMARY:');
  console.log('----------------------------------------------------');
  console.log(`[MASTER DATA TO PRESERVE]`);
  console.log(`  - Programmes:       ${programmeCount}`);
  console.log(`  - Courses:          ${courseCount}`);
  console.log(`  - Grade Scales:     ${gradeScaleCount}`);
  console.log(`  - Admin Accounts:   ${adminCount}`);
  console.log(`\n[TRANSACTIONAL DEMO DATA TO REMOVE]`);
  console.log(`  - Students:         ${studentCount}`);
  console.log(`  - Result Batches:   ${batchCount}`);
  console.log(`  - Semester Results: ${semResultCount}`);
  console.log(`  - Course Results:   ${courseResultCount}`);
  console.log(`  - Grade Cards:      ${gradeCardCount}`);
  console.log(`  - Result Imports:   ${importCount}`);
  console.log(`  - Audit Logs:       ${auditCount}`);
  console.log('----------------------------------------------------\n');

  // 2. Perform Cascade Cleanup of Demo Transactional Data
  console.log('🧹 Cleaning demo transactional data...');

  // Delete GradeCard records
  const deletedGradeCards = await prisma.gradeCard.deleteMany({});
  console.log(`  ✓ Deleted ${deletedGradeCards.count} demo GradeCard records`);

  // Delete CourseResult records
  const deletedCourseResults = await prisma.courseResult.deleteMany({});
  console.log(`  ✓ Deleted ${deletedCourseResults.count} demo CourseResult records`);

  // Delete SemesterResult records
  const deletedSemResults = await prisma.semesterResult.deleteMany({});
  console.log(`  ✓ Deleted ${deletedSemResults.count} demo SemesterResult records`);

  // Delete ResultBatch records
  const deletedBatches = await prisma.resultBatch.deleteMany({});
  console.log(`  ✓ Deleted ${deletedBatches.count} demo ResultBatch records`);

  // Delete Student records
  const deletedStudents = await prisma.student.deleteMany({});
  console.log(`  ✓ Deleted ${deletedStudents.count} demo Student records`);

  // Delete ResultImport records
  const deletedImports = await prisma.resultImport.deleteMany({});
  console.log(`  ✓ Deleted ${deletedImports.count} demo ResultImport records`);

  // Delete Demo Audit Log entries
  const deletedAuditLogs = await prisma.auditLog.deleteMany({
    where: { action: 'SYSTEM_SEED' },
  });
  console.log(`  ✓ Deleted ${deletedAuditLogs.count} demo AuditLog entries`);

  // 3. Clean up sample PDF files in storage/grade-cards
  const pdfStorageDir = path.join(process.cwd(), 'storage', 'grade-cards');
  if (fs.existsSync(pdfStorageDir)) {
    const files = fs.readdirSync(pdfStorageDir);
    let removedPdfCount = 0;
    for (const file of files) {
      if (file.endsWith('.pdf')) {
        fs.unlinkSync(path.join(pdfStorageDir, file));
        removedPdfCount++;
      }
    }
    console.log(`  ✓ Cleared ${removedPdfCount} sample Grade Card PDF files from storage`);
  }

  // 4. Log Production Initialized Audit Record
  const admin = await prisma.adminUser.findFirst();
  if (admin) {
    await prisma.auditLog.create({
      data: {
        adminId: admin.id,
        action: 'PRODUCTION_PREPARATION',
        resource: 'DATABASE',
        details: 'Production database cleanup completed. Transactional demo data removed, master configuration preserved.',
      },
    });
    console.log(`  ✓ Recorded PRODUCTION_PREPARATION event in Audit Log`);
  }

  // 5. Final Verification & Inspection
  const postStudentCount = await prisma.student.count();
  const postSemResultCount = await prisma.semesterResult.count();
  const postProgrammeCount = await prisma.programme.count();
  const postCourseCount = await prisma.course.count();
  const postAdminCount = await prisma.adminUser.count();

  console.log('\n====================================================');
  console.log('✅ PRODUCTION DATABASE CLEANUP VERIFICATION RESULTS:');
  console.log('====================================================');
  console.log(`  - Students (Clean):           ${postStudentCount}`);
  console.log(`  - Semester Results (Clean):   ${postSemResultCount}`);
  console.log(`  - Master Programmes (Intact): ${postProgrammeCount}`);
  console.log(`  - Master Courses (Intact):    ${postCourseCount}`);
  console.log(`  - Production Admin (Intact):   ${postAdminCount}`);
  console.log('====================================================\n');
}

runProductionCleanup()
  .catch((e) => {
    console.error('❌ Cleanup failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
