import React from 'react';
import PropTypes from 'prop-types';
import {
  Card, Step, StepLabel, Stepper, makeStyles
} from '@material-ui/core';
import { dateTimeText } from './paymentRequestUtils';

const useStyles = makeStyles((theme) => ({
  card: { marginTop: theme.spacing(2) },
  stepper: {
    padding: theme.spacing(2),
    '& .MuiStepLabel-label': { marginTop: theme.spacing(1) },
    // done = green; the step it waits at keeps the blue
    '& .MuiStepIcon-completed': { color: theme.palette.success.main },
    [theme.breakpoints.down('xs')]: {
      padding: theme.spacing(1.5, 0),
      '& .MuiStep-horizontal': { padding: 0 },
      '& .MuiStepLabel-label': { fontSize: 11 }
    }
  },
  state: {
    color: theme.palette.text.secondary,
    fontSize: 12,
    textAlign: 'center',
    [theme.breakpoints.down('xs')]: { fontSize: 11 }
  },
  error: { color: theme.palette.error.main }
}));

/** log actions that sent the request back to its owner */
export const RETURNS = ['return', 'head_return'];

const WAITING = { label: 'ยังไม่ถึงขั้นตอน' };
const STEPS = ['ยื่นเบิก', 'หัวหน้าแผนก', 'บัญชีตรวจสอบ', 'General Manager อนุมัติ', 'บัญชีทำจ่าย'];

const STEP_OF_ACTION = {
  submit: 0,
  resubmit: 0,
  head_approve: 1,
  head_return: 1,
  review: 2,
  approve: 3,
  assign: 4,
  start: 4,
  complete: 4
};
const HOLDER_AFTER = {
  // the head cannot edit, so an edit or a plain return after sending is always by Account
  submit: 2, resubmit: 2, review: 3, return: 0, head_return: 0, approve: 4
};

/** Which card each log line belongs to: returns and edits go under whoever had the request then. */
export function placeLog(log) {
  let holder = 0;
  return log.map((entry) => {
    const step = entry.action in STEP_OF_ACTION ? STEP_OF_ACTION[entry.action] : holder;
    if (entry.action in HOLDER_AFTER) holder = HOLDER_AFTER[entry.action];
    return { ...entry, step };
  });
}

const FINISHES = [
  'submit', 'resubmit', 'head_approve', 'review', 'approve', 'complete', ...RETURNS
];

/** When each step was finished or sent back in this round, which starts when the owner sends. */
export function stepTimes(log) {
  return placeLog(log).reduce((times, { action, step, createdAt }) => {
    if (!FINISHES.includes(action)) return times;
    const next = step === 0 ? Array(STEPS.length).fill('') : times.slice();
    next[step] = createdAt;
    return next;
  }, Array(STEPS.length).fill(''));
}

/** The state of the five steps: what each card's label says, and which one is being waited for. */
export function stepsOf({
  status, headName, reviewerName, log
}) {
  const sent = { label: 'ส่งคำขอแล้ว', color: 'success' };
  // requests approved before this step existed (2026-12-28) have no reviewer
  const reviewed = reviewerName ? { label: 'ตรวจสอบแล้ว', color: 'success' } : { label: 'ไม่ได้ตรวจสอบ' };
  const approved = { label: 'อนุมัติแล้ว', color: 'success' };
  const head = headName ? approved : { label: 'ไม่ต้องผ่านขั้นนี้' };
  if (status === 'returned') {
    const fix = { label: 'รอแก้ไข', color: 'error' };
    const sentBack = { label: 'ส่งกลับแล้ว', color: 'error' };
    const last = placeLog(log).filter(({ action }) => RETURNS.includes(action)).pop();
    const by = last ? last.step : 2;
    return {
      active: 0,
      labels: [fix, head, reviewed, approved, WAITING].map((label, step) => {
        if (step === 0 || step < by) return label;
        return step === by ? sentBack : WAITING;
      })
    };
  }
  return {
    draft: { active: 0, labels: [{ label: 'ยังไม่ส่ง' }, WAITING, WAITING, WAITING, WAITING] },
    waiting_head: { active: 1, labels: [sent, { label: 'รออนุมัติ', color: 'warning' }, WAITING, WAITING, WAITING] },
    submitted: { active: 2, labels: [sent, head, { label: 'รอตรวจสอบ', color: 'warning' }, WAITING, WAITING] },
    reviewed: { active: 3, labels: [sent, head, reviewed, { label: 'รออนุมัติ', color: 'warning' }, WAITING] },
    approved: { active: 4, labels: [sent, head, reviewed, approved, { label: 'รอทำจ่าย', color: 'primary' }] },
    processing: { active: 4, labels: [sent, head, reviewed, approved, { label: 'รอทำจ่าย', color: 'primary' }] },
    done: { active: -1, labels: [sent, head, reviewed, approved, { label: 'สำเร็จ', color: 'success' }] }
  }[status];
}

/** "สถานะคำขอ": where the request is, in one row. Who did what is in RequestHistory. */
function StatusSteps({ request }) {
  const classes = useStyles();
  const { active, labels } = stepsOf(request);
  const times = stepTimes(request.log);

  return (
    <Card className={classes.card} component="section" aria-label="สถานะคำขอ">
      <Stepper className={classes.stepper} alternativeLabel activeStep={active}>
        {STEPS.map((title, step) => {
          const { label, color } = labels[step];
          const error = color === 'error';
          // the owner's step in red waits for a fix: it has no time yet
          const time = color === 'success' || (error && step > 0) ? times[step] : '';
          return (
            <Step key={title} active={step === active} completed={color === 'success'}>
              <StepLabel
                error={error}
                optional={labels[step] === WAITING ? null : (
                  <div className={`${classes.state} ${error ? classes.error : ''}`}>
                    {label}
                    {time && <div>{`${dateTimeText(time)} น.`}</div>}
                  </div>
                )}
              >
                {title}
              </StepLabel>
            </Step>
          );
        })}
      </Stepper>
    </Card>
  );
}

StatusSteps.propTypes = { request: PropTypes.object.isRequired };

export default StatusSteps;
