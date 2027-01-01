import React from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Typography,
  makeStyles
} from '@material-ui/core';

const useStyles = makeStyles((theme) => ({
  // the same look as SectionHeader and the master data headers
  root: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    minHeight: 100,
    padding: theme.spacing(1.5, 3.5),
    border: '1px solid #D9E4EB',
    borderRadius: 18,
    backgroundColor: theme.palette.background.paper,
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
  // too narrow for both: the action moves below
  identity: {
    display: 'flex', alignItems: 'center', flex: '1 1 320px', minWidth: 0
  },
  iconWrap: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: '0 0 auto',
    width: 52,
    height: 52,
    marginRight: theme.spacing(1.75),
    borderRadius: 14,
    backgroundColor: '#E7F3F7',
    color: theme.palette.primary.main,
    '& svg': { fontSize: 32 },
    [theme.breakpoints.down('xs')]: {
      width: 44,
      height: 44,
      marginRight: theme.spacing(1.25),
      borderRadius: 12,
      '& svg': { fontSize: 28 }
    }
  },
  text: { minWidth: 0 },
  action: {
    marginLeft: 'auto',
    padding: theme.spacing(0.5, 0, 0.5, 2),
    [theme.breakpoints.down('xs')]: { width: '100%', paddingLeft: 0 }
  },
  description: { fontSize: 12, lineHeight: 1.4, overflowWrap: 'anywhere' },
  section: {
    color: theme.palette.primary.main,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.18em',
    lineHeight: 1.5,
    marginBottom: theme.spacing(0.5)
  },
  title: {
    fontSize: 23,
    fontWeight: 700,
    lineHeight: 1.2,
    marginBottom: theme.spacing(0.5),
    overflowWrap: 'anywhere',
    [theme.breakpoints.down('xs')]: { fontSize: 20 }
  }
}));

function ModulePageHeader({
  sectionTitle, title, description, icon: Icon, action
}) {
  const classes = useStyles();

  return (
    <Box className={classes.root}>
      <Box className={classes.identity}>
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
  action: PropTypes.node
};

ModulePageHeader.defaultProps = { description: '', action: null };

export default ModulePageHeader;
