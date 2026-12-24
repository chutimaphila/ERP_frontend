import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box, ButtonBase, CircularProgress, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import OpenInNewIcon from '@material-ui/icons/OpenInNew';

const useStyles = makeStyles((theme) => ({
  tile: {
    display: 'flex',
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    justifyContent: 'flex-start',
    padding: theme.spacing(1, 1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 10,
    textAlign: 'left',
    transition: theme.transitions.create(['border-color', 'box-shadow']),
    '&:hover, &:focus-visible': {
      borderColor: theme.palette.primary.main,
      boxShadow: '0 4px 12px rgba(16, 24, 40, 0.1)'
    }
  },
  alignRight: { marginLeft: 'auto' },
  missing: {
    borderStyle: 'dashed',
    '& $icon': {
      color: theme.palette.text.disabled,
      backgroundColor: theme.palette.action.hover
    }
  },
  icon: {
    display: 'flex',
    flex: '0 0 36px',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    marginRight: theme.spacing(1.5),
    borderRadius: 8,
    color: theme.palette.primary.main,
    backgroundColor: '#E3F2FD'
  }
}));

/** A stored document as a button that opens it in a new tab. */
function DocumentTile({
  title, icon, available, opening, disabled, error, onClick, alignRight
}) {
  const classes = useStyles();
  let hint = available ? 'เปิดดูในแท็บใหม่' : 'ยังไม่มีเอกสาร';
  if (opening) hint = 'กำลังเปิดเอกสาร…';
  return (
    <Box mt={2}>
      <ButtonBase
        className={clsx(
          classes.tile, !available && classes.missing, alignRight && classes.alignRight
        )}
        disabled={!available || disabled}
        onClick={onClick}
      >
        <Box className={classes.icon}>{icon}</Box>
        <Box flexGrow={1} minWidth={0}>
          <Typography variant="body2" color={available ? 'textPrimary' : 'textSecondary'}>
            {title}
          </Typography>
          <Typography variant="caption" color="textSecondary">{hint}</Typography>
        </Box>
        {opening && <CircularProgress size={18} />}
        {available && !opening && <OpenInNewIcon fontSize="small" color="primary" />}
      </ButtonBase>
      {error && <Box mt={1}><Alert severity="error">{error}</Alert></Box>}
    </Box>
  );
}

DocumentTile.propTypes = {
  title: PropTypes.string.isRequired,
  icon: PropTypes.node.isRequired,
  available: PropTypes.bool.isRequired,
  opening: PropTypes.bool.isRequired,
  disabled: PropTypes.bool.isRequired,
  error: PropTypes.string,
  alignRight: PropTypes.bool,
  onClick: PropTypes.func.isRequired
};

export default DocumentTile;
