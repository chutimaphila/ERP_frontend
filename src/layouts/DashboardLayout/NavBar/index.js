/* eslint-disable no-use-before-define */
/* eslint-disable react/prop-types */
import React, { useEffect, useState } from 'react';
import { useLocation, matchPath } from 'react-router';
import { Link as RouterLink } from 'react-router-dom';
import ExpandMoreIcon from '@material-ui/icons/ExpandMore';
import ExpandLessIcon from '@material-ui/icons/ExpandLess';
import PerfectScrollbar from 'react-perfect-scrollbar';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  Collapse,
  Divider,
  Drawer,
  Hidden,
  List,
  ListSubheader,
  Typography,
  makeStyles
} from '@material-ui/core';
import Chip from '@material-ui/core/Chip';
import ReceiptIcon from '@material-ui/icons/ReceiptOutlined';
import {
  Briefcase as BriefcaseIcon,
  Calendar as CalendarIcon,
  ShoppingCart as ShoppingCartIcon,
  Folder as FolderIcon,
  BarChart as BarChartIcon,
  Lock as LockIcon,
  UserPlus as UserPlusIcon,
  Shield as ShieldIcon,
  AlertCircle as AlertCircleIcon,
  Trello as TrelloIcon,
  User as UserIcon,
  Layout as LayoutIcon,
  Edit as EditIcon,
  DollarSign as DollarSignIcon,
  Mail as MailIcon,
  MessageCircle as MessageCircleIcon,
  PieChart as PieChartIcon,
  Share2 as ShareIcon,
  Users as UsersIcon
} from 'react-feather';
import Logo from 'src/components/Logo';

import DashboardOutlinedIcon from '@material-ui/icons/DashboardOutlined';
import AirportShuttleOutlinedIcon from '@material-ui/icons/AirportShuttleOutlined';
import AssignmentTurnedInOutlinedIcon from '@material-ui/icons/AssignmentTurnedInOutlined';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import ReportProblemOutlinedIcon from '@material-ui/icons/ReportProblemOutlined';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import DriveEtaOutlinedIcon from '@material-ui/icons/DriveEtaOutlined';
import EqualizerOutlinedIcon from '@material-ui/icons/EqualizerOutlined';

import NavItem from './NavItem';

