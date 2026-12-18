import { db } from '../src/lib/db';

const OFFICIAL_PROGRAMMES = [
  {
    code: 'BBA',
    name: 'Bachelor of Business Administration (BBA)',
    department: 'Faculty of Management Studies',
    duration: '3 Years',
    status: 'ACTIVE',
  },
  {
    code: 'MBA',
    name: 'Master of Business Administration (MBA)',
    department: 'Faculty of Management Studies',
    duration: '2 Years',
    status: 'ACTIVE',
  },
  {
    code: 'BCOM',
    name: 'Bachelor of Commerce (Hons.) (B.Com)',
    department: 'Faculty of Commerce and Management',
    duration: '3 Years',
    status: 'ACTIVE',
  },
  {
    code: 'MA-YOGA',
    name: 'M.A. in Yoga',
    department: 'Department of Yogic Science and Naturopathy',
    duration: '2 Years',
    status: 'ACTIVE',
  },
  {
    code: 'MA-HINDU',
    name: 'M.A. in Hindu Studies',
    department: 'Faculty of Indology and Humanities',
    duration: '2 Years',
    status: 'ACTIVE',
  },
  {
    code: 'MPA',
    name: 'Master of Public Administration (MPA)',
    department: 'Faculty of Public Policy and Governance',
    duration: '2 Years',
    status: 'ACTIVE',
  },
];

async function seedProgrammes() {
  console.log('🌱 Seeding official SSU ODL Master Programmes...');

  for (const prog of OFFICIAL_PROGRAMMES) {
    const existing = await db.programme.findUnique({ where: { code: prog.code } });
    if (existing) {
      await db.programme.update({
        where: { id: existing.id },
        data: {
          name: prog.name,
          department: prog.department,
          duration: prog.duration,
          status: 'ACTIVE',
        },
      });
      console.log(`  ✅ Updated programme: ${prog.code} — ${prog.name}`);
    } else {
      await db.programme.create({
        data: prog,
      });
      console.log(`  ✨ Created programme: ${prog.code} — ${prog.name}`);
    }
  }

  console.log('🎉 Official SSU ODL Programmes successfully seeded and activated in DB!');
}

seedProgrammes().catch((err) => {
  console.error('❌ Failed to seed programmes:', err);
  process.exit(1);
});
