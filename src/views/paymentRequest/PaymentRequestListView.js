import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink, useHistory } from 'react-router-dom';
import {
  Box, Button, ButtonBase, Card, CircularProgress, Container, Link, Tab, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Tabs, Typography, makeStyles, useMediaQuery
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import AddOutlinedIcon from '@material-ui/icons/AddOutlined';
import AssessmentOutlinedIcon from '@material-ui/icons/AssessmentOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import Label from 'src/components/Label';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import useSessionState from 'src/hooks/useSessionState';
import { listPaymentRequests, paymentRequestErrorMessage } from 'src/services/paymentRequestService';
import { canUsePaymentRequests } from 'src/utils/permissions';
import ListFilters from './ListFilters';
import ReportDialog from './ReportDialog';
import {
  APPROVAL_PATH, EXPENSE_TYPES, LIST_PATH, NO_FILTERS, STATUSES, TABS, dateText, matchesFilters,
  money, withoutApprovals
} from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  card: { marginTop: theme.spacing(2) },
  // flex gap does not render in this app; use child margins
  headerButtons: {
    display: 'flex', flexWrap: 'wrap', margin: theme.spacing(-0.5), '& > *': { margin: theme.spacing(0.5) }
  },
  tabs: {
    borderBottom: '1px solid #D9E4EB',
    // phones: all three tabs share the width, nothing to scroll sideways
    [theme.breakpoints.down('xs')]: {
      '& button': {
        flex: '1 1 auto', minWidth: 0, padding: theme.spacing(1, 0.5), fontSize: 13
      },
      '& $count': { marginLeft: 4, padding: '1px 6px', fontSize: 11 }
    }
  },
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
  empty: { padding: theme.spacing(5, 2), textAlign: 'center' },
  item: {
    display: 'block',
    width: '100%',
    padding: theme.spacing(2),
    textAlign: 'left',
    '& $small': { lineHeight: 1.6 },
    '& + &': { borderTop: '1px solid #D9E4EB' }
  },
  itemLine: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  itemNo: { color: theme.palette.primary.main, fontSize: 14 },
  itemTitle: { marginTop: theme.spacing(0.5), fontWeight: 600, overflowWrap: 'anywhere' },
  itemAmount: {
    marginLeft: theme.spacing(2), fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap'
  },
  itemText: { flex: '1 1 0', minWidth: 0, overflowWrap: 'anywhere' }
}));

/** "ใบเบิกเงิน": what the user may see, grouped by who has to act next. */
function PaymentRequestListView({ module }) {
  const classes = useStyles();
  const history = useHistory();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const allowed = profileReady && canUsePaymentRequests(user);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reporting, setReporting] = useState(false);
  const isNarrow = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [tabId, setTabId] = useSessionState('payment-request-tab', '');
  const [filters, setFilters] = useSessionState('payment-request-filters', NO_FILTERS);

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
  useAutoRefresh(load);

  const requests = data ? withoutApprovals(data) : [];
  const approvals = data ? data.requests.length - requests.length : 0;
  // until the user picks a tab, open the first one that has something in it
  const tab = TABS.find(({ id }) => id === tabId)
    || TABS.find(({ match }) => requests.some(match)) || TABS[0];
  const found = requests.filter((row) => matchesFilters(row, filters));
  const rows = found.filter(tab.match);

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description="ใช้แทนใบเบิกเงินสีฟ้า ยื่นเบิก แนบเอกสาร และติดตามสถานะได้ในหน้านี้"
          action={allowed ? (
            <div className={classes.headerButtons}>
              {data && data.viewer.canReport && (
                <Button
                  color="primary"
                  variant="outlined"
                  startIcon={<AssessmentOutlinedIcon />}
                  onClick={() => setReporting(true)}
                >
                  รายงานการจ่าย
                </Button>
              )}
              <Button
                color="primary"
                variant="contained"
                startIcon={<AddOutlinedIcon />}
                component={RouterLink}
                to={`${LIST_PATH}/new`}
              >
                สร้างใบเบิกเงิน
              </Button>
            </div>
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
        {approvals > 0 && (
          <Box mt={2}>
            <Alert severity="info" action={<Button color="inherit" size="small" component={RouterLink} to={APPROVAL_PATH}>ไปที่เมนู</Button>}>
              {`มี ${approvals} ใบรอคุณอนุมัติ อยู่ในเมนูอนุมัติรายการเบิก`}
            </Alert>
          </Box>
        )}
        {data && (
          <Card className={classes.card}>
            <ListFilters requests={requests} filters={filters} onChange={setFilters} />
            <Tabs
              className={classes.tabs}
              value={tab.id}
              onChange={(event, value) => setTabId(value)}
              indicatorColor="primary"
              textColor="primary"
            >
              {TABS.map(({ id, label, match }) => (
                <Tab
                  key={id}
                  value={id}
                  label={(
                    <span>
                      {label}
                      <span className={classes.count}>{found.filter(match).length}</span>
                    </span>
                  )}
                />
              ))}
            </Tabs>
            {rows.length === 0 && (
              <Typography className={classes.empty} color="textSecondary">
                {found.length < requests.length ? 'ไม่พบรายการที่ตรงกับการค้นหาหรือตัวกรองในกลุ่มนี้' : 'ไม่มีรายการในกลุ่มนี้'}
              </Typography>
            )}
            {isNarrow && rows.map((row) => (
              <ButtonBase
                key={row.id}
                className={classes.item}
                component={RouterLink}
                to={`${LIST_PATH}/${row.id}`}
              >
                <span className={classes.itemLine}>
                  <span className={classes.itemNo}>{row.requestNo}</span>
                  <Label color={STATUSES[row.status].color}>{STATUSES[row.status].label}</Label>
                </span>
                <Typography className={classes.itemTitle} color="textPrimary">
                  {row.title || '(ยังไม่ระบุเรื่อง)'}
                </Typography>
                <span className={classes.itemLine}>
                  <span className={classes.itemText}>
                    <span className={classes.small}>{EXPENSE_TYPES[row.expenseType] || '-'}</span>
                    <span className={classes.small}>{`${row.ownerName} · ${row.department}`}</span>
                  </span>
                  <Typography component="span" className={classes.itemAmount} color="textPrimary">
                    {`${money(row.total)} บาท`}
                  </Typography>
                </span>
                <span className={classes.small}>
                  {`ต้องทำจ่าย ${dateText(row.dueDate)}`}
                </span>
                <span className={classes.small}>
                  {`ยื่นเบิก ${dateText(row.submittedAt)} · รับเงิน ${dateText(row.completedAt)}`}
                </span>
                {row.accountantName && (
                  <span className={classes.small}>{`บัญชี: ${row.accountantName}`}</span>
                )}
                {row.pvNo && <span className={classes.small}>{`เลข PV: ${row.pvNo}`}</span>}
              </ButtonBase>
            ))}
            {!isNarrow && rows.length > 0 && (
              <TableContainer>
                <Table className={classes.table}>
                  <TableHead>
                    <TableRow>
                      <TableCell>เลขที่</TableCell>
                      <TableCell>เรื่อง</TableCell>
                      <TableCell>ผู้เบิก</TableCell>
                      <TableCell className={classes.nowrap}>วันที่ยื่นเบิก</TableCell>
                      <TableCell className={classes.nowrap}>วันที่ต้องทำจ่าย</TableCell>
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
                          {dateText(row.dueDate)}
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
                          {row.pvNo && <span className={classes.small}>{`เลข PV: ${row.pvNo}`}</span>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        )}
        {reporting && <ReportDialog onClose={() => setReporting(false)} />}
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
