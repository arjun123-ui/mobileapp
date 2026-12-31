import React, { useState } from 'react';
import { View } from 'react-native';
import InterDepartmentStudentsExplorerScreen from '../common/InterDepartmentStudentsExplorerScreen';
import { ChipBar, COLORS } from '../../components/ui/NativeUI';

export default function HodInterDeptStudentsScreen({ initialTab = 'INCOMING' }) {
  const [tab, setTab] = useState(initialTab);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
        <ChipBar
          options={[
            { value: 'INCOMING', label: 'Incoming Inter-Dept' },
            { value: 'OUTGOING', label: 'Outgoing External' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      <InterDepartmentStudentsExplorerScreen defaultTab={tab} />
    </View>
  );
}
