import React, { useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, LinearProgress, Typography, makeStyles
} from '@material-ui/core';
import Alert from '@material-ui/lab/Alert';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import { useSnackbar } from 'notistack';
import { AdditionSection, ChecklistGroup } from './ChecklistItem';
import { INSPECTION_CHECKLIST_GROUPS } from './inspectionChecklist';
import {
  describeChecklistGaps, getChecklistProgress, validateChecklistProgress
} from './inspectionValidation';

const useStyles = makeStyles((theme) => ({
  page: { minWidth: 0 },
  contextCard: { marginBottom: theme.spacing(2), minWidth: 0 },
  contextHeader: {
    display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: theme.spacing(1), flexWrap: 'wrap'
  },
  contextTitle: { fontWeight: theme.typography.fontWeightMedium, overflowWrap: 'anywhere' },
  contextDetails: {
    marginTop: theme.spacing(0.25),
    minWidth: 0,
    overflowWrap: 'anywhere'
  },
  backButton: { marginLeft: 'auto', minHeight: 44 },
  progressCard: { marginBottom: theme.spacing(2) },
  progressTrack: { marginTop: theme.spacing(1.5), height: 6, borderRadius: 4 },
  progressStats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: theme.spacing(1.5),
    marginTop: theme.spacing(2)
  },
  stat: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing(0.5),
    minHeight: 64,
    borderRadius: theme.spacing(1),
    padding: theme.spacing(1.5),
    textAlign: 'center'
  },
  statValue: { fontWeight: 700, lineHeight: 1.2 },
  passed: { color: theme.palette.success.dark, backgroundColor: 'rgba(76, 175, 80, 0.14)' },
  failed: { color: theme.palette.error.dark, backgroundColor: 'rgba(239, 68, 68, 0.12)' },
  unanswered: { color: theme.palette.text.secondary, backgroundColor: theme.palette.action.hover },
  actionBar: {
    position: 'sticky',
    bottom: 0,
    zIndex: theme.zIndex.appBar,
    margin: theme.spacing(3, -2, 0),
    padding: theme.spacing(1.5, 2),
    paddingBottom: `calc(${theme.spacing(1.5)}px + env(safe-area-inset-bottom, 0px))`,
    borderTop: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.paper,
    boxShadow: theme.shadows[4]
  },
  actionLayout: {
    display: 'flex', alignItems: 'center', gap: theme.spacing(1.5), flexWrap: 'wrap'
  },
  actionProgress: { flex: '1 1 180px', minWidth: 140 },
  actionProgressMeta: { display: 'flex', justifyContent: 'space-between', gap: theme.spacing(1) },
  actionTrack: { height: 5, borderRadius: 4, marginTop: theme.spacing(1) },
  actionButtons: { display: 'flex', gap: theme.spacing(1.5), marginLeft: 'auto' },
  actionButton: { minHeight: 46 },
  [theme.breakpoints.down('xs')]: {
    actionBar: { marginLeft: -theme.spacing(2), marginRight: -theme.spacing(2) },
    actionButtons: { width: '100%', marginLeft: 0 },
    actionLayout: { gap: theme.spacing(0.75) },
    actionProgress: { flexBasis: '100%', minWidth: 0 },
    actionButton: {
      flex: '1 1 0',
      minWidth: 0,
      paddingLeft: theme.spacing(1),
      paddingRight: theme.spacing(1)
    },
  }
}));

