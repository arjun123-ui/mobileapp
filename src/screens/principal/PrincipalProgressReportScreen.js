import React, { useState } from 'react';
import { View } from 'react-native';
import ProgressReportExplorerScreen from '../common/ProgressReportExplorerScreen';
import MbaProgressReportScreen from '../pg/mba/MbaProgressReportScreen';
import McaProgressReportScreen from '../pg/mca/McaProgressReportScreen';
import { ChipBar, COLORS } from '../../components/ui/NativeUI';

export default function PrincipalProgressReportScreen() {
  const [tab, setTab] = useState('UG'); // UG | PG | MBA | MCA

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
        <ChipBar
          options={[
            { value: 'UG', label: 'UG Reports' },
            { value: 'PG', label: 'All PG' },
            { value: 'MBA', label: 'PG MBA' },
            { value: 'MCA', label: 'PG MCA' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'MBA' ? (
        <MbaProgressReportScreen role="PRINCIPAL" />
      ) : tab === 'MCA' ? (
        <McaProgressReportScreen role="PRINCIPAL" />
      ) : (
        <ProgressReportExplorerScreen
          role="PRINCIPAL"
          academicLevel={tab === 'PG' ? 'PG' : 'UG'}
          showLevelSwitcher={false}
          showDepartmentSelector
        />
      )}
    </View>
  );
}
