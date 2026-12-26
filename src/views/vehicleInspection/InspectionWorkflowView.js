import React, {
  useCallback, useEffect, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent,
  DialogTitle, Typography, makeStyles
} from '@material-ui/core';
import Alert from '@material-ui/lab/Alert';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import VerifiedUserOutlinedIcon from '@material-ui/icons/VerifiedUserOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { getVehicleByPlate } from 'src/services/vehicleInspectionService';
import { createInspection, toInspectionBody, updateInspection } from 'src/services/vehicleInspectionRecordService';
import VehicleInformationStep, { mapVehicleTypeToFormType } from './VehicleInformationStep';
import VehicleSearchStep from './VehicleSearchStep';
import InspectionTimeline from './InspectionTimeline';
import PlanDayPanel from './PlanDayPanel';
import InspectionChecklistStep from './InspectionChecklistStep';
import InspectionSummaryStep from './InspectionSummaryStep';
import { createEmptyChecklistResults } from './inspectionChecklist';
import { compressInspectionImage, getImageErrorMessage } from './imageCompression';
import syncInspectionImages from './inspectionImageSync';
import {
  calculateInspectionStatus, requiresReinspection, validateFinalSubmission
} from './inspectionValidation';
import {
  listMockInspectionDrafts, removeMockInspectionDraft, saveMockInspectionDraft
} from './mockInspectionService';
import { ownsAddition, toWorkflowDraft } from './inspectionHistoryService';
import useInspectionSession from './useInspectionSession';
import { formatThaiInspectionDateTime, getBangkokDateString } from './vehicleInspectionDateUtils';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    boxSizing: 'border-box',
    minHeight: '100%',
    minWidth: 0,
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  workflowHeader: { marginBottom: theme.spacing(2) },
  contextAction: { minHeight: 40, flexShrink: 0 },
  draft: { marginTop: theme.spacing(1.5), marginBottom: theme.spacing(3), minWidth: 0 },
  draftRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    flexWrap: 'wrap',
    padding: theme.spacing(1, 0),
    borderBottom: `1px solid ${theme.palette.divider}`
  },
  draftText: { minWidth: 0, overflowWrap: 'anywhere', flex: '1 1 200px' },
  notice: { marginTop: theme.spacing(1.5) }
}));

export function isValidMileage(value) {
  return typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value));
}

function getVehicleDetailErrorMessage(error) {
  if (error && error.code === 'AUTHENTICATION_REQUIRED') return 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';
  if (error && error.code === 'ACCESS_FORBIDDEN') return 'บัญชีนี้ไม่มีสิทธิ์ vehicle.read';
  if (error && error.code === 'INVALID_RESPONSE') return 'ระบบส่งข้อมูลยานพาหนะในรูปแบบที่ไม่ถูกต้อง';
  return 'ไม่สามารถโหลดข้อมูลยานพาหนะได้ กรุณาลองเลือกรายการอีกครั้ง';
}

