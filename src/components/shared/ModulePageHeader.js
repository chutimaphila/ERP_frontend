import React from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Typography,
  makeStyles
} from '@material-ui/core';

const useStyles = makeStyles((theme) => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0,
    padding: theme.spacing(2.5, 3),
    border: '1px solid #D9E4EB',
    borderRadius: 16,
    backgroundColor: theme.palette.background.paper,
    [theme.breakpoints.down('xs')]: {
      alignItems: 'flex-start',
      padding: theme.spacing(2)
    }
  },
  iconWrap: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: '0 0 auto',
    width: 52,
    height: 52,
    marginRight: theme.spacing(2),
    borderRadius: 12,
    backgroundColor: '#E7F3F7',
    color: theme.palette.primary.main,
    '& svg': { fontSize: 28 },
    [theme.breakpoints.down('xs')]: {
      width: 44,
      height: 44,
      marginRight: theme.spacing(1.5),
      '& svg': { fontSize: 24 }
    }
  },
  text: { minWidth: 0 },
  // phones: the text needs the full width, so the action moves below it
  stacked: {
    [theme.breakpoints.down('xs')]: {
      flexWrap: 'wrap',
      '& $text': { flex: '1 1 0' },
      '& $action': {
        width: '100%', paddingLeft: 0, marginTop: theme.spacing(1.5), textAlign: 'right'
      }
    }
  },
  action: { flex: '0 0 auto', marginLeft: 'auto', paddingLeft: theme.spacing(2) },
  description: { marginTop: theme.spacing(0.5), fontSize: 13, lineHeight: 1.5 },
  section: {
    color: theme.palette.primary.main,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.16em',
    lineHeight: 1.5,
    marginBottom: theme.spacing(0.5)
  },
  title: {
    fontSize: 23,
    fontWeight: 700,
    lineHeight: 1.3,
    overflowWrap: 'anywhere',
    [theme.breakpoints.down('xs')]: { fontSize: 20 }
  }
}));

function ModulePageHeader({
  sectionTitle, title, description, icon: Icon, action, stackAction
}) {
  const classes = useStyles();

  return (
    <Box className={`${classes.root} ${description || stackAction ? classes.stacked : ''}`}>
      <Box className={classes.iconWrap} aria-hidden="true">
        <Icon />
      </Box>
      <Box className={classes.text}>
        <Typography className={classes.section}>{sectionTitle}</Typography>
        <Typography className={classes.title} variant="h3" color="textPrimary">
          {title}
        </Typography>
        {description && (
          <Typography className={classes.description} color="textSecondary">{description}</Typography>
        )}
      </Box>
      {action && <Box className={classes.action}>{action}</Box>}
    </Box>
  );
}

ModulePageHeader.propTypes = {
  icon: PropTypes.elementType.isRequired,
  sectionTitle: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  action: PropTypes.node,
  /** phones: put the action below the title; always so with a description */
  stackAction: PropTypes.bool
};

ModulePageHeader.defaultProps = { description: '', action: null, stackAction: false };

export default ModulePageHeader;
