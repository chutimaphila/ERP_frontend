import { useEffect, useRef } from 'react';
import { useActionFeedback } from 'src/components/ActionFeedback';
import { fetchPayeeDocument, payeeErrorMessage } from 'src/services/paymentRequestService';

/** Opens a payee document in a new tab: a picked File or a stored one. */
export default function useDocumentTab() {
  const { notify } = useActionFeedback();
  const urlsRef = useRef([]);

  useEffect(() => () => urlsRef.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const openWith = async (load) => {
    // Open the tab inside the click; Safari blocks window.open after an await.
    const tab = window.open('', '_blank');
    if (!tab) {
      notify({ success: false, message: 'เบราว์เซอร์บล็อกการเปิดแท็บใหม่ กรุณาอนุญาตป๊อปอัปแล้วลองอีกครั้ง' });
      return;
    }
    tab.opener = null;
    try {
      const url = URL.createObjectURL(await load());
      urlsRef.current.push(url);
      tab.location.href = url;
    } catch (error) {
      tab.close();
      notify({ success: false, message: payeeErrorMessage(error) });
    }
  };

  return {
    openFile: (file) => openWith(async () => file),
    openDocument: (vehicleId, kind) => openWith(() => fetchPayeeDocument(vehicleId, kind))
  };
}
