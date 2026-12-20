import React from 'react';
import { VehicleForm } from '../VehicleEditView';
import VehicleListView from '../VehicleListView';

// /new opens the registration dialog over the vehicle list.
export default function VehicleCreateView() {
  return (
    <>
      <VehicleListView />
      <VehicleForm creating />
    </>
  );
}