function InspectionChecklistStep({
  round, vehicle, inspectionFormType, results, additions,
  processingCount, processingKeys, attachmentErrors, showValidationErrors,
  onBack, onSetResult, onUpdateFailure, onAddAttachments, onRemoveAttachment,
  onAddAddition, onUpdateAddition, onRemoveAddition, onCancel, onContinue
}) {
  const classes = useStyles();
  const rootRef = useRef(null);
  const [expandedGroups, setExpandedGroups] = useState(() => (
    new Set([INSPECTION_CHECKLIST_GROUPS[0].id])
  ));
  // once the user taps "สรุปผล" with gaps, the list stays live until everything is filled in
  const [showGaps, setShowGaps] = useState(false);
  // undefined outside a SnackbarProvider (unit tests); the inline list still shows
  const snackbar = useSnackbar();
  const progress = useMemo(() => getChecklistProgress(results), [results]);
  const summaryValidation = useMemo(() => validateChecklistProgress({
    results, additions, processingCount
  }), [results, additions, processingCount]);

  const handleContinue = () => {
    const validation = validateChecklistProgress({ results, additions, processingCount });
    if (!validation.valid) {
      setShowGaps(true);
      if (snackbar) {
        snackbar.enqueueSnackbar((
          <Box>
            <Typography variant="subtitle2">ยังสรุปผลไม่ได้ กรุณากรอกให้ครบ</Typography>
            {describeChecklistGaps(validation, results).map((gap) => (
              <Typography variant="body2" key={gap}>{`• ${gap}`}</Typography>
            ))}
          </Box>
        ), {
          variant: 'warning',
          preventDuplicate: true,
          autoHideDuration: 5000,
          anchorOrigin: { vertical: 'top', horizontal: 'center' }
        });
      }
      setExpandedGroups((current) => {
        const next = new Set(current);
        validation.incompleteItemIds.forEach((itemId) => {
          const group = INSPECTION_CHECKLIST_GROUPS.find((entry) => (
            entry.items.some((item) => item.id === itemId)
          ));
          if (group) next.add(group.id);
        });
        return next;
      });
      const firstInvalid = validation.incompleteItemIds[0];
      if (firstInvalid && rootRef.current) {
        setTimeout(() => {
          const field = rootRef.current
            && rootRef.current.querySelector(`[data-checklist-item="${firstInvalid}"] button`);
          if (field && typeof field.focus === 'function') field.focus();
        }, 0);
      }
      return;
    }
    setShowGaps(false);
    onContinue();
  };

  return (
    <Box className={classes.page} data-testid="inspection-checklist-step" ref={rootRef}>
      <Card className={classes.contextCard}>
        <CardContent>
          <Box className={classes.contextHeader}>
            <Box minWidth={0}>
              <Typography className={classes.contextTitle} variant="subtitle1">
                {round.title}
              </Typography>
              <Typography
                className={classes.contextDetails}
                variant="body2"
                color="textSecondary"
                data-testid="inspection-vehicle-summary"
              >
                {[
                  vehicle.registrationPlate,
                  inspectionFormType,
                  vehicle.customerShortName
                ].filter(Boolean).join(' · ') || '-'}
              </Typography>
            </Box>
            <Button
              className={classes.backButton}
              color="primary"
              variant="outlined"
              onClick={onBack}
              startIcon={<ArrowBackIcon />}
            >
              กลับไปข้อมูลรถ
            </Button>
          </Box>
        </CardContent>
      </Card>

      <Card className={classes.progressCard}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" gridGap={8}>
            <Typography variant="subtitle1">ความคืบหน้าการตรวจ</Typography>
            <Typography variant="body2" color="textSecondary">
              ตรวจแล้ว
              {progress.answered}
              /
              {progress.total}
              {' '}
              ข้อ
            </Typography>
          </Box>
          <LinearProgress
            className={classes.progressTrack}
            variant="determinate"
            value={(progress.answered / progress.total) * 100}
            aria-label="ความคืบหน้าการตรวจ"
          />
          <Box className={classes.progressStats}>
            <Box className={`${classes.stat} ${classes.passed}`}>
              <Typography className={classes.statValue} variant="body1">{progress.passed}</Typography>
              <Typography variant="caption">ผ่าน</Typography>
            </Box>
            <Box className={`${classes.stat} ${classes.failed}`}>
              <Typography className={classes.statValue} variant="body1">{progress.failed}</Typography>
              <Typography variant="caption">ไม่ผ่าน</Typography>
            </Box>
            <Box className={`${classes.stat} ${classes.unanswered}`}>
              <Typography className={classes.statValue} variant="body1">{progress.unanswered}</Typography>
              <Typography variant="caption">ยังไม่ตรวจ</Typography>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {INSPECTION_CHECKLIST_GROUPS.map((group) => (
        <ChecklistGroup
          key={group.id}
          group={group}
          results={results}
          expanded={expandedGroups.has(group.id)}
          onToggle={(event, expanded) => setExpandedGroups((current) => {
            const next = new Set(current);
            if (expanded) next.add(group.id);
            else next.delete(group.id);
            return next;
          })}
          showValidationErrors={showValidationErrors}
          onSetResult={onSetResult}
          onUpdateFailure={onUpdateFailure}
          onAddAttachments={onAddAttachments}
          onRemoveAttachment={onRemoveAttachment}
          processingKeys={processingKeys}
          attachmentErrors={attachmentErrors}
        />
      ))}

      <AdditionSection
        additions={additions}
        onAdd={onAddAddition}
        onUpdate={onUpdateAddition}
        onRemove={onRemoveAddition}
        onAddAttachments={onAddAttachments}
        onRemoveAttachment={onRemoveAttachment}
        showValidationErrors={showValidationErrors}
        processingKeys={processingKeys}
        attachmentErrors={attachmentErrors}
      />

      {showGaps && !summaryValidation.valid && (
        <Alert severity="warning" role="alert">
          <Typography variant="subtitle2">ยังสรุปผลไม่ได้ กรุณากรอกให้ครบ</Typography>
          <Box component="ul" m={0} pl={2.5}>
            {describeChecklistGaps(summaryValidation, results)
              .map((gap) => <li key={gap}>{gap}</li>)}
          </Box>
        </Alert>
      )}
      {showValidationErrors && processingCount > 0 && (
        <Alert severity="info">
          กำลังประมวลผลรูปภาพ
          {processingCount}
          {' '}
          รายการ
        </Alert>
      )}

      <Box className={classes.actionBar}>
        <Box className={classes.actionLayout}>
          <Box className={classes.actionProgress}>
            <Box className={classes.actionProgressMeta}>
              <Typography variant="caption">
                ตรวจแล้ว
                {' '}
                {progress.answered}
                /
                {progress.total}
                {' '}
                ข้อ
              </Typography>
              <Typography variant="caption" color="textSecondary">
                {`${((progress.answered / progress.total) * 100).toFixed(1)}%`}
              </Typography>
            </Box>
            <LinearProgress className={classes.actionTrack} variant="determinate" value={(progress.answered / progress.total) * 100} />
          </Box>
          <Box className={classes.actionButtons}>
            <Button className={classes.actionButton} variant="outlined" style={{ color: '#c62828', borderColor: '#c62828' }} onClick={onCancel}>
              ยกเลิกการตรวจ
            </Button>
            <Button
              className={classes.actionButton}
              color="primary"
              variant="contained"
              onClick={handleContinue}
            >
              สรุปผล
            </Button>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

InspectionChecklistStep.propTypes = {
  round: PropTypes.object.isRequired,
  vehicle: PropTypes.object.isRequired,
  inspectionFormType: PropTypes.string.isRequired,
  results: PropTypes.object.isRequired,
  additions: PropTypes.array.isRequired,
  processingCount: PropTypes.number.isRequired,
  processingKeys: PropTypes.instanceOf(Set).isRequired,
  attachmentErrors: PropTypes.object.isRequired,
  showValidationErrors: PropTypes.bool.isRequired,
  onBack: PropTypes.func.isRequired,
  onSetResult: PropTypes.func.isRequired,
  onUpdateFailure: PropTypes.func.isRequired,
  onAddAttachments: PropTypes.func.isRequired,
  onRemoveAttachment: PropTypes.func.isRequired,
  onAddAddition: PropTypes.func.isRequired,
  onUpdateAddition: PropTypes.func.isRequired,
  onRemoveAddition: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  onContinue: PropTypes.func.isRequired
};

export default InspectionChecklistStep;
