import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@material-ui/core';
import { replaceDocument } from 'src/services/driverService';
import { describeSaveError, useActionFeedback } from 'src/components/ActionFeedback';

const MAX_BYTES = 10 * 1024 * 1024;
const ERRORS = {
  401: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
  403: 'ไม่มีสิทธิ์อัปโหลดเอกสารนี้',
  404: 'ไม่พบข้อมูลที่ต้องการแก้ไข',
  413: 'ไฟล์มีขนาดเกินขีดจำกัดของเซิร์ฟเวอร์',
  422: 'ไฟล์ไม่ถูกต้อง ใช้ได้เฉพาะ PDF, JPG หรือ PNG ขนาดไม่เกิน 10 MB'
};

/** Upload button that replaces one document; the previous file is removed by the backend. */
export default function DocumentUploadButton({
  registry, locator, type, hasFile, imageOnly, getCsrfToken, onUploaded
}) {
  const { confirm, notify } = useActionFeedback();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const accepted = imageOnly ? ['image/jpeg'] : ['application/pdf', 'image/jpeg', 'image/png'];
  const idleLabel = hasFile ? 'อัปโหลดใหม่' : 'อัปโหลด';
  const upload = async (event) => {
    const input = event.target;
    const file = input.files[0];
    input.value = '';
    if (!file || busy) return;
    if (!accepted.includes(file.type) || !file.size || file.size > MAX_BYTES) {
      setError(imageOnly ? 'เลือกไฟล์ JPG ขนาดไม่เกิน 10 MB' : 'เลือกไฟล์ PDF, JPG หรือ PNG ขนาดไม่เกิน 10 MB');
      return;
    }
    if (!(await confirm({
      title: hasFile ? 'ยืนยันการเปลี่ยนเอกสาร' : 'ยืนยันการอัปโหลดเอกสาร',
      message: hasFile ? `อัปโหลด ${file.name} แทนไฟล์เดิม ไฟล์เดิมจะถูกลบ` : `อัปโหลด ${file.name} ใช่ไหม`
    }))) return;
    setBusy(true);
    setError('');
    try {
      const reference = await replaceDocument({
        registry, locator, type, file, csrfToken: await getCsrfToken()
      });
      notify({ success: true, message: 'อัปโหลดเอกสารเรียบร้อยแล้ว' });
      onUploaded(type, reference);
    } catch (requestError) {
      const message = describeSaveError(requestError, ERRORS);
      setError(message);
      notify({ success: false, title: 'อัปโหลดไม่สำเร็จ', message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box display="inline-flex" flexDirection="column" alignItems="flex-end" ml={1}>
      <Button component="label" variant="outlined" color="primary" size="small" disabled={busy}>
        {busy ? 'กำลังอัปโหลด...' : idleLabel}
        <input hidden type="file" accept={accepted.join(',')} onChange={upload} aria-label={`Upload ${type}`} />
      </Button>
      {error && <Typography variant="caption" color="error" role="alert">{error}</Typography>}
    </Box>
  );
}

DocumentUploadButton.propTypes = {
  registry: PropTypes.oneOf(['driver', 'employee', 'vehicle']).isRequired,
  locator: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  type: PropTypes.string.isRequired,
  hasFile: PropTypes.bool,
  imageOnly: PropTypes.bool,
  getCsrfToken: PropTypes.func.isRequired,
  onUploaded: PropTypes.func.isRequired
};

DocumentUploadButton.defaultProps = { hasFile: false, imageOnly: false };
