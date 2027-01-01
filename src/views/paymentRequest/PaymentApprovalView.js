import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box, Button, Card, CircularProgress, Container, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Tab, Tabs, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import { useActionFeedback } from 'src/components/ActionFeedback';
import Label from 'src/components/Label';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import useSessionState from 'src/hooks/useSessionState';
import {
  actOnPaymentRequest, listAccountants, listPaymentRequests, paymentRequestErrorMessage
} from 'src/services/paymentRequestService';
import { canUsePaymentRequests } from 'src/utils/permissions';
import { PAYMENT_REQUEST_CHANGED_EVENT } from './PaymentRequestBadge';
import RequestSignature from './RequestSignature';
import {
  APPROVAL_PATH, EXPENSE_TYPES, LIST_PATH, SIGNERS, STATUSES, dateText, isApproval, money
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
  empty: { padding: theme.spacing(5, 2), textAlign: 'center' },
  row: {
    display: 'flex',
    alignItems: 'center',
    padding: theme.spacing(2, 3),
    '& + &': { borderTop: '1px solid #D9E4EB' },
    [theme.breakpoints.down('sm')]: { display: 'block', padding: theme.spacing(2) }
  },
  text: { flex: '1 1 0', minWidth: 0, overflowWrap: 'anywhere' },
  number: { marginRight: theme.spacing(1), color: theme.palette.primary.main },
  amount: { fontWeight: 700, fontSize: 18, whiteSpace: 'nowrap' },
  // flex gap does not render in this app; use child margins
  buttons: {
    display: 'flex',
    marginLeft: theme.spacing(2),
    '& > * + *': { marginLeft: theme.spacing(1) },
    [theme.breakpoints.down('sm')]: {
      marginTop: theme.spacing(1), marginLeft: 0, '& > *': { flex: '1 1 0', minHeight: 44 }
    }
  }
}));

const TABS = [
  {
    id: 'waiting', label: 'รายการที่ต้องอนุมัติ', match: isApproval, empty: 'ไม่มีใบเบิกที่รออนุมัติ'
  },
  {
    id: 'approved', label: 'อนุมัติแล้ว', match: (row) => row.approvedByMe && !isApproval(row), empty: 'ยังไม่มีใบเบิกที่คุณอนุมัติ'
  }
];