const navConfig = [
  {
    subheader: 'แผนกเจ้าหน้าที่ความปลอดภัย (จป.)',
    items: [
      {
        title: 'ข้อมูลพนักงานขับรถ',
        icon: DriveEtaOutlinedIcon,
        href: '/app/safety/drivers'
      },
      {
        title: 'ภาพรวมอุบัติเหตุ',
        icon: EqualizerOutlinedIcon,
        href: '/app/safety/dashboard'
      },
      {
        title: 'แจ้งและติดตามอุบัติเหตุ',
        icon: ReportProblemOutlinedIcon,
        href: '/app/safety/accidents'
      }
    ]
  },
  {
    subheader: 'แผนกยานพาหนะ',
    items: [
      {
        title: 'Dashboard',
        icon: DashboardOutlinedIcon,
        href: '/app/vehicles/dashboard'
      },
      {
        title: 'ทะเบียนยานพาหนะ',
        icon: AirportShuttleOutlinedIcon,
        href: '/app/vehicles/list'
      },
      {
        title: 'เช็คยานพาหนะ',
        icon: AssignmentTurnedInOutlinedIcon,
        href: '/app/vehicles/inspections'
      },
      {
        title: 'รายการแก้ไข',
        icon: ReportProblemOutlinedIcon,
        href: '/app/vehicles/defects'
      },
      {
        title: 'ประวัติการตรวจเช็ค',
        icon: HistoryOutlinedIcon,
        href: '/app/vehicles/history'
      },
      {
        title: 'การส่งออกเอกสาร',
        icon: DescriptionOutlinedIcon,
        href: '/app/vehicles/documents'
      }
    ]
  },
  {
    subheader: 'Reports',
    items: [
      {
        title: 'Dashboard',
        icon: PieChartIcon,
        href: '/app/reports/dashboard'
      },
      {
        title: 'Dashboard Alternative',
        icon: BarChartIcon,
        href: '/app/reports/dashboard-alternative'
      }
    ]
  },
  {
    subheader: 'Management',
    items: [
      {
        title: 'Customers',
        icon: UsersIcon,
        href: '/app/management/customers',
        items: [
          {
            title: 'List Customers',
            href: '/app/management/customers'
          },
          {
            title: 'View Customer',
            href: '/app/management/customers/1'
          },
          {
            title: 'Edit Customer',
            href: '/app/management/customers/1/edit'
          }
        ]
      },
      {
        title: 'Products',
        icon: ShoppingCartIcon,
        href: '/app/management/products',
        items: [
          {
            title: 'List Products',
            href: '/app/management/products'
          },
          {
            title: 'Create Product',
            href: '/app/management/products/create'
          }
        ]
      },
      {
        title: 'Orders',
        icon: FolderIcon,
        href: '/app/management/orders',
        items: [
          {
            title: 'List Orders',
            href: '/app/management/orders'
          },
          {
            title: 'View Order',
            href: '/app/management/orders/1'
          }
        ]
      },
      {
        title: 'Invoices',
        icon: ReceiptIcon,
        href: '/app/management/invoices',
        items: [
          {
            title: 'List Invoices',
            href: '/app/management/invoices'
          },
          {
            title: 'View Invoice',
            href: '/app/management/invoices/1'
          }
        ]
      }
    ]
  },
  {
    subheader: 'Applications',
    items: [
      {
        title: 'Projects Platform',
        href: '/app/projects',
        icon: BriefcaseIcon,
        items: [
          {
            title: 'Overview',
            href: '/app/projects/overview'
          },
          {
            title: 'Browse Projects',
            href: '/app/projects/browse'
          },
          {
            title: 'Create Project',
            href: '/app/projects/create'
          },
          {
            title: 'View Project',
            href: '/app/projects/1'
          }
        ]
      },
      {
        title: 'Social Platform',
        href: '/app/social',
        icon: ShareIcon,
        items: [
          {
            title: 'Profile',
            href: '/app/social/profile'
          },
          {
            title: 'Feed',
            href: '/app/social/feed'
          }
        ]
      },
      {
        title: 'Kanban',
        href: '/app/kanban',
        icon: TrelloIcon
      },
      {
        title: 'Mail',
        href: '/app/mail',
        icon: MailIcon,
        info: () => <Chip color="secondary" size="small" label="Updated" />
      },
      {
        title: 'Chat',
        href: '/app/chat',
        icon: MessageCircleIcon,
        info: () => <Chip color="secondary" size="small" label="Updated" />
      },
      {
        title: 'Calendar',
        href: '/app/calendar',
        icon: CalendarIcon
      }
    ]
  },
  {
    subheader: 'Auth',
    items: [
      {
        title: 'Login',
        href: '/login-unprotected',
        icon: LockIcon
      },
      {
        title: 'Register',
        href: '/register-unprotected',
        icon: UserPlusIcon
      },
      {
        title: 'Login: Guest Protected',
        href: '/login',
        icon: ShieldIcon
      },
      {
        title: 'Register: Guest Protected',
        href: '/register',
        icon: ShieldIcon
      }
    ]
  },
  {
    subheader: 'Pages',
    href: '/app/pages',
    items: [
      {
        title: 'Account',
        href: '/app/account',
        icon: UserIcon
      },
      {
        title: 'Error',
        href: '/404',
        icon: AlertCircleIcon
      },
      {
        title: 'Pricing',
        href: '/pricing',
        icon: DollarSignIcon
      }
    ]
  },
  {
    subheader: 'Extra',
    items: [
      {
        title: 'Charts',
        href: '/app/extra/charts',
        icon: BarChartIcon,
        items: [
          {
            title: 'Apex Charts',
            href: '/app/extra/charts/apex'
          }
        ]
      },
      {
        title: 'Forms',
        href: '/app/extra/forms',
        icon: EditIcon,
        items: [
          {
            title: 'Formik',
            href: '/app/extra/forms/formik'
          },
          {
            title: 'Redux Forms',
            href: '/app/extra/forms/redux'
          }
        ]
      },
      {
        title: 'Editors',
        href: '/app/extra/editors',
        icon: LayoutIcon,
        items: [
          {
            title: 'DraftJS Editor',
            href: '/app/extra/editors/draft-js'
          },
          {
            title: 'Quill Editor',
            href: '/app/extra/editors/quill'
          }
        ]
      }
    ]
  }
];

