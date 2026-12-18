import React, {
  useLayoutEffect,
  useState
} from 'react';
import PropTypes from 'prop-types';
import { makeStyles } from '@material-ui/core';
import RolePreviewBanner from 'src/components/navigation/RolePreviewBanner';
import { NavigationPreviewProvider } from 'src/context/NavigationPreviewContext';
import NavBar from './NavBar';
import TopBar from './TopBar';
import {
  DASHBOARD_TOPBAR_HEIGHT,
  DESKTOP_NAV_COLLAPSED_WIDTH,
  DESKTOP_NAV_EXPANDED_WIDTH
} from './layoutConstants';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    display: 'flex',
    height: '100%',
    overflow: 'hidden',
    width: '100%'
  },
  wrapper: (props) => ({
    display: 'flex',
    flex: '1 1 auto',
    overflow: 'hidden',
    paddingTop: DASHBOARD_TOPBAR_HEIGHT,
    transition: 'padding-left 180ms ease',
    [theme.breakpoints.up('lg')]: {
      paddingLeft: props.isDesktopNavCollapsed
        ? DESKTOP_NAV_COLLAPSED_WIDTH
        : DESKTOP_NAV_EXPANDED_WIDTH
    }
  }),
  contentContainer: {
    display: 'flex',
    flexDirection: 'column',
    flex: '1 1 auto',
    overflow: 'hidden'
  },
  content: {
    position: 'relative',
    flex: '1 1 auto',
    height: '100%',
    overflow: 'auto',
    // Keep touch scrolling inside this box: without it a swipe at the top/bottom edge
    // chains to the locked page and the next swipe stalls until that fling ends.
    overscrollBehaviorY: 'contain',
    WebkitOverflowScrolling: 'touch'
  }
}));

function DashboardLayout({ children }) {
  const [isDesktopNavCollapsed, setDesktopNavCollapsed] = useState(false);
  const classes = useStyles({ isDesktopNavCollapsed });
  const [isMobileNavOpen, setMobileNavOpen] = useState(false);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previousTopbarHeight = root.style.getPropertyValue('--dashboard-topbar-height');
    root.style.setProperty('--dashboard-topbar-height', `${DASHBOARD_TOPBAR_HEIGHT}px`);

    return () => {
      if (previousTopbarHeight) {
        root.style.setProperty('--dashboard-topbar-height', previousTopbarHeight);
      } else {
        root.style.removeProperty('--dashboard-topbar-height');
      }
    };
  }, [isDesktopNavCollapsed]);

  return (
    <NavigationPreviewProvider>
      <div className={classes.root}>
        <TopBar
          onMobileNavOpen={() => setMobileNavOpen(true)}
          onDesktopNavToggle={() => setDesktopNavCollapsed((collapsed) => !collapsed)}
        />
        <NavBar
          onMobileClose={() => setMobileNavOpen(false)}
          openMobile={isMobileNavOpen}
          collapsed={isDesktopNavCollapsed}
          onDesktopToggle={() => setDesktopNavCollapsed((collapsed) => !collapsed)}
        />
        <div className={classes.wrapper}>
          <div className={classes.contentContainer}>
            <RolePreviewBanner />
            <div className={classes.content} data-dashboard-main-content>
              {children}
            </div>
          </div>
        </div>
      </div>
    </NavigationPreviewProvider>
  );
}

DashboardLayout.propTypes = {
  children: PropTypes.any
};

export default DashboardLayout;
