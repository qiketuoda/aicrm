import React from 'react';
import { Route, Routes } from 'react-router-dom';
import BulkImportConfig from './BulkImportConfig';

const BulkImportConfigManagement: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<BulkImportConfig />} />
    </Routes>
  );
};

export default BulkImportConfigManagement;