import React, { useEffect } from 'react';
import { useLocation } from 'react-router';
import { Link as RouterLink } from 'react-router-dom';
import PerfectScrollbar from 'react-perfect-scrollbar';
import PropTypes from 'prop-types';
import {
  Box,
  Collapse,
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
import Logo from 'src/components/Logo';
import sharedModuleSections from 'src/config/navigation/sharedModules';
import notificationModuleSections from 'src/config/navigation/notificationModules';
import departmentModuleSections from 'src/config/navigation/departmentModules';
import checkinModuleSections from 'src/config/navigation/checkinModules';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { useNavigationPreview } from 'src/context/NavigationPreviewContext';
import resolveVisibleMenus from 'src/utils/resolveVisibleMenus';
import getSidebarNavigationSections from 'src/utils/getSidebarNavigationSections';
import NavItem from './NavItem';
import {
  DESKTOP_NAV_COLLAPSED_WIDTH,
  DESKTOP_NAV_EXPANDED_WIDTH
} from '../layoutConstants';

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
    width: DESKTOP_NAV_EXPANDED_WIDTH,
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
    width: DESKTOP_NAV_COLLAPSED_WIDTH,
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

function NavBar({
  openMobile,
  onMobileClose,
  collapsed
}) {
  const classes = useStyles();
  const location = useLocation();
  // Keep the route registry intact; this filters only the visible Sidebar data.
  const { user, profileReady } = useNavigationProfile();
  const { effectiveUser, isPreviewActive } = useNavigationPreview();
  const navigationUser = isPreviewActive ? effectiveUser : user;
  // order: notifications, the role's own sections, check-in, then master data / KPI
  const allNavigationSections = notificationModuleSections.concat(
    departmentModuleSections,
    checkinModuleSections,
    getSidebarNavigationSections(sharedModuleSections, [], profileReady && navigationUser?.role === 'AdminIT')
  );
  const navigationSections = resolveVisibleMenus(allNavigationSections, navigationUser, {
    profileLoading: !profileReady
  });
  const [expandedSections, setExpandedSections] = React.useState(() => (
    allNavigationSections.reduce((sections, section) => ({ ...sections, [section.id]: true }), {})
  ));

  useEffect(() => {
    if (openMobile && onMobileClose) onMobileClose();
    // Close the temporary drawer after navigating to a different page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const toggleSection = (sectionId) => {
    setExpandedSections((sections) => ({
      ...sections,
      [sectionId]: !sections[sectionId]
    }));
  };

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
          {navigationSections.map((section) => {
            const isExpanded = Boolean(expandedSections[section.id]);
            const isVisible = collapsed || isExpanded;
            const sectionListId = `navigation-${section.id}`;

            return (
              <Box key={section.id}>
                {!collapsed && (
                  <IconButton
                    className={classes.sectionButton}
                    aria-controls={sectionListId}
                    aria-expanded={isExpanded}
                    aria-label={`Toggle ${section.title} section`}
                    onClick={() => toggleSection(section.id)}
                  >
                    <ListSubheader disableGutters disableSticky className={classes.sectionTitle}>
                      {section.title}
                    </ListSubheader>
                    {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                  </IconButton>
                )}
                <Collapse in={isVisible} timeout="auto" unmountOnExit={!collapsed}>
                  <List disablePadding id={sectionListId}>
                    {section.items.map((item) => (
                      <NavItem
                        key={item.id}
                        depth={0}
                        href={item.path}
                        icon={item.icon}
                        info={item.info}
                        title={item.title}
                      />
                    ))}
                  </List>
                </Collapse>
              </Box>
            );
          })}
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
