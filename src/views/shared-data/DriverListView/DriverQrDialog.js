import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import QRCode from 'qrcode';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography
} from '@material-ui/core';

// QR of the employee code, downloadable as `<code>.png`.
function DriverQrDialog({ code, onClose }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    setSrc('');
    if (!code) return undefined;
    let active = true;
    QRCode.toDataURL(code, { width: 320, margin: 1 })
      .then((dataUrl) => active && setSrc(dataUrl))
      .catch(() => {});
    return () => { active = false; };
  }, [code]);

  return (
    <Dialog open={Boolean(code)} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{`QR Code รหัสพนักงาน ${code || ''}`}</DialogTitle>
      <DialogContent dividers>
        <Box display="flex" flexDirection="column" alignItems="center" py={1}>
          {src
            ? <img src={src} alt={`QR Code ${code}`} width={240} height={240} />
            : <CircularProgress aria-label="กำลังสร้าง QR Code" />}
          <Typography variant="h3" component="p">
            <strong>{code}</strong>
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
        <Button
          color="primary"
          variant="contained"
          component="a"
          href={src || undefined}
          download={`${code}.png`}
          disabled={!src}
        >
          ดาวน์โหลด
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DriverQrDialog.propTypes = {
  code: PropTypes.string,
  onClose: PropTypes.func.isRequired
};

DriverQrDialog.defaultProps = { code: null };

export default DriverQrDialog;
