import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  console.log('👤 Seeding 1 complete dummy student record into SSU Results DB...');

  // 1. Ensure MBA programme exists
  let mba = await db.programme.findUnique({
    where: { code: 'MBA' },
  });

  if (!mba) {
    mba = await db.programme.create({
      data: {
        code: 'MBA',
        name: 'Master of Business Administration (MBA)',
        department: 'Faculty of Management Studies',
        duration: '2 Years',
        status: 'ACTIVE',
      },
    });
  }

  // 2. Define Courses for Semester I and Semester II
  const coursesData = [
    { code: 'MBA101', title: 'Management Principles', credits: 4.0, semester: 'I' },
    { code: 'MBA102', title: 'Managerial Economics', credits: 4.0, semester: 'I' },
    { code: 'MBA103', title: 'Accounting for Managers', credits: 4.0, semester: 'I' },
    { code: 'MBA104', title: 'Organizational Behaviour', credits: 4.0, semester: 'I' },
    { code: 'MBA105', title: 'Business Communication', credits: 2.0, semester: 'I' },
    { code: 'MBA201', title: 'Marketing Management', credits: 4.0, semester: 'II' },
    { code: 'MBA202', title: 'Financial Management', credits: 4.0, semester: 'II' },
    { code: 'MBA203', title: 'Human Resource Management', credits: 4.0, semester: 'II' },
  ];

  const courseMap = new Map<string, string>();
  for (const c of coursesData) {
    const course = await db.course.upsert({
      where: { code: c.code },
      update: {
        title: c.title,
        credits: c.credits,
        programmeId: mba.id,
        semester: c.semester,
        status: 'ACTIVE',
      },
      create: {
        code: c.code,
        title: c.title,
        credits: c.credits,
        programmeId: mba.id,
        semester: c.semester,
        status: 'ACTIVE',
      },
    });
    courseMap.set(c.code, course.id);
  }

  // 3. Create or Upsert Student
  const regNumber = '2026MBA001';
  const dob = '2002-05-14'; // YYYY-MM-DD format (May 14, 2002)

  const student = await db.student.upsert({
    where: { regNumber },
    update: {
      rollNumber: '1DMBA2026001',
      name: 'Aarav Sharma',
      dob,
      programmeId: mba.id,
      batch: 'Jan 2026',
      status: 'ACTIVE',
    },
    create: {
      regNumber,
      rollNumber: '1DMBA2026001',
      name: 'Aarav Sharma',
      dob,
      programmeId: mba.id,
      batch: 'Jan 2026',
      status: 'ACTIVE',
    },
  });

  console.log(`  ✅ Student Record: ${student.name} (${student.regNumber})`);

  // 4. Create Result Batch
  const resultBatch = await db.resultBatch.create({
    data: {
      programmeId: mba.id,
      semester: 'I',
      batch: 'Jan 2026',
      academicSession: '2025-26',
      examinationSession: 'July 2026',
      examinationType: 'Regular',
      viewType: 'GRADE_CARD',
      sourceFile: 'MBA_July_2026_Official_Results.xlsx',
      status: 'PUBLISHED',
      uploadedBy: 'admin@srisriuniversity.edu.in',
      publishedAt: new Date('2026-08-28T10:00:00Z'),
    },
  });

  // 5. Create Semester I Result
  // Delete existing semester results if any to avoid uniqueness collision
  await db.courseResult.deleteMany({
    where: { semesterResult: { studentId: student.id } },
  });
  await db.gradeCard.deleteMany({
    where: { studentId: student.id },
  });
  await db.semesterResult.deleteMany({
    where: { studentId: student.id },
  });

  const sem1Result = await db.semesterResult.create({
    data: {
      studentId: student.id,
      resultBatchId: resultBatch.id,
      semester: 'I',
      academicSession: '2025-26',
      examSession: 'July 2026',
      examType: 'Regular',
      viewType: 'GRADE_CARD',
      sgpa: 8.67,
      resultStatus: 'PASS',
      declarationDate: '28th August 2026',
      status: 'PUBLISHED',
      courseResults: {
        create: [
          {
            courseId: courseMap.get('MBA101')!,
            assignmentGrade: 'A',
            endTermGrade: 'A',
            finalGrade: 'A',
            gradePoint: 8.0,
            status: 'PASS',
          },
          {
            courseId: courseMap.get('MBA102')!,
            assignmentGrade: 'A+',
            endTermGrade: 'A+',
            finalGrade: 'A+',
            gradePoint: 9.0,
            status: 'PASS',
          },
          {
            courseId: courseMap.get('MBA103')!,
            assignmentGrade: 'B',
            endTermGrade: 'A',
            finalGrade: 'A',
            gradePoint: 8.0,
            status: 'PASS',
          },
          {
            courseId: courseMap.get('MBA104')!,
            assignmentGrade: 'A',
            endTermGrade: 'A+',
            finalGrade: 'A+',
            gradePoint: 9.0,
            status: 'PASS',
          },
          {
            courseId: courseMap.get('MBA105')!,
            assignmentGrade: 'O',
            endTermGrade: 'A+',
            finalGrade: 'O',
            gradePoint: 10.0,
            status: 'PASS',
          },
        ],
      },
    },
  });

  // 6. Create Semester II Result (for multi-semester verification)
  const sem2Result = await db.semesterResult.create({
    data: {
      studentId: student.id,
      resultBatchId: resultBatch.id,
      semester: 'II',
      academicSession: '2025-26',
      examSession: 'July 2026',
      examType: 'Regular',
      viewType: 'GRADE_CARD',
      sgpa: 9.00,
      resultStatus: 'PASS',
      declarationDate: '28th August 2026',
      status: 'PUBLISHED',
      courseResults: {
        create: [
          {
            courseId: courseMap.get('MBA201')!,
            assignmentGrade: 'A+',
            endTermGrade: 'A+',
            finalGrade: 'A+',
            gradePoint: 9.0,
            status: 'PASS',
          },
          {
            courseId: courseMap.get('MBA202')!,
            assignmentGrade: 'A',
            endTermGrade: 'A',
            finalGrade: 'A',
            gradePoint: 8.0,
            status: 'PASS',
          },
          {
            courseId: courseMap.get('MBA203')!,
            assignmentGrade: 'O',
            endTermGrade: 'A+',
            finalGrade: 'O',
            gradePoint: 10.0,
            status: 'PASS',
          },
        ],
      },
    },
  });

  console.log(`  ✅ Published Semester I Result: ID ${sem1Result.id} (SGPA: 8.67, PASS)`);
  console.log(`  ✅ Published Semester II Result: ID ${sem2Result.id} (SGPA: 9.00, PASS)`);

  console.log('\n🎉 Dummy Student Data Seeded Successfully!\n');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🔑 STUDENT LOGIN CREDENTIALS:');
  console.log('   Programme:           Master of Business Administration (MBA)');
  console.log('   Registration Number: 2026MBA001');
  console.log('   Date of Birth:       2002-05-14  (or 14/05/2002)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  await db.$disconnect();
}

main().catch((e) => {
  console.error('❌ Seeding failed:', e);
  process.exit(1);
});
