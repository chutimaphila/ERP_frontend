import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box, Typography, makeStyles
} from '@material-ui/core';

const useStyles = makeStyles((theme) => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing(3),
    position: 'relative',
    overflow: 'hidden',
    border: '1px solid #D9E4EB',
    borderRadius: 18,
    backgroundColor: theme.palette.background.paper,
    padding: theme.spacing(1.5, 3.5),
    '&::before': {
      content: '""',
      position: 'absolute',
      left: 0,
      top: theme.spacing(1.5),
      bottom: theme.spacing(1.5),
      width: 6,
      borderRadius: '0 5px 5px 0',
      backgroundColor: theme.palette.primary.main
    },
    [theme.breakpoints.down('sm')]: { padding: theme.spacing(2, 2.5) },
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(1.5) }
  },
  content: {
    minWidth: 0,
    flex: '1 1 100%'
  },
  contentWithActions: {
    flexBasis: '58%',
    [theme.breakpoints.down('sm')]: { flexBasis: '100%' }
  },
  identity: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0
  },
  iconWrap: {
    width: 52,
    height: 52,
    flex: '0 0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#E7F3F7',
    color: theme.palette.primary.main,
    marginRight: theme.spacing(1.75),
    '& svg': { fontSize: 32 },
    [theme.breakpoints.down('xs')]: {
      width: 44,
      height: 44,
      borderRadius: 12,
      marginRight: theme.spacing(1.25),
      '& svg': { fontSize: 28 }
    }
  },
  text: { minWidth: 0 },
  eyebrow: {
    color: theme.palette.primary.main,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.18em',
    lineHeight: 1.5,
    marginBottom: theme.spacing(0.5),
    [theme.breakpoints.down('xs')]: { letterSpacing: '0.14em' }
  },
  title: {
    fontSize: 23,
    fontWeight: 700,
    lineHeight: 1.2,
    marginBottom: theme.spacing(0.5),
    overflowWrap: 'anywhere',
    [theme.breakpoints.down('xs')]: { fontSize: '1.2rem' }
  },
  description: {
    color: theme.palette.text.secondary,
    fontSize: 12,
    lineHeight: 1.4,
    maxWidth: 620,
    overflowWrap: 'anywhere',
    [theme.breakpoints.down('xs')]: { fontSize: 12 }
  },
  actions: {
    display: 'flex',
    justifyContent: 'flex-end',
    minWidth: 0,
    flex: '0 1 40%',
    [theme.breakpoints.down('sm')]: {
      justifyContent: 'flex-start',
      flexBasis: '100%',
      marginTop: theme.spacing(3)
    }
  }
}));

function SectionHeader({
  className,
  eyebrow,
  title,
  description,
  icon,
  actions,
  ...rest
}) {
  const classes = useStyles();

  return (
    <Box className={clsx(classes.root, className)} {...rest}>
      <Box className={clsx(classes.content, actions && classes.contentWithActions)}>
        <Box className={classes.identity}>
          <Box className={classes.iconWrap} aria-hidden="true">
            {icon}
          </Box>
          <Box className={classes.text}>
            <Typography className={classes.eyebrow}>
              {eyebrow}
            </Typography>
            <Typography className={classes.title} variant="h3" color="textPrimary">
              {title}
            </Typography>
            {description && (
              <Typography className={classes.description}>
                {description}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>
      {actions && (
        <Box className={classes.actions}>
          {actions}
        </Box>
      )}
    </Box>
  );
}

SectionHeader.propTypes = {
  className: PropTypes.string,
  eyebrow: PropTypes.node.isRequired,
  title: PropTypes.node.isRequired,
  description: PropTypes.node,
  icon: PropTypes.node.isRequired,
  actions: PropTypes.node
};

export default SectionHeader;