function createEmptyAddition() {
  return {
    id: `addition-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name: '',
    description: '',
    attachments: []
  };
}

function createAttachmentId() {
  return `attachment-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function InspectionWorkflowView({
  initialRound, onBackToRounds, parentInspectionId, editInspection, initialVehicle, planId
}) {
  const classes = useStyles();
  const { csrfToken } = useInspectionSession();
  const selectionSequence = useRef(0);
  const mounted = useRef(true);
  const attachmentGeneration = useRef(0);
  const attachmentQueue = useRef(Promise.resolve());
  const submitLock = useRef(false);
  const [round] = useState(initialRound);
  const [activeStep, setActiveStep] = useState(0);
  const [vehicle, setVehicle] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [mileage, setMileage] = useState('');
  const [inspectionFormType, setInspectionFormType] = useState('');
  const [formTypeTouched, setFormTypeTouched] = useState(false);
  const [mileageError, setMileageError] = useState('');
  const [selectionLoadingId, setSelectionLoadingId] = useState('');
  const [selectionError, setSelectionError] = useState('');
  const [discardAction, setDiscardAction] = useState(null);
  const [results, setResults] = useState(createEmptyChecklistResults);
  const [additions, setAdditions] = useState([]);
  const [reinspectionDate, setReinspectionDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [processingKeys, setProcessingKeys] = useState(() => new Set());
  const [processingCount, setProcessingCount] = useState(0);
  const [attachmentErrors, setAttachmentErrors] = useState({});
  const [draftId, setDraftId] = useState('');
  const [drafts, setDrafts] = useState(() => listMockInspectionDrafts(initialRound.id));
  const [draftMessage, setDraftMessage] = useState('');
  const [submission, setSubmission] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const currentState = useRef(null);

  const startDate = startTime ? getBangkokDateString(startTime) : '';
  currentState.current = {
    round,
    vehicle,
    startDate,
    mileage,
    inspectionFormType,
    results,
    additions,
    reinspectionDate,
    remarks,
    draftId,
    processingCount
  };

  useEffect(() => () => {
    mounted.current = false;
    selectionSequence.current += 1;
    attachmentGeneration.current += 1;
  }, []);

  const refreshDrafts = useCallback(() => {
    setDrafts(listMockInspectionDrafts(round.id));
  }, [round.id]);

  const resetVehicleWorkflow = useCallback(() => {
    attachmentGeneration.current += 1;
    setVehicle(null);
    setStartTime(null);
    setMileage('');
    setMileageError('');
    setInspectionFormType('');
    setFormTypeTouched(false);
    setResults(createEmptyChecklistResults());
    setAdditions([]);
    setReinspectionDate('');
    setRemarks('');
    setShowValidationErrors(false);
    setProcessingKeys(new Set());
    setProcessingCount(0);
    setAttachmentErrors({});
    setDraftId('');
    setDraftMessage('');
    setSubmission(null);
    setSubmitting(false);
    submitLock.current = false;
  }, []);

  const loadVehicle = async (result) => {
    selectionSequence.current += 1;
    const requestId = selectionSequence.current;
    resetVehicleWorkflow();
    setSelectionError('');
    setSelectionLoadingId(result.vehicleId);
    try {
      const detail = await getVehicleByPlate(result.registrationPlate);
      if (!mounted.current || selectionSequence.current !== requestId) return;
      if (!detail) {
        setSelectionError('ไม่พบข้อมูลทะเบียนรถนี้แล้ว กรุณาค้นหาใหม่');
        return;
      }
      setVehicle(detail);
      setInspectionFormType(mapVehicleTypeToFormType(detail.vehicleType));
      setStartTime(new Date());
      setActiveStep(1);
    } catch (error) {
      if (!mounted.current || selectionSequence.current !== requestId) return;
      setSelectionError(getVehicleDetailErrorMessage(error));
    } finally {
      if (mounted.current && selectionSequence.current === requestId) setSelectionLoadingId('');
    }
  };

  const hasInspectionInput = () => {
    const hasAnswers = Object.values(results).some((answer) => answer.result);
    const hasAdditionInput = additions.length > 0;
    return Boolean(mileage || formTypeTouched || hasAnswers || hasAdditionInput || draftId);
  };

  const handleSelectVehicle = (result) => {
    if (vehicle && vehicle.vehicleId === result.vehicleId) {
      setActiveStep(1);
      return;
    }
    if (vehicle && hasInspectionInput()) {
      setDiscardAction({ type: 'select', result });
      return;
    }
    loadVehicle(result);
  };

  const handleMileageChange = (value) => {
    setMileage(value);
    if (value !== '' && !isValidMileage(value)) {
      setMileageError('เลขไมล์ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
    } else {
      setMileageError('');
    }
  };

  const handleStartInspection = () => {
    if (!vehicle) return;
    if (!isValidMileage(mileage)) {
      setMileageError(mileage === ''
        ? 'กรุณาระบุเลขไมล์'
        : 'เลขไมล์ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
      return;
    }
    if (!inspectionFormType) return;
    setActiveStep(2);
  };

  const handleExit = () => {
    if (vehicle && hasInspectionInput()) {
      setDiscardAction({ type: 'leave' });
      return;
    }
    selectionSequence.current += 1;
    onBackToRounds();
  };

  const handleConfirmDiscard = () => {
    const action = discardAction;
    setDiscardAction(null);
    if (!action) return;
    if (action.type === 'leave') {
      selectionSequence.current += 1;
      onBackToRounds();
      return;
    }
    loadVehicle(action.result);
  };

  const handleSetResult = (itemId, result, clearDefect) => {
    setResults((current) => ({
      ...current,
      [itemId]: result === 'PASS' && clearDefect
        ? {
          result, problemType: '', description: '', attachments: []
        }
        : { ...current[itemId], result }
    }));
    setShowValidationErrors(false);
  };

  const handleUpdateFailure = (itemId, changes) => {
    setResults((current) => ({
      ...current,
      [itemId]: { ...current[itemId], ...changes }
    }));
  };

  const updateAttachmentList = (bucket, ownerId, update) => {
    if (bucket === 'checklist') {
      setResults((current) => ({
        ...current,
        [ownerId]: { ...current[ownerId], attachments: update(current[ownerId].attachments) }
      }));
    } else {
      setAdditions((current) => current.map((addition) => (addition.id === ownerId
        ? { ...addition, attachments: update(addition.attachments) } : addition)));
    }
  };

  const handleAddAttachments = (bucket, ownerId, files) => {
    const key = bucket === 'checklist' ? `checklist-${ownerId}` : `addition-${ownerId}`;
    const generation = attachmentGeneration.current;
    setAttachmentErrors((current) => ({ ...current, [key]: '' }));
    setProcessingCount((count) => count + files.length);
    setProcessingKeys((current) => new Set(current).add(key));
    const processFiles = async () => {
      const processFile = async (file) => {
        try {
          const compressed = await compressInspectionImage(file);
          const isCurrentFailure = bucket !== 'checklist'
            || (currentState.current.results[ownerId]
              && currentState.current.results[ownerId].result === 'FAIL');
          if (mounted.current && generation === attachmentGeneration.current && isCurrentFailure) {
            const attachment = { id: createAttachmentId(), ...compressed };
            updateAttachmentList(bucket, ownerId, (current) => [...current, attachment]);
          }
        } catch (error) {
          if (mounted.current && generation === attachmentGeneration.current) {
            setAttachmentErrors((current) => ({ ...current, [key]: getImageErrorMessage(error) }));
          }
        } finally {
          if (mounted.current && generation === attachmentGeneration.current) {
            setProcessingCount((count) => Math.max(0, count - 1));
          }
        }
      };
      await files.reduce((queue, file) => queue.then(() => processFile(file)), Promise.resolve());
      if (mounted.current && generation === attachmentGeneration.current) {
        setProcessingKeys((current) => {
          const next = new Set(current);
          next.delete(key);
          return next;
        });
      }
    };
    attachmentQueue.current = attachmentQueue.current.then(processFiles);
  };

  const handleRemoveAttachment = (bucket, ownerId, attachmentId) => {
    updateAttachmentList(bucket, ownerId, (current) => (
      current.filter((item) => item.id !== attachmentId)
    ));
  };

  const handleAddAddition = () => setAdditions((current) => (
    [...current, createEmptyAddition()]
  ));
  const handleUpdateAddition = (additionId, changes) => setAdditions((current) => (
    current.map((addition) => (addition.id === additionId ? { ...addition, ...changes } : addition))
  ));
  const handleRemoveAddition = (additionId) => setAdditions((current) => (
    current.filter((item) => item.id !== additionId)
  ));

  const createWorkflowSnapshot = (step, state = currentState.current) => ({
    round: state.round,
    vehicle: state.vehicle,
    mileage: state.mileage,
    vehicleType: state.vehicle.vehicleType,
    inspectionFormType: state.inspectionFormType,
    startDate: state.startDate,
    currentStep: step,
    results: state.results,
    additions: state.additions,
    reinspectionDate: requiresReinspection(state.results, state.additions)
      ? state.reinspectionDate : '',
    remarks: state.remarks
  });

  // Autosave the in-memory draft on every change in the checklist and summary steps.
  // Editing a saved entry is not drafted: cancelling it just drops the changes.
  useEffect(() => {
    if (!vehicle || activeStep < 2 || submission || editInspection) return;
    try {
      const state = currentState.current;
      const snapshot = createWorkflowSnapshot(activeStep, state);
      const saved = saveMockInspectionDraft(snapshot, state.draftId);
      if (saved.id !== state.draftId) setDraftId(saved.id);
      refreshDrafts();
      setDraftMessage('');
    } catch (error) {
      setDraftMessage('บันทึกแบบร่างอัตโนมัติไม่สำเร็จ ข้อมูลยังอยู่ในหน้านี้');
    }
    // createWorkflowSnapshot reads currentState; the listed values are what the user changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle, activeStep, submission, mileage, inspectionFormType, results, additions,
    reinspectionDate, remarks]);

  const [confirmCancel, setConfirmCancel] = useState(false);
  const handleCancelInspection = () => {
    setConfirmCancel(false);
    if (editInspection) {
      selectionSequence.current += 1;
      onBackToRounds();
      return;
    }
    const { draftId: currentDraftId } = currentState.current;
    if (currentDraftId) removeMockInspectionDraft(currentDraftId);
    resetVehicleWorkflow();
    refreshDrafts();
    setActiveStep(0);
  };

  const handleResumeDraft = (draft) => {
    attachmentGeneration.current += 1;
    setSelectionError('');
    setSelectionLoadingId('');
    setProcessingKeys(new Set());
    setProcessingCount(0);
    setAttachmentErrors({});
    setVehicle(draft.vehicle);
    setMileage(draft.mileage);
    setMileageError('');
    setInspectionFormType(draft.inspectionFormType);
    setFormTypeTouched(true);
    setStartTime(new Date(`${draft.startDate}T12:00:00+07:00`));
    setResults(draft.results);
    setAdditions(draft.additions || []);
    setReinspectionDate(draft.reinspectionDate || '');
    setRemarks(draft.remarks || '');
    setDraftId(draft.id);
    setDraftMessage('');
    setShowValidationErrors(false);
    setSubmission(null);
    setActiveStep(draft.currentStep === 3 ? 3 : 2);
  };

  // Edit a saved entry, or start a correction entry on the vehicle of the first inspection.
  useEffect(() => {
    if (editInspection) {
      handleResumeDraft(toWorkflowDraft(editInspection));
    } else if (initialVehicle) {
      setVehicle(initialVehicle);
      setInspectionFormType(mapVehicleTypeToFormType(initialVehicle.vehicleType));
      setStartTime(new Date());
      setActiveStep(1);
    }
    // run once on mount: later prop changes must not wipe what the user typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDeleteDraft = (draft) => {
    removeMockInspectionDraft(draft.id);
    refreshDrafts();
  };

  const handleContinueToSummary = () => {
    setShowValidationErrors(false);
    setActiveStep(3);
  };

  const handleSubmit = async () => {
    if (submitLock.current || submitting) return;
    submitLock.current = true;
    setShowValidationErrors(true);
    await attachmentQueue.current;
    if (!mounted.current) {
      submitLock.current = false;
      return;
    }
    const state = currentState.current;
    const submissionData = {
      ...createWorkflowSnapshot(3, state),
      processingCount: state.processingCount,
      reinspectionDate: requiresReinspection(state.results, state.additions)
        ? state.reinspectionDate : ''
    };
    const validation = validateFinalSubmission(submissionData);
    if (!validation.valid) {
      submitLock.current = false;
      return;
    }
    setSubmitting(true);
    try {
      // The server derives the stored status; this one only feeds the summary before saving.
      calculateInspectionStatus(submissionData);
      const body = toInspectionBody(submissionData);
      const saved = editInspection
        ? await updateInspection({ ...body, id: editInspection.id }, csrfToken)
        : await createInspection({
          ...body,
          roundId: state.round.id,
          vehicleId: state.vehicle.vehicleId,
          parentId: parentInspectionId
        }, csrfToken);
      const { failed } = await syncInspectionImages({
        inspectionId: saved.id,
        results: state.results,
        additions: state.additions,
        additionIds: saved.additionIds || [],
        // photos of an earlier entry's Addition are not in this form, so it must not delete them
        originalImageIds: ((editInspection && editInspection.images) || [])
          .filter((image) => image.additionId === null
            || ownsAddition(editInspection, image.additionId))
          .map((image) => image.id)
      }, csrfToken);
      if (!mounted.current) return;
      setSubmission({ id: saved.id, status: saved.status });
      if (failed > 0) {
        setDraftMessage(`บันทึกผลตรวจแล้ว แต่รูป ${failed} รูปบันทึกไม่สำเร็จ เพิ่มรูปได้จากหน้าแก้ไขผลตรวจ`);
      }
      if (state.draftId) removeMockInspectionDraft(state.draftId);
      setDraftId('');
      refreshDrafts();
    } catch (error) {
      let message = 'บันทึกผลตรวจไม่สำเร็จ กรุณาลองใหม่';
      if (error.code === 'CONFLICT') message = 'บันทึกไม่ได้: รถคันนี้ถูกตรวจในรอบนี้แล้ว หรือรอบการตรวจปิดแล้ว';
      if (error.code === 'SESSION_REQUIRED' || error.status === 401) message = 'กรุณาเข้าสู่ระบบใหม่ก่อนบันทึกผลตรวจ';
      if (error.status === 403) message = 'บัญชีนี้ไม่มีสิทธิ์บันทึกผลตรวจ';
      setDraftMessage(message);
      submitLock.current = false;
    } finally {
      if (mounted.current) setSubmitting(false);
    }
  };

  const handleInspectNext = () => {
    resetVehicleWorkflow();
    setSelectionError('');
    setSelectionLoadingId('');
    setActiveStep(0);
  };

  const goBack = () => {
    if (activeStep > 0) setActiveStep((step) => step - 1);
  };

  return (
    <Page className={classes.root} title={round.title}>
      <Box px={{ xs: 1.5, sm: 3 }}>
        {activeStep === 0 && (
          <SectionHeader
            className={classes.workflowHeader}
            eyebrow="VEHICLE INSPECTION / WORKFLOW"
            title={round.title}
            description={(
              <>
                {parentInspectionId ? 'บันทึกรายการแก้ไข · ' : ''}
                {editInspection ? 'แก้ไขผลตรวจที่บันทึกแล้ว · ' : ''}
                ระบบบันทึกแบบร่างอัตโนมัติ โดยจะหายไปเมื่อรีเฟรชหน้าจอ
              </>
            )}
            icon={<VerifiedUserOutlinedIcon />}
            actions={(
              <Box display="flex" justifyContent="flex-end" width="100%">
                <Button
                  className={classes.contextAction}
                  color="default"
                  variant="outlined"
                  onClick={handleExit}
                  startIcon={<ArrowBackIcon />}
                >
                  กลับไปรอบตรวจ
                </Button>
              </Box>
            )}
          />
        )}

        <InspectionTimeline activeStep={activeStep} />

        {activeStep === 0 && drafts.length > 0 && (
          <Card className={classes.draft}>
            <CardContent>
              <Typography variant="subtitle1">แบบร่างในรอบนี้</Typography>
              {drafts.map((draft) => (
                <Box className={classes.draftRow} key={draft.id}>
                  <Box className={classes.draftText}>
                    <Typography variant="body2">
                      {draft.vehicle.registrationPlate}
                      {' · '}
                      {draft.vehicle.driverName || 'ไม่ระบุพนักงานขับรถ'}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      บันทึกล่าสุด
                      {formatThaiInspectionDateTime(draft.lastSavedAt)}
                      {' · ตรวจแล้ว '}
                      {Object.values(draft.results).filter((answer) => answer.result).length}
                      /32
                    </Typography>
                  </Box>
                  {/* both buttons stay on one line, pushed right */}
                  <Box display="flex" alignItems="center" flexShrink={0} ml="auto">
                    <Button color="secondary" onClick={() => handleDeleteDraft(draft)}>
                      ลบแบบร่าง
                    </Button>
                    <Box ml={1}>
                      <Button
                        color="primary"
                        variant="outlined"
                        onClick={() => handleResumeDraft(draft)}
                      >
                        ทำต่อ
                      </Button>
                    </Box>
                  </Box>
                </Box>
              ))}
            </CardContent>
          </Card>
        )}

        <Box display={activeStep === 0 ? 'block' : 'none'}>
          <VehicleSearchStep
            onSelectVehicle={handleSelectVehicle}
            selectionLoadingId={selectionLoadingId}
            selectionError={selectionError}
          />
        </Box>

        {/* remounts on returning to step 0, so counts reload after a save */}
        {activeStep === 0 && planId && <Box mt={3}><PlanDayPanel planId={planId} /></Box>}

        {activeStep === 1 && vehicle && (
          <VehicleInformationStep
            vehicle={vehicle}
            startTime={startTime}
            mileage={mileage}
            inspectionFormType={inspectionFormType}
            onMileageChange={handleMileageChange}
            onFormTypeChange={(value) => {
              setInspectionFormType(value);
              setFormTypeTouched(true);
            }}
            onBack={goBack}
            onStart={handleStartInspection}
            mileageError={mileageError}
          />
        )}

        {activeStep === 2 && vehicle && (
          <InspectionChecklistStep
            round={round}
            vehicle={vehicle}
            inspectionFormType={inspectionFormType}
            mileage={mileage}
            startDate={startDate}
            results={results}
            additions={additions}
            processingCount={processingCount}
            processingKeys={processingKeys}
            attachmentErrors={attachmentErrors}
            showValidationErrors={showValidationErrors}
            onBack={goBack}
            onSetResult={handleSetResult}
            onUpdateFailure={handleUpdateFailure}
            onAddAttachments={handleAddAttachments}
            onRemoveAttachment={handleRemoveAttachment}
            onAddAddition={handleAddAddition}
            onUpdateAddition={handleUpdateAddition}
            onRemoveAddition={handleRemoveAddition}
            onCancel={() => setConfirmCancel(true)}
            onContinue={handleContinueToSummary}
          />
        )}

        {activeStep === 3 && vehicle && (
          <InspectionSummaryStep
            round={round}
            vehicle={vehicle}
            inspectionFormType={inspectionFormType}
            mileage={mileage}
            startDate={startDate}
            results={results}
            additions={additions}
            reinspectionDate={reinspectionDate}
            remarks={remarks}
            processingCount={processingCount}
            submission={submission}
            showValidationErrors={showValidationErrors}
            submitting={submitting}
            onBack={goBack}
            onReinspectionDateChange={setReinspectionDate}
            onRemarksChange={setRemarks}
            onCancel={() => setConfirmCancel(true)}
            onSubmit={handleSubmit}
            onInspectNext={handleInspectNext}
            onBackToRounds={onBackToRounds}
          />
        )}
        {draftMessage && (
          <Alert className={classes.notice} severity="info" role="status">
            {draftMessage}
          </Alert>
        )}
      </Box>
      <Dialog open={confirmCancel} onClose={() => setConfirmCancel(false)}>
        <DialogTitle>ยืนยันยกเลิกการตรวจ?</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">
            {editInspection
              ? 'การแก้ไขที่ยังไม่บันทึกจะหายไป ผลตรวจที่บันทึกไว้แล้วจะไม่ถูกลบ'
              : 'ถ้ายกเลิก ประวัติการตรวจรถคันนี้จะถูกลบออก'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmCancel(false)}>ยกเลิก</Button>
          <Button style={{ color: '#c62828' }} onClick={handleCancelInspection}>ยืนยัน</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(discardAction)} onClose={() => setDiscardAction(null)}>
        <DialogTitle>ยืนยันการละทิ้งข้อมูลตรวจ</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">
            ข้อมูลที่ยังไม่ได้บันทึกเป็นแบบร่างจะหายไป หากดำเนินการต่อ
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDiscardAction(null)}>กลับไปแก้ไขต่อ</Button>
          <Button color="secondary" onClick={handleConfirmDiscard}>ละทิ้งและดำเนินการต่อ</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

InspectionWorkflowView.propTypes = {
  initialRound: PropTypes.shape({
    id: PropTypes.number.isRequired,
    year: PropTypes.number.isRequired,
    roundNumber: PropTypes.number.isRequired,
    title: PropTypes.string.isRequired,
    remarks: PropTypes.string
  }).isRequired,
  onBackToRounds: PropTypes.func.isRequired,
  // set for a correction entry: the round's first inspection of the same vehicle
  parentInspectionId: PropTypes.number,
  // API entry (GET /api/vehicle-inspection/inspection) to edit in place
  editInspection: PropTypes.object,
  // vehicle to start a correction entry with, skipping the search step
  initialVehicle: PropTypes.object,
  // set when started from a plan: shows that plan's day (today, else yesterday) above the search
  planId: PropTypes.number
};

InspectionWorkflowView.defaultProps = {
  parentInspectionId: null, editInspection: null, initialVehicle: null, planId: null
};

export default InspectionWorkflowView;
