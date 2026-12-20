import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Step,
  StepButton,
  StepLabel,
  Stepper,
  Typography,
  makeStyles,
  useMediaQuery,
  useTheme
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import CloseIcon from '@material-ui/icons/Close';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import ArrowForwardIcon from '@material-ui/icons/ArrowForward';
import SaveOutlinedIcon from '@material-ui/icons/SaveOutlined';

const useStyles = makeStyles((theme) => ({
  title: {
    display: 'flex',
    alignItems: 'center',
    padding: theme.spacing(2, 3),
    background: 'linear-gradient(135deg, #E3F2FD 0%, #FFFFFF 70%)'
  },
  titleIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
    flexShrink: 0,
    marginRight: theme.spacing(2),
    borderRadius: 12,
    color: '#fff',
    backgroundColor: theme.palette.primary.main
  },
  stepper: {
    padding: theme.spacing(2, 1, 1),
    backgroundColor: 'transparent'
  },
  stepIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: '50%',
    color: theme.palette.text.secondary,
    backgroundColor: theme.palette.action.selected
  },
  stepIconActive: {
    color: '#fff',
    backgroundColor: theme.palette.primary.main,
    boxShadow: `0 4px 10px ${theme.palette.primary.light}`
  },
  stepIconDone: {
    color: theme.palette.primary.main,
    backgroundColor: '#E3F2FD'
  },
  stepHeading: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: theme.spacing(2),
    '& svg': { marginRight: theme.spacing(1) }
  },
  content: {
    minHeight: 320,
    padding: theme.spacing(3)
  },
  actions: {
    padding: theme.spacing(1.5, 3),
    justifyContent: 'space-between',
    flexWrap: 'wrap'
  }
}));

/**
 * Add/edit form in a dialog, split into steps that follow the order people fill the form.
 * Every step stays mounted (hidden when inactive) so typed values and picked files survive
 * moving between steps. `missing(index)` lists required labels still empty in a step.
 * New records go step by step; edits may jump to any step and save from anywhere.
 */
export default function FormStepDialog({
  title, subtitle, icon: TitleIcon, steps, editing, busy, error,
  submitLabel, canSubmit, missing, onClose, onSubmit
}) {
  const classes = useStyles();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('xs'));
  const [active, setActive] = useState(0);
  const [stepError, setStepError] = useState('');
  const last = active === steps.length - 1;

  const go = (index) => {
    setStepError('');
    setActive(index);
  };
  const next = () => {
    const empty = missing(active);
    if (empty.length) {
      setStepError(`กรุณากรอก ${empty.join(', ')}`);
      return;
    }
    go(active + 1);
  };
  const submit = (event) => {
    event.preventDefault();
    if (busy) return;
    const firstIncomplete = steps.findIndex((step, index) => missing(index).length > 0);
    if (firstIncomplete >= 0) {
      setActive(firstIncomplete);
      setStepError(`กรุณากรอก ${missing(firstIncomplete).join(', ')}`);
      return;
    }
    setStepError('');
    onSubmit(event);
  };
  const renderIcon = (Icon, index) => () => (
    <Box
      className={[
        classes.stepIcon,
        index === active ? classes.stepIconActive : '',
        index < active ? classes.stepIconDone : ''
      ].join(' ')}
    >
      <Icon fontSize="small" />
    </Box>
  );

  return (
    <Dialog
      open
      fullWidth
      maxWidth="md"
      fullScreen={fullScreen}
      onClose={busy ? undefined : onClose}
      aria-labelledby="form-step-dialog-title"
    >
      {/* noValidate: hidden steps hold required inputs, so each step is checked here instead. */}
      <form onSubmit={submit} noValidate>
        <DialogTitle disableTypography className={classes.title} id="form-step-dialog-title">
          <Box className={classes.titleIcon}><TitleIcon /></Box>
          <Box flexGrow={1} minWidth={0}>
            <Typography variant="h4">{title}</Typography>
            {subtitle && <Typography variant="body2" color="textSecondary">{subtitle}</Typography>}
          </Box>
          <IconButton onClick={onClose} disabled={busy} aria-label="ปิดหน้าต่าง">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <Stepper
          activeStep={active}
          alternativeLabel
          nonLinear={editing}
          className={classes.stepper}
        >
          {steps.map((step, index) => (
            <Step key={step.label} completed={!editing && index < active}>
              {editing ? (
                <StepButton onClick={() => go(index)} disabled={busy}>
                  <StepLabel StepIconComponent={renderIcon(step.icon, index)}>
                    {step.label}
                  </StepLabel>
                </StepButton>
              ) : (
                <StepLabel StepIconComponent={renderIcon(step.icon, index)}>{step.label}</StepLabel>
              )}
            </Step>
          ))}
        </Stepper>
        <DialogContent dividers className={classes.content}>
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            return (
              <Box key={step.label} hidden={index !== active} data-step={index}>
                <Typography variant="h5" color="primary" className={classes.stepHeading}>
                  <StepIcon />
                  {`${index + 1}. ${step.label}`}
                </Typography>
                {step.hint && <Typography variant="body2" color="textSecondary" paragraph>{step.hint}</Typography>}
                {step.content}
              </Box>
            );
          })}
          {(stepError || error) && (
            <Box mt={2}><Alert severity="error">{stepError || error}</Alert></Box>
          )}
        </DialogContent>
        <DialogActions className={classes.actions}>
          <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
          <Box display="flex">
            {active > 0 && (
              <Button startIcon={<ArrowBackIcon />} onClick={() => go(active - 1)} disabled={busy}>
                ย้อนกลับ
              </Button>
            )}
            {!last && (
              <Box ml={1}>
                <Button
                  variant={editing ? 'outlined' : 'contained'}
                  color="primary"
                  endIcon={<ArrowForwardIcon />}
                  onClick={next}
                  disabled={busy}
                >
                  ถัดไป
                </Button>
              </Box>
            )}
            {(last || editing) && (
              <Box ml={1}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  startIcon={<SaveOutlinedIcon />}
                  disabled={busy || !canSubmit}
                >
                  {busy ? 'กำลังบันทึก…' : submitLabel}
                </Button>
              </Box>
            )}
          </Box>
        </DialogActions>
      </form>
    </Dialog>
  );
}

FormStepDialog.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  icon: PropTypes.elementType.isRequired,
  steps: PropTypes.arrayOf(PropTypes.shape({
    label: PropTypes.string.isRequired,
    icon: PropTypes.elementType.isRequired,
    hint: PropTypes.string,
    content: PropTypes.node
  })).isRequired,
  editing: PropTypes.bool,
  busy: PropTypes.bool,
  error: PropTypes.string,
  submitLabel: PropTypes.string.isRequired,
  canSubmit: PropTypes.bool,
  missing: PropTypes.func,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired
};

FormStepDialog.defaultProps = {
  subtitle: '',
  editing: false,
  busy: false,
  error: '',
  canSubmit: true,
  missing: () => []
};
