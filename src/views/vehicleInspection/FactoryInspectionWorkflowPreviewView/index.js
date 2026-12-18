import React, { useState } from 'react';
import InspectionRoundsView from '../InspectionRoundsView';
import InspectionWorkflowView from '../InspectionWorkflowView';

function FactoryInspectionWorkflowPreviewView() {
  const [selectedRound, setSelectedRound] = useState(null);
  if (selectedRound) {
    return (
      <InspectionWorkflowView
        initialRound={selectedRound}
        onBackToRounds={() => setSelectedRound(null)}
      />
    );
  }
  return <InspectionRoundsView onSelectRound={setSelectedRound} />;
}

export default FactoryInspectionWorkflowPreviewView;
