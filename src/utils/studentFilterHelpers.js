export function matchClassByFilterContext(classes = [], filterContext = null) {
  if (!Array.isArray(classes) || classes.length === 0) return null;
  if (!filterContext || typeof filterContext !== 'object') return classes[0];

  const {
    department_id,
    academic_year_id,
    academic_year_name,
    year_number,
  } = filterContext;

  const sameDept = (c) => {
    if (!department_id) return true;
    const cDept = c.department_id ?? c.department ?? c.course?.department_id ?? c.course?.department;
    if (cDept === undefined || cDept === null) return true;
    return String(cDept) === String(department_id);
  };

  const sameAy = (c) => {
    if (academic_year_id) {
      const cAyId = c.academic_year_id ?? c.academic_year?.id;
      if (cAyId !== undefined && cAyId !== null && String(cAyId) === String(academic_year_id)) {
        return true;
      }
    }
    if (academic_year_name) {
      const cAyName = c.academic_year_name ?? c.academic_year?.name ?? '';
      if (String(cAyName) === String(academic_year_name)) return true;
    }
    return !academic_year_id && !academic_year_name;
  };

  const sameYearNum = (c) => {
    if (!year_number) return true;
    return String(c.year_number ?? '') === String(year_number);
  };

  return (
    classes.find((c) => sameDept(c) && sameAy(c) && sameYearNum(c)) ||
    classes.find((c) => sameDept(c) && sameAy(c)) ||
    classes.find((c) => sameDept(c) && sameYearNum(c)) ||
    classes.find((c) => sameDept(c)) ||
    classes[0]
  );
}

export function buildClassParams(level, filterContext) {
  const params = {};
  const effLevel = filterContext?.academic_level || level;
  if (effLevel) params.academic_level = effLevel;
  if (filterContext?.department_id) {
    params.department_id = filterContext.department_id;
  }
  if (filterContext?.academic_year_id) {
    params.academic_year_id = filterContext.academic_year_id;
  }
  if (filterContext?.year_number) {
    params.year_number = filterContext.year_number;
  }
  if (filterContext?.semester) {
    params.semester = filterContext.semester;
  }
  return params;
}
