import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Grid, Typography, makeStyles
} from '@material-ui/core';

const useStyles = makeStyles((theme) => ({
  infoField: {
    minWidth: 0,
    padding: theme.spacing(0.25, 0)
  },
  fieldLabel: {
    display: 'block',
    color: theme.palette.text.secondary,
    marginBottom: theme.spacing(0.5)
  },
  fieldValue: {
    overflowWrap: 'anywhere',
    wordBreak: 'break-word'
  }
}));

export default function InfoField({ label, value, sm = 6 }) {
  const classes = useStyles();
  const hasValue = value !== null && value !== undefined && value !== '';
  return (
    <Grid item xs={12} sm={sm}>
      <Box className={classes.infoField}>
        <Typography className={classes.fieldLabel} variant="body2">{label}</Typography>
        <Typography
          className={classes.fieldValue}
          variant="body1"
          color="textPrimary"
          component="div"
        >
          {hasValue ? value : '-'}
        </Typography>
      </Box>
    </Grid>
  );
}

InfoField.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.node,
  sm: PropTypes.number
};
