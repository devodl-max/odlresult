import { db } from '../src/lib/db';

export function formatDobValue(rawVal: any): string {
  if (!rawVal) return '2000-01-01';
  const str = String(rawVal).trim();
  if (!str) return '2000-01-01';

  // 1. Check if numeric Excel serial number (e.g., 37390 or "37390.22928240741")
  const num = Number(str);
  if (!isNaN(num) && num > 1000 && num < 100000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const dateMs = excelEpoch.getTime() + num * 86400 * 1000;
    const d = new Date(dateMs);
    if (!isNaN(d.getTime())) {
      const year = d.getUTCFullYear();
      const month = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }

  // 2. Check if DD/MM/YYYY or DD-MM-YYYY format
  if (str.includes('/') || str.includes('-')) {
    const parts = str.split(/[/.\-]/);
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
      }
      if (parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
  }

  // 3. ISO Date String
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const year = parsed.getUTCFullYear();
    const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
    const day = String(parsed.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return str;
}

async function fixStudentDobs() {
  console.log('🔧 Cleaning and normalizing Student DOB records in database...');

  const students = await db.student.findMany();
  let updatedCount = 0;

  for (const s of students) {
    const cleanDob = formatDobValue(s.dob);
    if (cleanDob !== s.dob) {
      await db.student.update({
        where: { id: s.id },
        data: { dob: cleanDob },
      });
      console.log(`  ✅ Student ${s.name} (${s.regNumber}): '${s.dob}' ➔ '${cleanDob}'`);
      updatedCount++;
    }
  }

  console.log(`🎉 Finished! Updated ${updatedCount} student DOB records.`);
}

fixStudentDobs().catch((err) => {
  console.error('❌ Failed to fix DOBs:', err);
  process.exit(1);
});
