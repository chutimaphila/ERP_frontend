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
  sectionTitle, title, icon: Icon, action
}) {
  const classes = useStyles();

  return (
    <Box className={classes.root}>
      <Box className={classes.iconWrap} aria-hidden="true">
        <Icon />
      </Box>
      <Box className={classes.text}>
        <Typography className={classes.section}>{sectionTitle}</Typography>
        <Typography className={classes.title} variant="h3" color="textPrimary">
          {title}
        </Typography>
      </Box>
      {action && <Box ml="auto" pl={2} flex="0 0 auto">{action}</Box>}
    </Box>
  );
}

ModulePageHeader.propTypes = {
  icon: PropTypes.elementType.isRequired,
  sectionTitle: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  action: PropTypes.node
};

ModulePageHeader.defaultProps = { action: null };

export default ModulePageHeader;
