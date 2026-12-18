import React from 'react';
import FactoryInspectionView from '../FactoryInspectionView';
import searchMockVehicleByPlate from '../FactoryInspectionView/vehicleLookupMock';

function FactoryInspectionPreviewView() {
  return (
    <FactoryInspectionView
      lookupVehicle={searchMockVehicleByPlate}
      mockPreview
    />
  );
}

export default FactoryInspectionPreviewView;
