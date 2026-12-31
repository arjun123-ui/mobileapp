export const ALLIED_DISCIPLINE_CLUSTERS = [
  ['BCA', 'BSC_CS'],
  ['BA_CE', 'BA_LIT'],
  ['BBA', 'BBA1122', 'BCOM'],
];

export function checkMinorRestriction(studentCourseCode, candidateCourseCode, paperType) {
  const pType = (paperType || '').toUpperCase().trim();
  const sCode = (studentCourseCode || '').toUpperCase().trim();
  const cCode = (candidateCourseCode || '').toUpperCase().trim();

  const isMinorOrMdc = pType.includes('MINOR') || pType === 'MDC';
  if (!isMinorOrMdc || !sCode || !cCode) {
    return { isRestricted: false, reason: null };
  }

  if (sCode === cCode) {
    return {
      isRestricted: true,
      reason: `Students enrolled in ${sCode} cannot choose a minor from their own programme.`,
    };
  }

  for (const cluster of ALLIED_DISCIPLINE_CLUSTERS) {
    if (cluster.includes(sCode) && cluster.includes(cCode)) {
      return {
        isRestricted: true,
        reason: `${sCode} and ${cCode} belong to an allied discipline cluster. Selection of this minor is prohibited.`,
      };
    }
  }

  return { isRestricted: false, reason: null };
}
