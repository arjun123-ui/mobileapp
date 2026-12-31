import React from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useHodStream } from '../../../context/HodStreamContext';
import { isMbaPgContext } from '../../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../../pages/pg/shared/isMcaPgScope';
import MbaProgressReportScreen from '../../pg/mba/MbaProgressReportScreen';
import McaProgressReportScreen from '../../pg/mca/McaProgressReportScreen';
import ProgressReportExplorerScreen from '../../common/ProgressReportExplorerScreen';

export default function HodStudentProgressReportScreen({
  externalDepartmentId = null,
  academicLevel: propLevel = '',
}) {
  const { user } = useAuth();
  const hodStream = useHodStream();

  if (isMbaPgContext({ user, stream: hodStream })) {
    return <MbaProgressReportScreen role="HOD" />;
  }
  if (isMcaPgContext({ user, stream: hodStream })) {
    return <McaProgressReportScreen role="HOD" />;
  }
  return (
    <ProgressReportExplorerScreen
      role="HOD"
      academicLevel={propLevel || hodStream?.academicLevel || user?.academic_level || 'UG'}
      externalDepartmentId={externalDepartmentId}
    />
  );
}
