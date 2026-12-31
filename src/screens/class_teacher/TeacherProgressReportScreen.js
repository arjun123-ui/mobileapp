import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaProgressReportScreen from '../pg/mba/MbaProgressReportScreen';
import McaProgressReportScreen from '../pg/mca/McaProgressReportScreen';
import ProgressReportExplorerScreen from '../common/ProgressReportExplorerScreen';

export default function TeacherProgressReportScreen() {
  const { user } = useAuth();
  if (isMbaPgContext({ user })) return <MbaProgressReportScreen role="CLASS_TEACHER" />;
  if (isMcaPgContext({ user })) return <McaProgressReportScreen role="CLASS_TEACHER" />;
  return (
    <ProgressReportExplorerScreen
      role="CLASS_TEACHER"
      academicLevel={user?.academic_level || 'UG'}
    />
  );
}
