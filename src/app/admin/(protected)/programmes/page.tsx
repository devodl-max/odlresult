import React from 'react';
import { db } from '@/lib/db';
import { ProgrammeClient } from './ProgrammeClient';

export const dynamic = 'force-dynamic';

export default async function AdminProgrammesPage() {
  const programmes = await db.programme.findMany({
    orderBy: { code: 'asc' },
    include: {
      _count: {
        select: { students: true, courses: true, resultBatches: true },
      },
    },
  });

  return <ProgrammeClient initialProgrammes={programmes} />;
}
