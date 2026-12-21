// Per-course maximum marks for each component, captured from the COE marks sheets.
// Used to re-grade edited marks with the same rules the importer applies.
// Any course not listed defaults to the standard 30 + 70 = 100 structure.
export interface CourseMaxes {
  maxInternal: number;
  maxExternal: number;
  maxTotal: number;
  internalOnly: boolean;
}

export const COURSE_MAXES: Record<string, CourseMaxes> = {
  "BBC 101": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 102": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 103": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 104": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 105": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 106": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 201": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 202": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 203": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 204": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 205": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BBC 206": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 101": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 102": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 103": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 104": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 105": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 106": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 201": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 202": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 203": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 204": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 205": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "BCC 206": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS 101": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS 102": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS 103": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS 104": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS 201": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS 202": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS 203": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS 204": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS-301": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS-302": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS-303": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MHS-304": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-AECC-I": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-AECC-II": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-CC-101": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-CC-102": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-CC-103": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-CC-104": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-CC-201": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-CC-202": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-CC-203": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-CC-204": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MOD-DSE-I": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCP-105": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCP-206": { maxInternal: 50, maxExternal: 100, maxTotal: 150, internalOnly: false },
  "MSY-SCT-101": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCT-102": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCT-103": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCT-104": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCT-201": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCT-202": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCT-203": { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false },
  "MSY-SCT-204": { maxInternal: 20, maxExternal: 30, maxTotal: 50, internalOnly: false },
  "MSY-SCT-205": { maxInternal: 20, maxExternal: 30, maxTotal: 50, internalOnly: false },
  "UHPC 101": { maxInternal: 50, maxExternal: 0, maxTotal: 50, internalOnly: true },
};

export const DEFAULT_MAXES: CourseMaxes = { maxInternal: 30, maxExternal: 70, maxTotal: 100, internalOnly: false };

export function courseMaxes(code: string): CourseMaxes {
  return COURSE_MAXES[code] ?? DEFAULT_MAXES;
}
