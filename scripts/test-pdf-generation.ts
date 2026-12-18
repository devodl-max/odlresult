import { generateGradeCardPdf } from '../src/lib/pdf-generator';
import path from 'path';
import fs from 'fs';

async function testPdfGeneration() {
  console.log('📄 Testing PDFKit Grade Card PDF Generation...');

  const outputDir = path.join(process.cwd(), 'storage', 'test-grade-cards');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Test Student 1: BBA 6 courses
  const student1Path = path.join(outputDir, 'TEST_2026BBA001_Sem_I.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Aarav Sharma',
      regNumber: '2026BBA001',
      rollNumber: 'SSU/2026/BBA/001',
      programmeName: 'Bachelor of Business Administration (BBA)',
      academicSession: '2025-26',
      examSession: 'January 2026',
      examType: 'REGULAR',
      batch: '2025-26',
      semester: 'I',
      sgpa: 9.15,
      resultStatus: 'PASS',
      declarationDate: '18 August 2026',
      courses: [
        { code: 'BBC101', title: 'Environmental Studies', credits: 4, internalMarks: 28, externalMarks: 65, totalMarks: 93, finalGrade: 'O', gradePoint: 10.0, status: 'PASS' },
        { code: 'BBC102', title: 'Fundamentals of Management', credits: 4, internalMarks: 25, externalMarks: 58, totalMarks: 83, finalGrade: 'A+', gradePoint: 9.0, status: 'PASS' },
        { code: 'BBC103', title: 'Statistics for Business Decision', credits: 4, internalMarks: 24, externalMarks: 52, totalMarks: 76, finalGrade: 'A', gradePoint: 8.0, status: 'PASS' },
        { code: 'BBC104', title: 'IT for Management', credits: 4, internalMarks: 27, externalMarks: 61, totalMarks: 88, finalGrade: 'A+', gradePoint: 9.0, status: 'PASS' },
        { code: 'BBC105', title: 'Business Communication', credits: 4, internalMarks: 29, externalMarks: 64, totalMarks: 93, finalGrade: 'O', gradePoint: 10.0, status: 'PASS' },
        { code: 'BBC106', title: 'Micro Economics', credits: 4, internalMarks: 26, externalMarks: 55, totalMarks: 81, finalGrade: 'A+', gradePoint: 9.0, status: 'PASS' },
      ],
    },
    student1Path
  );
  console.log(`  ✅ Generated PDF for Student 1: ${student1Path}`);

  // Test Student 2: MBA 7 courses
  const student2Path = path.join(outputDir, 'TEST_2026MBA002_Sem_I.pdf');
  await generateGradeCardPdf(
    {
      studentName: 'Priya Verma',
      regNumber: '2026MBA002',
      rollNumber: 'SSU/2026/MBA/002',
      programmeName: 'Master of Business Administration (MBA)',
      academicSession: '2025-26',
      examSession: 'January 2026',
      examType: 'REGULAR',
      batch: '2025-26',
      semester: 'I',
      sgpa: 8.75,
      resultStatus: 'PASS',
      declarationDate: '18 August 2026',
      courses: [
        { code: 'MBA101', title: 'Organizational Behavior', credits: 4, internalMarks: 26, externalMarks: 58, totalMarks: 84, finalGrade: 'A+', gradePoint: 9.0, status: 'PASS' },
        { code: 'MBA102', title: 'Managerial Economics', credits: 4, internalMarks: 22, externalMarks: 50, totalMarks: 72, finalGrade: 'A', gradePoint: 8.0, status: 'PASS' },
        { code: 'MBA103', title: 'Accounting for Managers', credits: 4, internalMarks: 24, externalMarks: 56, totalMarks: 80, finalGrade: 'A+', gradePoint: 9.0, status: 'PASS' },
        { code: 'MBA104', title: 'Marketing Management', credits: 4, internalMarks: 28, externalMarks: 62, totalMarks: 90, finalGrade: 'O', gradePoint: 10.0, status: 'PASS' },
        { code: 'MBA105', title: 'Human Resource Management', credits: 4, internalMarks: 25, externalMarks: 54, totalMarks: 79, finalGrade: 'A', gradePoint: 8.0, status: 'PASS' },
        { code: 'MBA106', title: 'Corporate Finance', credits: 4, internalMarks: 23, externalMarks: 52, totalMarks: 75, finalGrade: 'A', gradePoint: 8.0, status: 'PASS' },
        { code: 'UHPC101', title: 'HAPPINESS CONNECT', credits: 2, internalMarks: 20, externalMarks: 45, totalMarks: 65, finalGrade: 'B+', gradePoint: 7.0, status: 'PASS' },
      ],
    },
    student2Path
  );
  console.log(`  ✅ Generated PDF for Student 2: ${student2Path}`);

  console.log('🎉 Grade Card PDF Generation Test PASSED cleanly!');
}

testPdfGeneration().catch((err) => {
  console.error('❌ PDF Generation Error:', err);
  process.exit(1);
});