/** "อนุมัติรายการเบิก": what waits for this Managing Director and what they approved. */
function PaymentApprovalView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { notify } = useActionFeedback();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const allowed = profileReady && canUsePaymentRequests(user);
  const [data, setData] = useState(null); // { approves, rows, accountants }
  const [tabId, setTabId] = useSessionState('payment-approval.tab', TABS[0].id);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState(null); // the request in the dialog
  const [accountantId, setAccountantId] = useState('');
  const [signature, setSignature] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');

  const load = useCallback(async () => {
    if (!allowed) return;
    setError('');
    try {
      const { viewer, requests } = await listPaymentRequests();
      const accountants = viewer.approves ? await listAccountants() : [];
      if (!isMountedRef.current) return;
      setData({ approves: viewer.approves, rows: requests, accountants });
    } catch (err) {
      if (isMountedRef.current) setError(paymentRequestErrorMessage(err));
    }
  }, [allowed, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load, !busy);

  const tab = TABS.find(({ id }) => id === tabId);
  const rows = data ? data.rows.filter(tab.match) : [];

  const pick = (row) => {
    setDialogError('');
    setAccountantId(data.accountants.length === 1 ? data.accountants[0].userId : '');
    setSignature(null);
    setPicked(row);
  };
  // as the head it goes on to Account's check; only the last approval signs and chooses the payer
  const isLast = Boolean(picked) && picked.status === 'reviewed';
  const approve = async () => {
    setBusy(true);
    setDialogError('');
    try {
      await actOnPaymentRequest({
        id: picked.id,
        note: '',
        ...(isLast ? {
          action: 'approve', accountantId, signature: signature.image, signatureName: signature.name
        } : { action: 'head_approve' })
      }, csrfToken);
      window.dispatchEvent(new Event(PAYMENT_REQUEST_CHANGED_EVENT));
      notify({ success: true, message: `อนุมัติ ${picked.requestNo} แล้ว` });
      if (!isMountedRef.current) return;
      setPicked(null);
      load();
    } catch (err) {
      if (isMountedRef.current) setDialogError(paymentRequestErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description="ใบเบิกเงินจากทุกแผนกที่คุณดูแล ทั้งที่รออนุมัติและที่คุณอนุมัติแล้ว ถ้าต้องการส่งกลับให้แก้ไข กดดูรายละเอียด"
        />
        {profileReady && (!allowed || (data && !data.approves)) && (
          <Box mt={2}><Alert severity="warning">เมนูนี้สำหรับ General Manager ที่อนุมัติใบเบิกเงิน</Alert></Box>
        )}
        {error && (
          <Box mt={2}>
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}>
              {error}
            </Alert>
          </Box>
        )}
        {allowed && !data && !error && <Box py={6} textAlign="center"><CircularProgress /></Box>}
        {data && data.approves && (
          <Card className={classes.card}>
            <Tabs
              className={classes.tabs}
              value={tab.id}
              onChange={(event, value) => setTabId(value)}
              indicatorColor="primary"
              textColor="primary"
              aria-label="กลุ่มใบเบิก"
            >
              {TABS.map(({ id, label, match }) => (
                <Tab key={id} value={id} label={`${label} (${data.rows.filter(match).length})`} />
              ))}
            </Tabs>
            {rows.length === 0 && (
              <Typography className={classes.empty} color="textSecondary">{tab.empty}</Typography>
            )}
            {rows.map((row) => (
              <div className={classes.row} key={row.id}>
                <div className={classes.text}>
                  <Typography variant="body2" component="div">
                    <strong className={classes.number}>{row.requestNo}</strong>
                    <Label color={STATUSES[row.status].color}>{STATUSES[row.status].label}</Label>
                  </Typography>
                  <Typography variant="h5" component="h2">{row.title}</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {`${row.department} · ${row.ownerName} · ${EXPENSE_TYPES[row.expenseType] || '-'}`}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">{`ต้องทำจ่าย ${dateText(row.dueDate)}`}</Typography>
                </div>
                <Typography className={classes.amount} color="textPrimary">{`${money(row.total)} บาท`}</Typography>
                <div className={classes.buttons}>
                  <Button
                    variant="outlined"
                    color="primary"
                    component={RouterLink}
                    to={{ pathname: `${LIST_PATH}/${row.id}`, state: { from: APPROVAL_PATH } }}
                  >
                    ดูรายละเอียด
                  </Button>
                  {tab.id === 'waiting' && (
                    <Button variant="contained" color="primary" disabled={!csrfToken} onClick={() => pick(row)}>อนุมัติ</Button>
                  )}
                </div>
              </div>
            ))}
          </Card>
        )}
      </Container>
      {picked && (
        <Dialog open onClose={busy ? undefined : () => setPicked(null)} maxWidth="sm" fullWidth aria-labelledby="payment-approval-title">
          <DialogTitle id="payment-approval-title">{`อนุมัติ ${picked.requestNo}`}</DialogTitle>
          <DialogContent>
            <Typography>{picked.title}</Typography>
            <Typography gutterBottom>
              {`${picked.ownerName} (${picked.department}) จำนวน `}
              <strong>{`${money(picked.total)} บาท`}</strong>
            </Typography>
            {isLast && (
              <TextField
                select
                fullWidth
                required
                variant="outlined"
                size="small"
                margin="dense"
                id="payment-approval-accountant"
                label="ผู้เตรียมจ่าย"
                helperText={data.accountants.length ? '' : 'ยังไม่มีใครมีสิทธิ์ผู้เตรียมจ่าย ให้สิทธิ์ที่เมนูจัดการสิทธิ์พนักงาน'}
                value={accountantId}
                onChange={(event) => setAccountantId(event.target.value)}
              >
                {data.accountants.map(({ userId, name, position }) => (
                  <MenuItem key={userId} value={userId}>{position ? `${name} (${position})` : name}</MenuItem>
                ))}
              </TextField>
            )}
            {isLast && (
              <Box mt={2}>
                <RequestSignature
                  value={signature}
                  label={`ลายเซ็น${SIGNERS.approver}`}
                  ownerName={user.fullname}
                  stacked
                  disabled={busy}
                  onChange={setSignature}
                />
              </Box>
            )}
            {dialogError && <Box mt={2}><Alert severity="error">{dialogError}</Alert></Box>}
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setPicked(null)}>ยกเลิก</Button>
            <Button color="primary" variant="contained" disabled={busy || (isLast && !(accountantId && signature))} onClick={approve}>ยืนยันอนุมัติ</Button>
          </DialogActions>
        </Dialog>
      )}
    </Page>
  );
}

PaymentApprovalView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default PaymentApprovalView;
