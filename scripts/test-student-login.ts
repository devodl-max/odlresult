import { db } from '../src/lib/db';
import { formatDobValue } from '../src/lib/date-utils';

async function testStudentLoginFlow() {
  console.log('🧪 Testing Student Login Authentication & Result Matching Flow...');

  const bbaProg = await db.programme.findFirst({ where: { code: 'BBA' } });
  if (!bbaProg) {
    console.error('❌ BBA Programme not found in DB.');
    process.exit(1);
  }

  const testCases = [
    { reg: '2026BBA001', dob: '2002-05-14', progId: bbaProg.id, expected: true, name: 'Aarav Sharma' },
    { reg: '2026bba001', dob: '14/05/2002', progId: bbaProg.id, expected: true, name: 'Aarav Sharma (Case & Date format test)' },
    { reg: '2026BBA002', dob: '2003-11-22', progId: bbaProg.id, expected: true, name: 'Ananya Pattnaik' },
    { reg: 'INVALID999', dob: '2000-01-01', progId: bbaProg.id, expected: false, name: 'Invalid Student' },
  ];

  for (const tc of testCases) {
    const cleanReg = tc.reg.trim();
    const cleanDob = formatDobValue(tc.dob);

    const allMatchingRegStudents = await db.student.findMany({
      where: { programmeId: tc.progId },
      include: {
        programme: true,
        semesterResults: { where: { status: 'PUBLISHED' } },
      },
    });

    const student = allMatchingRegStudents.find((s) => {
      const matchReg = s.regNumber.trim().toUpperCase() === cleanReg.toUpperCase();
      const studentCleanDob = formatDobValue(s.dob);
      const matchDob = studentCleanDob === cleanDob || s.dob.trim() === tc.dob.trim();
      return matchReg && matchDob;
    });

    const success = Boolean(student && student.semesterResults && student.semesterResults.length > 0);

    if (success === tc.expected) {
      console.log(`  ✅ Passed [${tc.name}]: Reg='${tc.reg}', DOB='${tc.dob}' ➔ ${success ? 'LOGIN SUCCESS & RESULT FOUND' : 'REJECTED CORRECTLY'}`);
    } else {
      console.error(`  ❌ Failed [${tc.name}]: Expected ${tc.expected} but got ${success}`);
      process.exit(1);
    }
  }

  console.log('\n🎉 Student Login Flow Verification PASSED cleanly!');
}

testStudentLoginFlow().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
