import React from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  AppBar,
  Box,
  Hidden,
  IconButton,
  Tooltip,
  Toolbar,
  makeStyles,
  SvgIcon
} from '@material-ui/core';
import { Menu as MenuIcon } from 'react-feather';
import RolePreviewControl from 'src/components/navigation/RolePreviewControl';
import Account from './Account';
import NotificationBell from './NotificationBell';
import { DASHBOARD_TOPBAR_HEIGHT } from '../layoutConstants';

const useStyles = makeStyles((theme) => ({
  root: {
    zIndex: theme.zIndex.drawer + 1,
    boxShadow: 'none',
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    borderBottom: '1px solid rgba(127, 150, 170, 0.16)'
  },
  toolbar: {
    minHeight: DASHBOARD_TOPBAR_HEIGHT,
    paddingLeft: 8
  }
}));

function TopBar({
  className,
  onMobileNavOpen,
  onDesktopNavToggle,
  ...rest
}) {
  const classes = useStyles();

  return (
    <AppBar
      className={clsx(classes.root, className)}
      {...rest}
    >
      <Toolbar className={classes.toolbar}>
        <Hidden mdDown>
          <Tooltip title="Toggle sidebar">
            <IconButton color="primary" aria-label="Toggle sidebar" onClick={onDesktopNavToggle}>
              <SvgIcon fontSize="small"><MenuIcon /></SvgIcon>
            </IconButton>
          </Tooltip>
        </Hidden>
        <Hidden lgUp>
          <IconButton
            className={classes.menuButton}
            color="inherit"
            onClick={onMobileNavOpen}
          >
            <SvgIcon fontSize="small">
              <MenuIcon />
            </SvgIcon>
          </IconButton>
        </Hidden>
        <Box
          ml={2}
          flexGrow={1}
        />
        <RolePreviewControl />
        <Box ml={1}>
          <NotificationBell />
        </Box>
        <Box ml={1}>
          <Account />
        </Box>
      </Toolbar>
    </AppBar>
  );
}

TopBar.propTypes = {
  className: PropTypes.string,
  onMobileNavOpen: PropTypes.func,
  onDesktopNavToggle: PropTypes.func
};

export default TopBar;
