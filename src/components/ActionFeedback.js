import React, {
  createContext, useCallback, useContext, useMemo, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Typography
} from '@material-ui/core';
import HelpOutlineIcon from '@material-ui/icons/HelpOutline';
import CheckCircleOutlineIcon from '@material-ui/icons/CheckCircleOutline';
import ErrorOutlineIcon from '@material-ui/icons/ErrorOutline';

// Centered confirm and result dialogs for every Master Data add, edit and delete.

const SAVE_ERRORS = {
  401: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
  403: 'บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้',
  404: 'ไม่พบข้อมูลนี้แล้ว อาจถูกลบหรือแก้ไขโดยผู้ใช้อื่น',
  409: 'ข้อมูลขัดแย้งกับข้อมูลที่มีอยู่ เช่น ข้อมูลซ้ำ หรือถูกแก้ไขไปแล้ว',
  413: 'ไฟล์มีขนาดเกินขีดจำกัดของเซิร์ฟเวอร์',
  422: 'ข้อมูลไม่ถูกต้อง',
  500: 'ระบบบันทึกไม่สำเร็จ กรุณาแจ้งผู้ดูแลระบบ',
  503: 'ฐานข้อมูลไม่พร้อมใช้งานชั่วคราว กรุณาลองใหม่'
};

/**
 * Thai reason for a failed save. `overrides` replaces the generic text per HTTP status;
 * a 422 keeps the backend detail because it names the invalid field.
 */
export function describeSaveError(error, overrides = {}) {
  const response = error && error.response;
  if (!response) return (error && error.message) || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่';
  const reason = overrides[response.status] || SAVE_ERRORS[response.status];
  const detail = response.data && response.data.message;
  if (response.status === 422 && !overrides[422] && detail) return `${reason} (${detail})`;
  return reason || detail || 'บันทึกไม่สำเร็จ';
}

// Without a provider (unit tests, pages outside the app shell) actions proceed silently.
const ActionFeedbackContext = createContext({
  confirm: () => Promise.resolve(true),
  notify: () => {}
});

export const useActionFeedback = () => useContext(ActionFeedbackContext);

export function ActionFeedbackProvider({ children }) {
  const [confirmState, setConfirmState] = useState(null);
  const [result, setResult] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback(({
    title, message, confirmLabel = 'ยืนยัน', danger = false
  }) => new Promise((resolve) => {
    resolver.current = resolve;
    setConfirmState({
      title, message, confirmLabel, danger
    });
  }), []);
  const answer = (value) => {
    if (resolver.current) resolver.current(value);
    resolver.current = null;
    setConfirmState(null);
  };
  const notify = useCallback(({ success, title, message }) => {
    setResult({
      success,
      title: title || (success ? 'บันทึกสำเร็จ' : 'บันทึกไม่สำเร็จ'),
      message
    });
  }, []);
  const value = useMemo(() => ({ confirm, notify }), [confirm, notify]);

  return (
    <ActionFeedbackContext.Provider value={value}>
      {children}
      <Dialog open={Boolean(confirmState)} onClose={() => answer(false)} maxWidth="xs" fullWidth>
        {confirmState && (
          <>
            <DialogContent>
              <Box textAlign="center" pt={2}>
                <HelpOutlineIcon
                  style={{ fontSize: 56 }}
                  color={confirmState.danger ? 'error' : 'primary'}
                />
                <Typography variant="h5" gutterBottom>{confirmState.title}</Typography>
                {confirmState.message && (
                  <Typography variant="body1" color="textSecondary">{confirmState.message}</Typography>
                )}
              </Box>
            </DialogContent>
            <DialogActions style={{ justifyContent: 'center', paddingBottom: 16 }}>
              <Button variant="outlined" onClick={() => answer(false)}>ยกเลิก</Button>
              <Box ml={1}>
                <Button
                  variant="contained"
                  color={confirmState.danger ? 'secondary' : 'primary'}
                  onClick={() => answer(true)}
                  autoFocus
                >
                  {confirmState.confirmLabel}
                </Button>
              </Box>
            </DialogActions>
          </>
        )}
      </Dialog>
      <Dialog open={Boolean(result)} onClose={() => setResult(null)} maxWidth="xs" fullWidth>
        {result && (
          <>
            <DialogContent>
              <Box textAlign="center" pt={2} role="alert">
                {result.success
                  ? <CheckCircleOutlineIcon style={{ fontSize: 64, color: '#2e7d32' }} />
                  : <ErrorOutlineIcon style={{ fontSize: 64 }} color="error" />}
                <Typography variant="h5" gutterBottom>{result.title}</Typography>
                {result.message && (
                  <Typography variant="body1" color="textSecondary">{result.message}</Typography>
                )}
              </Box>
            </DialogContent>
            <DialogActions style={{ justifyContent: 'center', paddingBottom: 16 }}>
              <Button variant="contained" color="primary" onClick={() => setResult(null)} autoFocus>
                ตกลง
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </ActionFeedbackContext.Provider>
  );
}

ActionFeedbackProvider.propTypes = { children: PropTypes.node.isRequired };