function renderNavItems({ items, ...rest }) {
  return (
    <List disablePadding>
      {items.reduce(
        (acc, item) => reduceChildRoutes({ acc, item, ...rest }),
        []
      )}
    </List>
  );
}

function reduceChildRoutes({ acc, pathname, item, depth = 0 }) {
  const key = item.title + depth;

  if (item.items) {
    const open = matchPath(pathname, {
      path: item.href,
      exact: false
    });

    acc.push(
      <NavItem
        depth={depth}
        icon={item.icon}
        key={key}
        info={item.info}
        open={Boolean(open)}
        title={item.title}
      >
        {renderNavItems({
          depth: depth + 1,
          pathname,
          items: item.items
        })}
      </NavItem>
    );
  } else {
    acc.push(
      <NavItem
        depth={depth}
        href={item.href}
        icon={item.icon}
        key={key}
        info={item.info}
        title={item.title}
      />
    );
  }

  return acc;
}

const useStyles = makeStyles(theme => ({
  mobileDrawer: {
    width: 280,
    backgroundColor: theme.palette.background.paper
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
  },
  sectionButton: {
    justifyContent: 'space-between',
    width: '100%',
    textAlign: 'left',
    padding: theme.spacing(0.5, 1),
    textTransform: 'none',
    minHeight: 32
  },
  sectionTitle: {
    position: 'static',
    background: 'transparent',
    color: theme.palette.text.secondary,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase'
  }
}));

function NavBar({ openMobile, onMobileClose, collapsed, onDesktopToggle }) {
  const classes = useStyles();
  const location = useLocation();
  const [collapsedSections, setCollapsedSections] = useState({});

  useEffect(() => {
    if (openMobile && onMobileClose) {
      onMobileClose();
    }
    // eslint-disable-next-line
  }, [location.pathname]);

  const content = (
    <Box height="100%" display="flex" flexDirection="column">
      <PerfectScrollbar options={{ suppressScrollX: true }}>
        <Box
          p={2}
          display="flex"
          flexDirection="column"
          justifyContent="center"
          alignItems="center"
        >
          <Hidden mdDown>
            {!collapsed && (
              <RouterLink to="/" aria-label="K-PATT">
                <Logo style={{ width: 112, height: 'auto' }} />
              </RouterLink>
            )}
            {collapsed && (
              <Typography
                variant="h4"
                color="primary"
                style={{ fontWeight: 700, lineHeight: 1 }}
              >
                K
              </Typography>
            )}
          </Hidden>
          <Hidden lgUp>
            <RouterLink to="/" aria-label="K-PATT">
              <Logo style={{ width: 112, height: 'auto' }} />
            </RouterLink>
            <Typography
              variant="subtitle2"
              color="textSecondary"
              align="center"
              style={{ marginTop: 8 }}
            >
              Enterprise Resource System
            </Typography>
          </Hidden>
          <Hidden mdDown>
            {!collapsed && (
              <Typography
                variant="subtitle2"
                color="textSecondary"
                align="center"
                style={{ marginTop: 8 }}
              >
                Enterprise Resource System
              </Typography>
            )}
          </Hidden>
        </Box>
        {!collapsed && <Divider />}
        <Box p={collapsed ? 1 : 2}>
          {navConfig.map(config => (
            <List key={config.subheader} disablePadding>
              {!collapsed && (
                <Button
                  className={classes.sectionButton}
                  aria-label={config.subheader}
                  onClick={() =>
                    setCollapsedSections(current => ({
                      ...current,
                      [config.subheader]: !current[config.subheader]
                    }))
                  }
                >
                  <ListSubheader
                    disableGutters
                    disableSticky
                    className={classes.sectionTitle}
                  >
                    {config.subheader}
                  </ListSubheader>
                  {collapsedSections[config.subheader] ? (
                    <ExpandMoreIcon fontSize="small" />
                  ) : (
                    <ExpandLessIcon fontSize="small" />
                  )}
                </Button>
              )}
              <Collapse in={!collapsedSections[config.subheader]}>
                {renderNavItems({
                  items: config.items,
                  pathname: location.pathname
                })}
              </Collapse>
            </List>
          ))}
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
          classes={{
            paper: collapsed
              ? classes.desktopDrawerCollapsed
              : classes.desktopDrawer
          }}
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
  onDesktopToggle: PropTypes.func
};

export default NavBar;
