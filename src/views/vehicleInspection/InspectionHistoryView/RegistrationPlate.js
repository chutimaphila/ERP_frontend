import React from 'react';
import PropTypes from 'prop-types';
import { makeStyles, Typography } from '@material-ui/core';

const useStyles = makeStyles((theme) => ({
  plate: {
    display: 'inline-flex',
    flexDirection: 'column',
    alignItems: 'center',
    minWidth: 108,
    padding: theme.spacing(0.5, 1),
    border: `2px solid ${theme.palette.text.primary}`,
    borderRadius: 7,
    backgroundColor: theme.palette.common.white,
    color: theme.palette.text.primary,
    lineHeight: 1.2
  },
  number: { fontWeight: 700, whiteSpace: 'nowrap' },
  province: { color: theme.palette.primary.dark, fontSize: 12, lineHeight: 1.2 }
}));

function RegistrationPlate({ registrationPlate, province }) {
  const classes = useStyles();
  return (
    <span className={classes.plate} aria-label={`${registrationPlate || 'ไม่ทราบทะเบียน'} ${province || ''}`}>
      <Typography className={classes.number}>{registrationPlate || '—'}</Typography>
      <Typography className={classes.province}>{province || '—'}</Typography>
    </span>
  );
}

RegistrationPlate.propTypes = {
  province: PropTypes.string,
  registrationPlate: PropTypes.string
};

export default RegistrationPlate;
