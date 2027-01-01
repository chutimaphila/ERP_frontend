import React, {
  useCallback, useEffect, useRef, useState
} from 'react';
import {
  Link as RouterLink, useHistory, useLocation, useParams
} from 'react-router-dom';
import {
  Box, Button, Card, CircularProgress, Container, Grid, LinearProgress, Tab, Tabs,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import ArrowBackOutlinedIcon from '@material-ui/icons/ArrowBackOutlined';
import Label from 'src/components/Label';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import { departmentModuleItems } from 'src/config/navigation/departmentModules';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  actOnPaymentRequest, getPaymentRequest, listAccountants, listPaymentRequests,
  paymentRequestErrorMessage, savePaymentRequest, uploadPaymentRequestFile
} from 'src/services/paymentRequestService';
import { canUsePaymentRequests } from 'src/utils/permissions';
import ActionPanel from './ActionPanel';
import AttachmentsPanel from './AttachmentsPanel';
import RequestForm from './RequestForm';
import RequestHistory from './RequestHistory';
import { PAYMENT_REQUEST_CHANGED_EVENT } from './PaymentRequestBadge';
import StatusSteps, { RETURNS } from './StatusSteps';
import {
  ACTIONS, LIST_PATH, SIGNED_AS, SIGNERS, STATUSES, bodyOf, formOf, formatProblem,
  missingPart, money, netOf, paidAmountOf, totalOf, whtRateOf
} from './paymentRequestUtils';

const MODULE = departmentModuleItems.find(({ id }) => id === 'payment-request');

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  card: { marginTop: theme.spacing(2) },
  // from lg up the actions stay in view beside a long request
  sticky: { [theme.breakpoints.up('lg')]: { position: 'sticky', top: theme.spacing(2) } },
  tabs: { borderBottom: '1px solid #D9E4EB' },
  total: {
    textAlign: 'right',
    '& strong': { fontSize: 22, whiteSpace: 'nowrap' },
    [theme.breakpoints.down('xs')]: {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between'
    }
  }
}));

const NEW_REQUEST = {
  id: null,
  requestNo: '',
  status: 'draft',
  files: [],
  log: [],
  can: { edit: true, submit: true }
};

const NO_WHT = { other: false, text: '0' };

let lastPendingKey = 0;

/**
 * One request: the five steps, form, attachments, actions and history;
 * ":requestId" is "new" until saved.
 */
