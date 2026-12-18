import React from 'react';
import PropTypes from 'prop-types';
import { Box, Typography, makeStyles } from '@material-ui/core';
import CheckIcon from '@material-ui/icons/Check';

const labels = ['เลือกรถ', 'ข้อมูล', 'ตรวจเช็ค', 'สรุป'];

const useStyles = makeStyles((theme) => ({
  root: {
    display: 'flex', alignItems: 'flex-start', width: '100%', padding: theme.spacing(1.5, 0), minWidth: 0
  },
  item: {
    display: 'flex', flex: '1 1 25%', minWidth: 0, flexDirection: 'column', alignItems: 'center', position: 'relative'
  },
  before: {
    position: 'absolute', height: 2, top: 17, left: '-50%', width: '100%', backgroundColor: theme.palette.divider
  },
  after: {
    position: 'absolute', height: 2, top: 17, left: '50%', width: '100%', backgroundColor: theme.palette.divider
  },
  completedLine: { backgroundColor: theme.palette.primary.main },
  marker: {
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: '50%',
    border: `2px solid ${theme.palette.grey[400]}`,
    color: theme.palette.text.secondary,
    backgroundColor: theme.palette.background.paper,
    fontWeight: theme.typography.fontWeightMedium
  },
  active: {
    borderColor: theme.palette.primary.main,
    color: theme.palette.primary.contrastText,
    backgroundColor: theme.palette.primary.main
  },
  complete: { borderColor: theme.palette.primary.main, color: theme.palette.primary.main },
  label: {
    marginTop: theme.spacing(0.5), textAlign: 'center', lineHeight: 1.2, minHeight: 30, overflowWrap: 'anywhere'
  },
  activeLabel: { color: theme.palette.primary.main, fontWeight: theme.typography.fontWeightMedium }
}));

function InspectionTimeline({ activeStep }) {
  const classes = useStyles();
  return (
    <Box className={classes.root} role="list" aria-label="ขั้นตอนการตรวจยานพาหนะ">
      {labels.map((label, index) => {
        const complete = index < activeStep;
        const active = index === activeStep;
        return (
          <Box className={classes.item} key={label} role="listitem" aria-current={active ? 'step' : undefined}>
            {index > 0 && <span className={`${classes.before} ${index <= activeStep ? classes.completedLine : ''}`} />}
            {index < labels.length - 1 && (
              <span className={`${classes.after} ${index < activeStep ? classes.completedLine : ''}`} />
            )}
            <span
              className={`${classes.marker} ${active ? classes.active : ''} ${complete ? classes.complete : ''}`}
              data-testid="inspection-step-marker"
            >
              {complete ? <CheckIcon fontSize="small" aria-label="เสร็จแล้ว" /> : index + 1}
            </span>
            <Typography className={`${classes.label} ${active ? classes.activeLabel : ''}`} variant="caption">{label}</Typography>
          </Box>
        );
      })}
    </Box>
  );
}

InspectionTimeline.propTypes = { activeStep: PropTypes.number.isRequired };

export default InspectionTimeline;
