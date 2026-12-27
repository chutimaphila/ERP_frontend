import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink, useHistory } from 'react-router-dom';
import {
  Box, Button, Card, CircularProgress, Container, Link, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import AddOutlinedIcon from '@material-ui/icons/AddOutlined';
import Label from 'src/components/Label';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import useSessionState from 'src/hooks/useSessionState';
import { listPaymentRequests, paymentRequestErrorMessage } from 'src/services/paymentRequestService';
import { canUsePaymentRequests } from 'src/utils/permissions';
import {
  EXPENSE_TYPES, LIST_PATH, STATUSES, dateText, money, tabsFor
} from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  card: { marginTop: theme.spacing(2) },
  tabs: { borderBottom: '1px solid #D9E4EB' },
  count: {
    marginLeft: theme.spacing(1), padding: '1px 9px', borderRadius: 10, background: '#E2E8F0', fontSize: 12
  },
  table: {
    minWidth: 980,
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 },
    '& tbody tr': { cursor: 'pointer' }
  },
  nowrap: { whiteSpace: 'nowrap' },
  title: { minWidth: 200, overflowWrap: 'anywhere' },
  small: { display: 'block', color: theme.palette.text.secondary, fontSize: 12 },
  empty: { padding: theme.spacing(5, 2), textAlign: 'center' }
}));

/** "ใบเบิกเงิน": what the user may see, grouped into the tabs of their department. */
function PaymentRequestListView({ module }) {
  const classes = useStyles();
  const history = useHistory();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const allowed = profileReady && canUsePaymentRequests(user);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tabId, setTabId] = useSessionState('payment-request-tab', '');

  const load = useCallback(async () => {
    if (!allowed) return;
    setError('');
    try {
      const result = await listPaymentRequests();
      if (isMountedRef.current) setData(result);
    } catch (err) {
      if (isMountedRef.current) setError(paymentRequestErrorMessage(err));
    }
  }, [allowed, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);

  const tabs = data ? tabsFor(data.viewer.department) : [];
  const tab = tabs.find(({ id }) => id === tabId) || tabs[0];
  const rows = tab ? data.requests.filter(tab.match) : [];

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description="ใช้แทนใบเบิกเงินสีฟ้า ยื่นเบิก แนบเอกสาร และติดตามสถานะได้ในหน้านี้"
          action={allowed ? (
            <Button
              color="primary"
              variant="contained"
              startIcon={<AddOutlinedIcon />}
              component={RouterLink}
              to={`${LIST_PATH}/new`}
            >
              สร้างใบเบิกเงิน
            </Button>
          ) : null}
        />
        {profileReady && !allowed && (
          <Box mt={2}>
            <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ใช้งานใบเบิกเงิน</Alert>
          </Box>
        )}
        {error && (
          <Box mt={2}>
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}>
              {error}
            </Alert>
          </Box>
        )}
        {allowed && !data && !error && <Box py={6} textAlign="center"><CircularProgress /></Box>}
        {data && (
          <Card className={classes.card}>
            <Tabs
              className={classes.tabs}
              value={tab.id}
              onChange={(event, value) => setTabId(value)}
              indicatorColor="primary"
              textColor="primary"
              variant="scrollable"
              scrollButtons="auto"
            >
              {tabs.map(({ id, label, match }) => (
                <Tab
                  key={id}
                  value={id}
                  label={(
                    <span>
                      {label}
                      <span className={classes.count}>{data.requests.filter(match).length}</span>
                    </span>
                  )}
                />
              ))}
            </Tabs>
            {rows.length === 0 ? (
              <Typography className={classes.empty} color="textSecondary">ไม่มีรายการในกลุ่มนี้</Typography>
            ) : (
              <TableContainer>
                <Table className={classes.table}>
                  <TableHead>
                    <TableRow>
                      <TableCell>เลขที่</TableCell>
                      <TableCell>เรื่อง</TableCell>
                      <TableCell>ผู้เบิก</TableCell>
                      <TableCell className={classes.nowrap}>วันที่ยื่นเบิก</TableCell>
                      <TableCell className={classes.nowrap}>วันที่รับเงิน</TableCell>
                      <TableCell align="right">จำนวนเงิน (บาท)</TableCell>
                      <TableCell>สถานะ</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow
                        key={row.id}
                        onClick={() => history.push(`${LIST_PATH}/${row.id}`)}
                      >
                        <TableCell className={classes.nowrap}>
                          {/* the keyboard reaches the link; the row is only a bigger target */}
                          <Link
                            component={RouterLink}
                            to={`${LIST_PATH}/${row.id}`}
                            onClick={(event) => event.stopPropagation()}
                          >
                            {row.requestNo}
                          </Link>
                        </TableCell>
                        <TableCell className={classes.title}>
                          {row.title || '(ยังไม่ระบุเรื่อง)'}
                          <span className={classes.small}>{EXPENSE_TYPES[row.expenseType] || '-'}</span>
                        </TableCell>
                        <TableCell>
                          {row.ownerName}
                          <span className={classes.small}>{row.department}</span>
                        </TableCell>
                        <TableCell className={classes.nowrap}>
                          {dateText(row.submittedAt)}
                        </TableCell>
                        <TableCell className={classes.nowrap}>
                          {dateText(row.completedAt)}
                        </TableCell>
                        <TableCell align="right">{money(row.total)}</TableCell>
                        <TableCell className={classes.nowrap}>
                          <Label color={STATUSES[row.status].color}>
                            {STATUSES[row.status].label}
                          </Label>
                          {row.accountantName && (
                            <span className={classes.small}>{`บัญชี: ${row.accountantName}`}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        )}
      </Container>
    </Page>
  );
}

PaymentRequestListView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default PaymentRequestListView;