function PaymentRequestDetailView() {
  const classes = useStyles();
  const history = useHistory();
  const { requestId } = useParams();
  const { state: cameWith } = useLocation();
  const backPath = (cameWith && cameWith.from) || LIST_PATH;
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const allowed = profileReady && canUsePaymentRequests(user);

  const [request, setRequest] = useState(null);
  const [form, setForm] = useState(null);
  const [pending, setPending] = useState([]); // picked, not uploaded yet
  const [removedIds, setRemovedIds] = useState([]); // removed here, sent with the next save
  const [tab, setTab] = useState('form');
  const [note, setNote] = useState('');
  const [accountants, setAccountants] = useState([]);
  const [accountantId, setAccountantId] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [wht, setWht] = useState(NO_WHT);
  const [pvNo, setPvNo] = useState('');
  const [signature, setSignature] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const savedBody = useRef('');

  const show = useCallback((next) => {
    const nextForm = formOf(next);
    savedBody.current = JSON.stringify(bodyOf(nextForm));
    setRequest(next);
    setForm(nextForm);
    setRemovedIds([]);
    setSignature(null);
    setWht(NO_WHT);
    setPaidAmount(next.can.complete ? money(totalOf(nextForm.items)) : '');
  }, []);

  const load = useCallback(async () => {
    if (!allowed) return;
    try {
      let next;
      if (requestId === 'new') {
        const { viewer } = await listPaymentRequests();
        next = {
          ...NEW_REQUEST,
          ownerName: viewer.name,
          ownerPosition: viewer.position,
          department: viewer.department
        };
      } else {
        next = await getPaymentRequest(requestId);
      }
      const people = next.can.approve || next.can.assign ? await listAccountants() : [];
      if (!isMountedRef.current) return;
      setAccountants(people);
      show(next);
    } catch (err) {
      if (isMountedRef.current) setError(paymentRequestErrorMessage(err));
    }
  }, [allowed, isMountedRef, requestId, show]);

  useEffect(() => {
    load();
  }, [load]);

  const editable = Boolean(request && request.can.edit);
  const savedFiles = request ? request.files.filter(({ id }) => !removedIds.includes(id)) : [];
  const entries = savedFiles.map((file) => ({ ...file, key: `saved-${file.id}` })).concat(pending);
  const isDirty = () => pending.length > 0 || removedIds.length > 0 || request.id === null
    || JSON.stringify(bodyOf(form)) !== savedBody.current;

  /** Saves the form, uploads the picked files, then drops the removed ones. -> the request ID */
  const persist = async () => {
    let { id } = request;
    const body = bodyOf(form);
    if (id === null) {
      id = (await savePaymentRequest(body, csrfToken)).id;
      setRequest((current) => ({ ...current, id })); // a retry must not create a second request
    }
    for (let index = 0; index < pending.length; index += 1) {
      const entry = pending[index];
      // one at a time: each must be off the list before the next can fail
      // eslint-disable-next-line no-await-in-loop
      const file = await uploadPaymentRequestFile(id, entry.file, csrfToken);
      setPending((current) => current.filter(({ key }) => key !== entry.key));
      setRequest((current) => ({ ...current, files: current.files.concat(file) }));
    }
    if (request.id !== null) {
      await savePaymentRequest({ ...body, id, removeFileIds: removedIds }, csrfToken);
    }
    return id;
  };

  const run = async (work, message) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const id = await work();
      const next = await getPaymentRequest(id);
      if (!isMountedRef.current) return;
      window.dispatchEvent(new Event(PAYMENT_REQUEST_CHANGED_EVENT));
      show(next);
      setNote('');
      setAccountantId('');
      setNotice(message);
      if (requestId === 'new') history.replace(`${LIST_PATH}/${id}`);
    } catch (err) {
      if (isMountedRef.current) setError(paymentRequestErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };

  /** Stops with a message when the form cannot be saved (or, if complete is needed, sent). */
  const isBlocked = (mustBeComplete) => {
    const problem = formatProblem(form);
    const missing = problem
      ? { tab: 'form', message: problem }
      : mustBeComplete && missingPart(form, entries.length);
    if (!missing) return false;
    setTab(missing.tab);
    setNotice('');
    setError(missing.message);
    return true;
  };

  const handleSave = () => {
    // a draft may be left half done
    if (isBlocked(false)) return;
    run(persist, 'บันทึกแล้ว');
  };

  const handleAction = (action) => {
    const chooses = ['approve', 'assign'].includes(action);
    if (chooses && !accountantId) {
      setNotice('');
      setError(action === 'approve' ? 'เลือกผู้รับผิดชอบแผนกบัญชีก่อนอนุมัติ' : 'เลือกผู้รับผิดชอบคนใหม่ก่อน');
      return;
    }
    if (action === 'return' && !note.trim()) {
      setNotice('');
      setError('ใส่เหตุผลในช่องหมายเหตุก่อนส่งกลับ');
      return;
    }
    if (editable && isBlocked(true)) return; // only the owner edits
    const signs = SIGNED_AS[action];
    if (signs && !signature) {
      setNotice('');
      setError(`ใส่ลายเซ็น${SIGNERS[signs]}ก่อนส่ง`);
      return;
    }
    run(async () => {
      const id = editable && isDirty() ? await persist() : request.id;
      await actOnPaymentRequest({
        id,
        action,
        note,
        ...(chooses ? { accountantId } : {}),
        ...(action === 'complete' ? { paidAmount: paidAmountOf(paidAmount), whtRate: String(whtRateOf(wht)), pvNo } : {}),
        ...(signs ? { signature: signature.image, signatureName: signature.name } : {})
      }, csrfToken);
      return id;
    }, `${ACTIONS[action]}: บันทึกสถานะแล้ว`);
  };

  const addFiles = (files) => setPending((current) => current.concat(files.map((file) => {
    lastPendingKey += 1;
    return {
      key: `pending-${lastPendingKey}`, file, name: file.name, mimeType: file.type, size: file.size
    };
  })));
  const removeFile = (entry) => {
    if (entry.file) setPending((current) => current.filter(({ key }) => key !== entry.key));
    else setRemovedIds((current) => current.concat(entry.id));
  };

  const title = request && request.requestNo ? `ใบเบิกเงิน ${request.requestNo}` : 'สร้างใบเบิกเงิน';
  const lastReturn = request && request.status === 'returned'
    ? request.log.filter(({ action }) => RETURNS.includes(action)).pop() : null;

  // under the buttons, where the user is looking after pressing one
  const feedback = (
    <Box mt={2} role="status">
      {busy && <LinearProgress />}
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    </Box>
  );
  const body = form && (
    <Card className={classes.card}>
      <Tabs
        className={classes.tabs}
        value={tab}
        onChange={(event, value) => setTab(value)}
        indicatorColor="primary"
        textColor="primary"
      >
        <Tab value="form" label="ใบเบิก" />
        <Tab value="files" label={`ไฟล์แนบ (${entries.length})`} />
      </Tabs>
      {tab === 'form' ? (
        <RequestForm
          form={form}
          person={{
            name: request.ownerName,
            position: request.ownerPosition,
            department: request.department
          }}
          signatures={editable ? null : request.signatures}
          editable={editable && !busy}
          compact={!editable}
          onChange={setForm}
        />
      ) : (
        <AttachmentsPanel
          entries={entries}
          editable={editable && !busy}
          onAdd={addFiles}
          onRemove={removeFile}
        />
      )}
    </Card>
  );
  const actions = form && (
    <ActionPanel
      request={request}
      note={note}
      onNote={setNote}
      accountants={accountants}
      accountantId={accountantId}
      onAccountant={setAccountantId}
      payMethod={form.payMethod}
      total={totalOf(form.items)}
      paidAmount={paidAmount}
      onPaidAmount={setPaidAmount}
      wht={wht}
      onWht={(next) => {
        setWht(next);
        setPaidAmount(money(netOf(totalOf(form.items), whtRateOf(next) || 0)));
      }}
      pvNo={pvNo}
      onPvNo={setPvNo}
      signature={signature}
      onSignature={setSignature}
      signerName={request.can.submit ? request.ownerName : (user && user.fullname) || ''}
      busy={busy}
      onSave={handleSave}
      onAction={handleAction}
    >
      {feedback}
    </ActionPanel>
  );

  return (
    <Page className={classes.root} title={title}>
      <Container maxWidth="xl" disableGutters>
        <Box mb={1}>
          <Button color="primary" startIcon={<ArrowBackOutlinedIcon />} component={RouterLink} to={backPath}>
            กลับไปรายการ
          </Button>
        </Box>
        <ModulePageHeader
          icon={MODULE.icon}
          sectionTitle={MODULE.sectionTitle}
          title={title}
          description="รายละเอียดการเบิก เอกสารแนบ และขั้นตอนอนุมัติ"
          action={form ? (
            <div className={classes.total}>
              <Label color={STATUSES[request.status].color}>{STATUSES[request.status].label}</Label>
              <Typography color="textPrimary">
                <strong>{money(totalOf(form.items))}</strong>
                {' บาท'}
              </Typography>
            </div>
          ) : null}
        />
        {profileReady && !allowed && (
          <Box mt={2}><Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ใช้งานใบเบิกเงิน</Alert></Box>
        )}
        {allowed && !form && !error && <Box py={6} textAlign="center"><CircularProgress /></Box>}
        {lastReturn && (
          <Box mt={2}>
            <Alert severity="warning">
              {`${lastReturn.actorName} ส่งกลับให้แก้ไข${lastReturn.note ? `: ${lastReturn.note}` : ''}`}
            </Alert>
          </Box>
        )}
        {form && (
          <>
            <StatusSteps request={request} />
            {editable ? (
              <>
                {body}
                {actions}
                <RequestHistory log={request.log} />
              </>
            ) : (
              <Grid container spacing={2}>
                <Grid item xs={12} lg={8}>
                  {body}
                  <RequestHistory log={request.log} />
                </Grid>
                <Grid item xs={12} lg={4}>
                  <div className={classes.sticky}>{actions}</div>
                </Grid>
              </Grid>
            )}
          </>
        )}
        {!form && feedback}
      </Container>
    </Page>
  );
}

export default PaymentRequestDetailView;
