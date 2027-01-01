import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CircularProgress, Container, Typography, makeStyles
} from '@material-ui/core';
import OpenInNewIcon from '@material-ui/icons/OpenInNew';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import HeaderActions from 'src/components/shared/HeaderActions';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import { canReadDriverReadiness } from 'src/utils/permissions';
import { fetchReadinessBoard, readinessErrorCode } from 'src/services/driverReadinessService';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', padding: theme.spacing(3) },
  bar: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing(1),
    padding: theme.spacing(1.5, 2),
    marginTop: theme.spacing(2)
  },
  muted: { fontSize: 13, color: theme.palette.text.secondary },
  open: { marginLeft: 'auto' },
  frame: {
    display: 'block',
    width: '100%',
    height: 'calc(100vh - 230px)',
    minHeight: 560,
    border: 0,
    borderRadius: 8,
    background: '#F8FAFC',
    marginTop: theme.spacing(2)
  },
  empty: { padding: theme.spacing(6), textAlign: 'center' }
}));

const ERROR_TEXT = {
  NO_FACTORY_ASSIGNED: 'บัญชีนี้ยังไม่มีโรงที่รับผิดชอบ ติดต่อผู้ดูแลเพื่อกำหนดโรงในหน้าจัดการสิทธิ์ OP',
  NO_FACTORY_ON_BOARD: 'โรงที่รับผิดชอบยังไม่มีในระบบ KPN DRIVER',
  TRIP_SERVICE_UNAVAILABLE: 'ระบบ KPN DRIVER ไม่ตอบ ลองใหม่อีกครั้ง',
  PERMISSION_DENIED: 'ไม่มีสิทธิ์ดูหน้านี้'
};

function useCsrfToken() {
  const localProfile = useLocalAccountProfile();
  const erpAuth = useStandaloneErpAuth();
  let currentUser = null;
  if (productionErpAuthEnabled) currentUser = erpAuth.user;
  else if (localMsalAuthEnabled) currentUser = localProfile.profile;
  return currentUser && typeof currentUser.csrfToken === 'string' ? currentUser.csrfToken : null;
}

/**
 * "เช็คความพร้อมคนขับ" (OPERATION CONTROL, 2026-12-30): KPN DRIVER's OP readiness board
 * (/kpndriver/opcheck) inside the ERP. No second login: the Backend gets a 12-hour pass that
 * shows only the factories this OP person is responsible for. Pressing the menu again gives a
 * new pass.
 */
function DriverReadinessView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const allowed = profileReady && canReadDriverReadiness(user);
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!allowed || !csrfToken) return;
    setLoading(true);
    setError('');
    try {
      const answer = await fetchReadinessBoard(csrfToken);
      if (isMountedRef.current) setBoard(answer);
    } catch (err) {
      if (isMountedRef.current) {
        setBoard(null);
        setError(ERROR_TEXT[readinessErrorCode(err)] || ERROR_TEXT.TRIP_SERVICE_UNAVAILABLE);
      }
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [allowed, csrfToken, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth={false} disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description="ดูความพร้อมของคนขับในโรงงานที่รับผิดชอบ ข้อมูลจาก KPN DRIVER"
          action={allowed && <HeaderActions onReload={load} loading={loading} />}
        />
        {profileReady && !allowed && (
          <Box mt={2}><Alert severity="warning">{ERROR_TEXT.PERMISSION_DENIED}</Alert></Box>
        )}
        {allowed && (
          <>
            <Card className={classes.bar}>
              <Typography className={classes.muted}>
                {board
                  ? `โรงที่รับผิดชอบ: ${board.factories.join(', ')} · ข้อมูลจาก KPN DRIVER อัปเดตทุก 30 วินาที`
                  : 'หน้าเช็คความพร้อมคนขับจาก KPN DRIVER'}
              </Typography>
              {board && (
                <Button
                  className={classes.open}
                  variant="contained"
                  color="primary"
                  endIcon={<OpenInNewIcon />}
                  href={board.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  เปิดเต็มจอ
                </Button>
              )}
            </Card>
            {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
            {loading && !board && (
              <div className={classes.empty}><CircularProgress size={28} /></div>
            )}
            {board && (
              <iframe
                key={board.url}
                className={classes.frame}
                src={board.url}
                title="เช็คความพร้อมคนขับ"
                referrerPolicy="no-referrer"
              />
            )}
          </>
        )}
      </Container>
    </Page>
  );
}

DriverReadinessView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType,
    sectionTitle: PropTypes.string,
    title: PropTypes.string
  }).isRequired
};

export default DriverReadinessView;
