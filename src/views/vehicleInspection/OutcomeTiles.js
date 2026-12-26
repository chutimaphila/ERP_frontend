import React from 'react';
import PropTypes from 'prop-types';
import { ButtonBase, Grid, makeStyles } from '@material-ui/core';
import CheckCircleOutlineIcon from '@material-ui/icons/CheckCircleOutline';
import DoneAllIcon from '@material-ui/icons/DoneAll';
import ListAltIcon from '@material-ui/icons/ListAlt';
import ScheduleIcon from '@material-ui/icons/Schedule';

// colour, icon and short label of each result; 'all' is only a filter tile
export const OUTCOME_UI = {
  all: {
    label: 'ทั้งหมด', color: '#37474f', tint: '#eceff1', icon: ListAltIcon
  },
  passed: {
    label: 'ผ่าน', color: '#2e7d32', tint: '#e8f5e9', icon: CheckCircleOutlineIcon
  },
  pending: {
    label: 'รอแก้ไข', color: '#a16207', tint: '#fff8e1', icon: ScheduleIcon
  },
  fixed: {
    label: 'แก้ไขแล้ว', color: '#1565c0', tint: '#e3f2fd', icon: DoneAllIcon
  }
};

const useStyles = makeStyles((theme) => ({
  root: { marginBottom: theme.spacing(1) },
  tile: {
    display: 'block',
    width: '100%',
    padding: theme.spacing(1.25, 1.5),
    textAlign: 'left',
    border: '1px solid transparent',
    borderRadius: 12,
    backgroundColor: theme.palette.background.paper,
    boxShadow: '0 1px 2px rgba(16, 24, 40, 0.08)'
  },
  top: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 24, fontWeight: 700, lineHeight: 1.1 },
  label: {
    display: 'block', fontSize: 12, fontWeight: 600, marginTop: theme.spacing(0.5)
  }
}));

/** Result filter of the history pages. counts: { all, passed, pending, fixed } */
function OutcomeTiles({ counts, value, onChange }) {
  const classes = useStyles();
  return (
    <Grid container spacing={1} className={classes.root}>
      {Object.entries(OUTCOME_UI).map(([key, ui]) => {
        const Icon = ui.icon;
        const selected = value === key;
        return (
          <Grid item xs={6} sm={3} key={key}>
            <ButtonBase
              className={classes.tile}
              aria-pressed={selected}
              style={{
                color: ui.color,
                backgroundColor: selected ? ui.tint : undefined,
                borderColor: selected ? ui.color : undefined
              }}
              onClick={() => onChange(key)}
            >
              <span className={classes.top}>
                <span className={classes.count}>{counts[key]}</span>
                <Icon />
              </span>
              <span className={classes.label}>{ui.label}</span>
            </ButtonBase>
          </Grid>
        );
      })}
    </Grid>
  );
}

OutcomeTiles.propTypes = {
  counts: PropTypes.objectOf(PropTypes.number).isRequired,
  value: PropTypes.oneOf(Object.keys(OUTCOME_UI)).isRequired,
  onChange: PropTypes.func.isRequired
};

export default OutcomeTiles;
