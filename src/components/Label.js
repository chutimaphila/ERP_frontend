import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import { fade, makeStyles } from '@material-ui/core';

const useStyles = makeStyles((theme) => ({
  root: {
    fontFamily: theme.typography.fontFamily,
    alignItems: 'center',
    borderRadius: 999,
    display: 'inline-flex',
    flexGrow: 0,
    whiteSpace: 'nowrap',
    cursor: 'default',
    flexShrink: 0,
    fontSize: theme.typography.pxToRem(12),
    fontWeight: 600,
    height: 24,
    justifyContent: 'center',
    letterSpacing: 0.2,
    minWidth: 20,
    padding: theme.spacing(0.5, 1.25)
  },
  primary: {
    color: theme.palette.primary.contrastText,
    backgroundImage: `linear-gradient(135deg, ${theme.palette.primary.light} 0%, ${theme.palette.primary.main} 100%)`
  },
  secondary: {
    color: theme.palette.secondary.contrastText,
    backgroundImage: `linear-gradient(135deg, ${theme.palette.secondary.light} 0%, ${theme.palette.secondary.main} 100%)`
  },
  error: {
    color: '#b91c1c',
    backgroundColor: fade('#ef4444', 0.16)
  },
  success: {
    color: '#2e7d32',
    backgroundColor: fade('#4caf50', 0.16)
  },
  warning: {
    color: '#c2410c',
    backgroundColor: fade('#fb923c', 0.2)
  }
}));

function Label({
  className, color, children, style, ...rest
}) {
  const classes = useStyles();

  return (
    <span
      className={clsx(classes.root, { [classes[color]]: color }, className)}
      style={style}
      {...rest}
    >
      {children}
    </span>
  );
}

Label.propTypes = {
  children: PropTypes.node,
  className: PropTypes.string,
  style: PropTypes.object,
  color: PropTypes.oneOf([
    'primary',
    'secondary',
    'error',
    'warning',
    'success'
  ])
};

Label.defaultProps = {
  className: '',
  color: 'secondary',
  style: undefined
};

export default Label;
