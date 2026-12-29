import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import CloudUploadOutlinedIcon from '@material-ui/icons/CloudUploadOutlined';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import {
  fetchPayeeDocument, listPayeeDocuments, payeeErrorMessage, uploadPayeeDocument
} from 'src/services/paymentRequestService';
import AttachmentsPanel from 'src/views/paymentRequest/AttachmentsPanel';
import { FILE_TYPES, checkFiles, dateTimeText } from 'src/views/paymentRequest/paymentRequestUtils';

const KINDS = { id_card: 'สำเนาบัตรประชาชน', bank_book: 'หน้าสมุดบัญชี' };

/** The newest of each kind is the one in use; all stay readable as evidence. */
const entriesOf = (documents, ownerName) => documents.map((document, index) => {
  const older = documents.slice(0, index).some(({ kind }) => kind === document.kind);
  const otherOwner = document.ownerName !== ownerName ? ` · เจ้าของรถตอนนั้น: ${document.ownerName || '-'}` : '';
  return {
    ...document,
    key: `document-${document.id}`,
    name: `${KINDS[document.kind]}${older ? ' (ฉบับเก่า)' : ''} · ${document.name}`,
    detail: `${dateTimeText(document.createdAt)} น. โดย ${document.uploadedByName}${otherOwner}`
  };
});

/** Attach and open the ID card copy and the bank book page of one vehicle's payee. */
function PayeeDocumentsDialog({
  vehicle, canWrite, csrfToken, onClose
}) {
  const isMountedRef = useIsMountedRef();
  const [documents, setDocuments] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const rows = await listPayeeDocuments(vehicle.vehicleId);
      if (isMountedRef.current) setDocuments(rows);
    } catch (err) {
      if (isMountedRef.current) setError(payeeErrorMessage(err));
    }
  }, [isMountedRef, vehicle.vehicleId]);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (kind, file) => {
    if (!file) return;
    const { problem } = checkFiles([file]);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await uploadPayeeDocument({ vehicleId: vehicle.vehicleId, kind, file }, csrfToken);
      if (isMountedRef.current) await load();
    } catch (err) {
      if (isMountedRef.current) setError(payeeErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  const missing = documents
    ? Object.keys(KINDS).filter((kind) => !documents.some((entry) => entry.kind === kind)) : [];

  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="lg" fullWidth style={{ zIndex: 1400 }} aria-labelledby="payee-documents-title">
      <DialogTitle id="payee-documents-title">
        {`เอกสารผู้รับเงิน · ทะเบียน ${[vehicle.plate, vehicle.province].filter(Boolean).join(' ') || vehicle.code || '-'} · ${vehicle.ownerName || 'ไม่มีชื่อเจ้าของรถ'}`}
      </DialogTitle>
      <DialogContent>
        {canWrite && (
          <Box display="flex" flexWrap="wrap" alignItems="center">
            {Object.keys(KINDS).map((kind) => (
              <Box mr={1} mb={1} key={kind}>
                <Button component="label" variant="outlined" color="primary" startIcon={<CloudUploadOutlinedIcon />} disabled={busy}>
                  {`แนบ${KINDS[kind]}`}
                  <input
                    hidden
                    type="file"
                    data-kind={kind}
                    accept={FILE_TYPES.join(',')}
                    disabled={busy}
                    onChange={(event) => {
                      const input = event.target;
                      upload(kind, input.files[0]);
                      input.value = ''; // the same file can be picked again after an error
                    }}
                  />
                </Button>
              </Box>
            ))}
            {busy && <CircularProgress size={24} />}
          </Box>
        )}
        {canWrite && (
          <Typography variant="body2" color="textSecondary">
            PDF, JPG หรือ PNG ไฟล์ละไม่เกิน 10 MB แนบใหม่ได้ ไฟล์เก่ายังเก็บไว้ตรวจย้อนหลัง
          </Typography>
        )}
        {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
        {!documents && !error && <Box py={3} textAlign="center"><CircularProgress /></Box>}
        {missing.length > 0 && (
          <Box mt={2}><Alert severity="info">{`ยังไม่มี: ${missing.map((kind) => KINDS[kind]).join(', ')}`}</Alert></Box>
        )}
        {documents && documents.length > 0 && (
          <AttachmentsPanel
            entries={entriesOf(documents, vehicle.ownerName)}
            editable={false}
            fetchFile={fetchPayeeDocument}
          />
        )}
      </DialogContent>
      <DialogActions><Button disabled={busy} onClick={onClose}>ปิด</Button></DialogActions>
    </Dialog>
  );
}

PayeeDocumentsDialog.propTypes = {
  vehicle: PropTypes.shape({
    vehicleId: PropTypes.number.isRequired,
    code: PropTypes.string,
    plate: PropTypes.string,
    province: PropTypes.string,
    ownerName: PropTypes.string
  }).isRequired,
  canWrite: PropTypes.bool.isRequired,
  csrfToken: PropTypes.string,
  onClose: PropTypes.func.isRequired
};
PayeeDocumentsDialog.defaultProps = { csrfToken: null };

export default PayeeDocumentsDialog;
