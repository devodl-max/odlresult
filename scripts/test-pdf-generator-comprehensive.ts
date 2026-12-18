import {
  generateGradeCardPdf,
  generateMultiSemesterGradeCardPdf,
  buildGradeCardFilename,
  formatSemesterHeading,
} from '../src/lib/pdf-generator';
import path from 'path';
import fs from 'fs';

async function runVisualQaSuite() {
  console.log('📄 Running SSU Visual QA Test Suite (Tests A to J)...\n');

  const outputDir = path.join(process.cwd(), 'storage', 'test-comprehensive-grade-cards');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // -------------------------------------------------------------
  // Test A: Normal grades (all PASS, 5 courses, single page)
  // -------------------------------------------------------------
  const pathA = path.join(outputDir, 'SSU_Grade_Card_2026MBA001_Semester_I_TEST-A.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Aarav Sharma',
      regNumber: '2026MBA001',
      rollNumber: '1DMBA2026001',
      programmeName: 'Master of Business Administration (MBA)',
      academicSession: '2025-26',
      examSession: 'July 2026',
      examType: 'Regular',
      batch: 'Jan 2026',
      semester: 'I',
      sgpa: 8.24,
      resultStatus: 'PASS',
      declarationDate: '28th August 2026',
      courses: [
        { code: 'MBA101', title: 'Management Principles', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'MBA102', title: 'Managerial Economics', credits: 4, assignmentGrade: 'A+', endTermGrade: 'A+', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
        { code: 'MBA103', title: 'Accounting for Managers', credits: 4, assignmentGrade: 'B', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'MBA104', title: 'Organizational Behaviour', credits: 4, assignmentGrade: 'A', endTermGrade: 'A+', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
        { code: 'MBA105', title: 'Business Communication', credits: 2, assignmentGrade: 'O', endTermGrade: 'A+', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
      ],
    },
    pathA
  );
  console.log(`✅ Test A (Normal grades PASS): ${pathA}`);

  // -------------------------------------------------------------
  // Test B: AB grade (Absent in End-Term)
  // -------------------------------------------------------------
  const pathB = path.join(outputDir, 'SSU_Grade_Card_2026MBA002_Semester_I_TEST-B.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Bhavna Patel',
      regNumber: '2026MBA002',
      rollNumber: '1DMBA2026002',
      programmeName: 'Master of Business Administration (MBA)',
      academicSession: '2025-26',
      examSession: 'July 2026',
      examType: 'Regular',
      batch: 'Jan 2026',
      semester: 'I',
      sgpa: 5.10,
      resultStatus: 'FAIL',
      declarationDate: '28th August 2026',
      courses: [
        { code: 'MBA101', title: 'Management Principles', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'MBA102', title: 'Managerial Economics', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'MBA103', title: 'Accounting for Managers', credits: 4, assignmentGrade: 'B+', endTermGrade: 'B+', finalGrade: 'B+', gradePoint: 7, status: 'PASS' },
        { code: 'MBA104', title: 'Organizational Behaviour', credits: 4, assignmentGrade: 'A', endTermGrade: 'AB', finalGrade: 'F', gradePoint: 0, status: 'AB' },
      ],
    },
    pathB
  );
  console.log(`✅ Test B (AB grade): ${pathB}`);

  // -------------------------------------------------------------
  // Test C: NS grade (Assignment Not Submitted)
  // -------------------------------------------------------------
  const pathC = path.join(outputDir, 'SSU_Grade_Card_2026MBA003_Semester_I_TEST-C.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Chirag Verma',
      regNumber: '2026MBA003',
      rollNumber: '1DMBA2026003',
      programmeName: 'Master of Business Administration (MBA)',
      academicSession: '2025-26',
      examSession: 'July 2026',
      examType: 'Regular',
      batch: 'Jan 2026',
      semester: 'I',
      sgpa: 6.00,
      resultStatus: 'FAIL',
      declarationDate: '28th August 2026',
      courses: [
        { code: 'MBA101', title: 'Management Principles', credits: 4, assignmentGrade: 'NS', endTermGrade: 'A', finalGrade: 'IA', gradePoint: 0, status: 'NS' },
        { code: 'MBA102', title: 'Managerial Economics', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'MBA103', title: 'Accounting for Managers', credits: 4, assignmentGrade: 'B+', endTermGrade: 'B+', finalGrade: 'B+', gradePoint: 7, status: 'PASS' },
      ],
    },
    pathC
  );
  console.log(`✅ Test C (NS grade): ${pathC}`);

  // -------------------------------------------------------------
  // Test D: IA grade (Incomplete Assessment)
  // -------------------------------------------------------------
  const pathD = path.join(outputDir, 'SSU_Grade_Card_2026MBA004_Semester_I_TEST-D.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Divya Nair',
      regNumber: '2026MBA004',
      rollNumber: '1DMBA2026004',
      programmeName: 'Master of Business Administration (MBA)',
      academicSession: '2025-26',
      examSession: 'July 2026',
      examType: 'Regular',
      batch: 'Jan 2026',
      semester: 'I',
      sgpa: 4.25,
      resultStatus: 'FAIL',
      declarationDate: '28th August 2026',
      courses: [
        { code: 'MBA101', title: 'Management Principles', credits: 4, assignmentGrade: 'IA', endTermGrade: 'IA', finalGrade: 'IA', gradePoint: 0, status: 'IA' },
        { code: 'MBA102', title: 'Managerial Economics', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
      ],
    },
    pathD
  );
  console.log(`✅ Test D (IA grade): ${pathD}`);

  // -------------------------------------------------------------
  // Test E: RW grade (Result Withheld)
  // -------------------------------------------------------------
  const pathE = path.join(outputDir, 'SSU_Grade_Card_2026MBA005_Semester_I_TEST-E.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Esha Mukherjee',
      regNumber: '2026MBA005',
      rollNumber: '1DMBA2026005',
      programmeName: 'Master of Business Administration (MBA)',
      academicSession: '2025-26',
      examSession: 'July 2026',
      examType: 'Regular',
      batch: 'Jan 2026',
      semester: 'I',
      sgpa: 0.00,
      resultStatus: 'FAIL',
      declarationDate: '28th August 2026',
      courses: [
        { code: 'MBA101', title: 'Management Principles', credits: 4, assignmentGrade: 'RW', endTermGrade: 'RW', finalGrade: 'RW', gradePoint: 0, status: 'RW' },
        { code: 'MBA102', title: 'Managerial Economics', credits: 4, assignmentGrade: 'RW', endTermGrade: 'RW', finalGrade: 'RW', gradePoint: 0, status: 'RW' },
      ],
    },
    pathE
  );
  console.log(`✅ Test E (RW grade): ${pathE}`);

  // -------------------------------------------------------------
  // Test F: Many course rows (10 courses across clean page break)
  // -------------------------------------------------------------
  const pathF = path.join(outputDir, 'SSU_Grade_Card_2026MBA001_Semester_III_TEST-F.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Farhan Akhtar',
      regNumber: '2026MBA006',
      rollNumber: '1DMBA2026006',
      programmeName: 'Master of Business Administration (MBA)',
      academicSession: '2026-27',
      examSession: 'July 2027',
      examType: 'Regular',
      batch: 'Jan 2026',
      semester: 'III',
      sgpa: 8.80,
      resultStatus: 'PASS',
      declarationDate: '28th August 2027',
      courses: [
        { code: 'MBA301', title: 'Strategic Management & Corporate Policy', credits: 4, assignmentGrade: 'A+', endTermGrade: 'A+', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
        { code: 'MBA302', title: 'International Business Strategy & Operations', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'MBA303', title: 'Security Analysis and Portfolio Management', credits: 4, assignmentGrade: 'O', endTermGrade: 'O', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
        { code: 'MBA304', title: 'Consumer Behavior and Marketing Analytics', credits: 4, assignmentGrade: 'A+', endTermGrade: 'A', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
        { code: 'MBA305', title: 'Supply Chain Management & Logistics Analysis', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'MBA306', title: 'Corporate Valuation & Financial Modeling', credits: 4, assignmentGrade: 'A+', endTermGrade: 'A+', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
        { code: 'MBA307', title: 'Digital Marketing & Social Media Strategy', credits: 4, assignmentGrade: 'O', endTermGrade: 'A+', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
        { code: 'MBA308', title: 'Talent Management & Human Capital Analytics', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'MBA309', title: 'Enterprise Resource Planning & Business Process', credits: 2, assignmentGrade: 'A+', endTermGrade: 'A+', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
        { code: 'MBA310', title: 'Industry Internship Project & Dissertation', credits: 6, assignmentGrade: 'O', endTermGrade: 'O', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
      ],
    },
    pathF
  );
  console.log(`✅ Test F (Many course rows): ${pathF}`);

  // -------------------------------------------------------------
  // Test G: Different semester (Semester VI)
  // -------------------------------------------------------------
  const pathG = path.join(outputDir, 'SSU_Grade_Card_2027MBA077_Semester_VI_TEST-G.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Gaurav Kulkarni',
      regNumber: '2027BBA077',
      rollNumber: '1DBBA2027077',
      programmeName: 'Bachelor of Business Administration (BBA)',
      academicSession: '2027-28',
      examSession: 'May 2028',
      examType: 'Regular',
      batch: '2025-28',
      semester: 'VI',
      sgpa: 9.35,
      resultStatus: 'PASS',
      declarationDate: '15th June 2028',
      courses: [
        { code: 'BBA601', title: 'Business Policy & Strategy', credits: 4, assignmentGrade: 'O', endTermGrade: 'O', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
        { code: 'BBA602', title: 'Financial Institutions & Markets', credits: 4, assignmentGrade: 'A+', endTermGrade: 'O', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
        { code: 'BBA603', title: 'Project Management & Entrepreneurship', credits: 4, assignmentGrade: 'O', endTermGrade: 'A+', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
      ],
    },
    pathG
  );
  console.log(`✅ Test G (Semester VI): ${pathG}`);

  // -------------------------------------------------------------
  // Test H: Different programme (M.A. in Yogic Science)
  // -------------------------------------------------------------
  const pathH = path.join(outputDir, 'SSU_Grade_Card_2026YOGA003_Semester_II_TEST-H.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Harini Sundaram',
      regNumber: '2026YOGA003',
      rollNumber: '1DMAY2026003',
      programmeName: 'M.A. in Yogic Science',
      academicSession: '2025-26',
      examSession: 'July 2026',
      examType: 'Regular',
      batch: 'Jan 2026',
      semester: 'II',
      sgpa: 9.00,
      resultStatus: 'PASS',
      declarationDate: '28th August 2026',
      courses: [
        { code: 'YOG201', title: 'Patanjali Yoga Sutras & Philosophical Foundations', credits: 4, assignmentGrade: 'O', endTermGrade: 'O', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
        { code: 'YOG202', title: 'Human Anatomy, Physiology and Yoga Therapy', credits: 4, assignmentGrade: 'A+', endTermGrade: 'A+', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
        { code: 'YOG203', title: 'Hatha Yoga Texts and Practicum', credits: 4, assignmentGrade: 'O', endTermGrade: 'O', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
      ],
    },
    pathH
  );
  console.log(`✅ Test H (Different programme M.A. Yoga): ${pathH}`);

  // -------------------------------------------------------------
  // Test I: Different examination session (Supplementary)
  // -------------------------------------------------------------
  const pathI = path.join(outputDir, 'SSU_Grade_Card_2027BBA010_Semester_I_TEST-I.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Ishaan Gupta',
      regNumber: '2027BBA010',
      rollNumber: '1DBBA2027010',
      programmeName: 'Bachelor of Business Administration (BBA)',
      academicSession: '2025-26',
      examSession: 'December 2026',
      examType: 'Supplementary',
      batch: '2025-28',
      semester: 'I',
      sgpa: 7.25,
      resultStatus: 'PASS',
      declarationDate: '10th January 2027',
      courses: [
        { code: 'BBA101', title: 'Principles of Management', credits: 4, assignmentGrade: 'A', endTermGrade: 'B+', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        { code: 'BBA102', title: 'Business Economics', credits: 4, assignmentGrade: 'B+', endTermGrade: 'B', finalGrade: 'B+', gradePoint: 7, status: 'PASS' },
      ],
    },
    pathI
  );
  console.log(`✅ Test I (Supplementary examination session): ${pathI}`);

  // -------------------------------------------------------------
  // Test J: Latest Result containing Semester 1 + Semester 2 (Multi-page PDF)
  // -------------------------------------------------------------
  const pathJ = path.join(outputDir, 'SSU_Grade_Card_2026MBA001_Semi_I-II_TEST-J.pdf');
  await generateMultiSemesterGradeCardPdf(
    [
      {
        studentName: 'Aarav Sharma',
        regNumber: '2026MBA001',
        rollNumber: '1DMBA2026001',
        programmeName: 'Master of Business Administration (MBA)',
        academicSession: '2025-26',
        examSession: 'January 2026',
        examType: 'Regular',
        batch: 'Jan 2026',
        semester: 'I',
        sgpa: 8.24,
        resultStatus: 'PASS',
        declarationDate: '28th February 2026',
        courses: [
          { code: 'MBA101', title: 'Management Principles', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
          { code: 'MBA102', title: 'Managerial Economics', credits: 4, assignmentGrade: 'A+', endTermGrade: 'A+', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
          { code: 'MBA103', title: 'Accounting for Managers', credits: 4, assignmentGrade: 'B', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
        ],
      },
      {
        studentName: 'Aarav Sharma',
        regNumber: '2026MBA001',
        rollNumber: '1DMBA2026001',
        programmeName: 'Master of Business Administration (MBA)',
        academicSession: '2025-26',
        examSession: 'July 2026',
        examType: 'Regular',
        batch: 'Jan 2026',
        semester: 'II',
        sgpa: 8.75,
        resultStatus: 'PASS',
        declarationDate: '28th August 2026',
        courses: [
          { code: 'MBA201', title: 'Marketing Management', credits: 4, assignmentGrade: 'A+', endTermGrade: 'A+', finalGrade: 'A+', gradePoint: 9, status: 'PASS' },
          { code: 'MBA202', title: 'Financial Management', credits: 4, assignmentGrade: 'A', endTermGrade: 'A', finalGrade: 'A', gradePoint: 8, status: 'PASS' },
          { code: 'MBA203', title: 'Human Resource Management', credits: 4, assignmentGrade: 'O', endTermGrade: 'A+', finalGrade: 'O', gradePoint: 10, status: 'PASS' },
        ],
      },
    ],
    pathJ
  );
  console.log(`✅ Test J (Multi-Semester I & II): ${pathJ}`);

  console.log('\n🎉 ALL VISUAL QA TESTS (A through J) COMPLETED SUCCESSFULLY!');
}

runVisualQaSuite().catch((err) => {
  console.error('❌ Visual QA Test Suite Failed:', err);
  process.exit(1);
});
