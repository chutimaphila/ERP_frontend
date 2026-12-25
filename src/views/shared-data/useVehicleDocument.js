import { useEffect, useRef, useState } from 'react';
import { fetchVehicleDocument } from 'src/services/vehicleService';
import { hasPermission } from 'src/utils/permissions';

function documentErrorMessage(requestError) {
  const status = requestError && requestError.response && requestError.response.status;
  if (status === 401 || status === 403) return 'ไม่มีสิทธิ์ดูเอกสารยานพาหนะ';
  if (status === 404) return 'ไม่พบไฟล์เอกสารในระบบ';
  return 'เปิดเอกสารไม่สำเร็จ กรุณาลองใหม่';
}

/** Opens a stored vehicle document in a new tab; one request at a time. */
export default function useVehicleDocument(actualUser) {
  const [documentLoading, setDocumentLoading] = useState('');
  const [documentError, setDocumentError] = useState('');
  const documentRequestRef = useRef(false);
  const documentUrlsRef = useRef([]);
  const mountedRef = useRef(true);

  useEffect(() => () => {
    mountedRef.current = false;
    documentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const openDocument = async (vehicle, type) => {
    if (documentRequestRef.current
      || !hasPermission(actualUser && actualUser.permissions, 'vehicle.document.read')) return;
    // Open the tab inside the click; Safari blocks window.open after an await.
    const tab = window.open('', '_blank');
    if (!tab) {
      setDocumentError('เบราว์เซอร์บล็อกการเปิดแท็บใหม่ กรุณาอนุญาตป๊อปอัปแล้วลองอีกครั้ง');
      return;
    }
    tab.opener = null;
    documentRequestRef.current = true;
    setDocumentError('');
    setDocumentLoading(`${vehicle.ID}:${type}`);
    try {
      const blob = await fetchVehicleDocument(vehicle.ID, type);
      if (!mountedRef.current || tab.closed) {
        if (!tab.closed) tab.close();
        return;
      }
      const url = URL.createObjectURL(blob);
      documentUrlsRef.current.push(url);
      tab.location.href = url;
    } catch (requestError) {
      if (!tab.closed) tab.close();
      if (mountedRef.current) setDocumentError(documentErrorMessage(requestError));
    } finally {
      documentRequestRef.current = false;
      if (mountedRef.current) setDocumentLoading('');
    }
  };

  return {
    documentLoading, documentError, setDocumentError, openDocument
  };
}
