import React, { useEffect } from 'react';
import { useLocation } from 'react-router';
import { Link as RouterLink } from 'react-router-dom';
import PerfectScrollbar from 'react-perfect-scrollbar';
import PropTypes from 'prop-types';
import {
  Box,
  Divider,
  Drawer,
  Hidden,
  IconButton,
  List,
  ListSubheader,
  Typography,
  makeStyles
} from '@material-ui/core';
import ExpandMoreIcon from '@material-ui/icons/ExpandMore';
import ExpandLessIcon from '@material-ui/icons/ExpandLess';
import DriveEtaOutlinedIcon from '@material-ui/icons/DriveEtaOutlined';
import EventOutlinedIcon from '@material-ui/icons/EventOutlined';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import Logo from 'src/components/Logo';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import { canReadDriverInformation, canReadVehicleInspection } from 'src/utils/permissions';
import NavItem from './NavItem';

const useStyles = makeStyles((theme) => ({
  mobileDrawer: {
    width: 280,
    backgroundColor: theme.palette.background.paper
  },
  sectionButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    padding: theme.spacing(0.5, 1),
    textAlign: 'left'
  },
  sectionTitle: {
    color: theme.palette.text.secondary,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase'
  },
  desktopDrawer: {
    width: 256,
    top: 0,
    height: '100%',
    zIndex: 1301,
    borderRight: '1px solid rgba(127, 150, 170, 0.16)',
    transition: 'width 180ms ease',
    '& .MuiDrawer-paper': {
      top: 0,
      height: '100vh',
      backgroundColor: theme.palette.background.paper
    }
  },
  desktopDrawerCollapsed: {
    width: 72,
    top: 0,
    height: '100%',
    overflowX: 'hidden',
    zIndex: 1301,
    borderRight: '1px solid rgba(127, 150, 170, 0.16)',
    transition: 'width 180ms ease',
    '& .MuiDrawer-paper': {
      top: 0,
      height: '100vh',
      backgroundColor: theme.palette.background.paper
    }
  }
}));

function NavBar({ openMobile, onMobileClose, collapsed }) {
  const classes = useStyles();
  const location = useLocation();
  const [isSectionExpanded, setSectionExpanded] = React.useState(true);
  const [isMaintenanceExpanded, setMaintenanceExpanded] = React.useState(true);
  const currentUser = useCurrentAppUser();
  const canOpenDriverInformation = canReadDriverInformation(currentUser);
  const canOpenVehicleInspection = canReadVehicleInspection(currentUser);

  useEffect(() => {
    if (openMobile && onMobileClose) onMobileClose();
    // Close the temporary drawer after navigating to a different page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const driverRegistryLink = (
    <NavItem
      depth={0}
      href="/app/safety/drivers"
      icon={DriveEtaOutlinedIcon}
      title="ข้อมูลพนักงานขับรถ"
    />
  );

  const vehicleInspectionLink = (
    <NavItem
      depth={0}
      href="/app/vehicle-inspection"
      icon={EventOutlinedIcon}
      title="รอบการตรวจเช็ค"
    />
  );

  const vehicleInspectionHistoryLink = (
    <NavItem
      depth={0}
      href="/app/vehicle-inspection/history"
      icon={HistoryOutlinedIcon}
      title="ประวัติการตรวจ"
    />
  );

  const content = (
    <Box height="100%" display="flex" flexDirection="column">
      <PerfectScrollbar options={{ suppressScrollX: true }}>
        <Box p={2} display="flex" flexDirection="column" alignItems="center">
          {!collapsed && (
            <>
              <RouterLink to="/" aria-label="K-PATT">
                <Logo style={{ width: 112, height: 'auto' }} />
              </RouterLink>
              <Typography variant="subtitle2" color="textSecondary" align="center" style={{ marginTop: 8 }}>
                Enterprise Resource System
              </Typography>
            </>
          )}
          {collapsed && <Typography variant="h4" color="primary" style={{ fontWeight: 700 }}>K</Typography>}
        </Box>
        {!collapsed && <Divider />}
        <Box p={collapsed ? 1 : 2}>
          <List disablePadding>
            {canOpenDriverInformation && !collapsed && (
              <IconButton
                className={classes.sectionButton}
                aria-label="Toggle SAFETY section"
                onClick={() => setSectionExpanded((expanded) => !expanded)}
              >
                <ListSubheader disableGutters disableSticky className={classes.sectionTitle}>
                  SAFETY
                </ListSubheader>
                {isSectionExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
              </IconButton>
            )}
            {canOpenDriverInformation && ((!collapsed && isSectionExpanded) || collapsed)
              ? driverRegistryLink : null}
            {canOpenVehicleInspection && !collapsed && (
              <IconButton
                className={classes.sectionButton}
                aria-label="Toggle MAINTENANCE section"
                onClick={() => setMaintenanceExpanded((expanded) => !expanded)}
              >
                <ListSubheader disableGutters disableSticky className={classes.sectionTitle}>
                  MAINTENANCE
                </ListSubheader>
                {isMaintenanceExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
              </IconButton>
            )}
            {canOpenVehicleInspection && ((!collapsed && isMaintenanceExpanded) || collapsed)
              ? vehicleInspectionLink : null}
            {canOpenVehicleInspection && ((!collapsed && isMaintenanceExpanded) || collapsed)
              ? vehicleInspectionHistoryLink : null}
          </List>
        </Box>
      </PerfectScrollbar>
    </Box>
  );

  return (
    <>
      <Hidden lgUp>
        <Drawer
          anchor="left"
          classes={{ paper: classes.mobileDrawer }}
          onClose={onMobileClose}
          open={openMobile}
          variant="temporary"
        >
          {content}
        </Drawer>
      </Hidden>
      <Hidden mdDown>
        <Drawer
          anchor="left"
          classes={{ paper: collapsed ? classes.desktopDrawerCollapsed : classes.desktopDrawer }}
          open
          variant="persistent"
        >
          {content}
        </Drawer>
      </Hidden>
    </>
  );
}

NavBar.propTypes = {
  onMobileClose: PropTypes.func,
  openMobile: PropTypes.bool,
  collapsed: PropTypes.bool,
};

export default NavBar;
