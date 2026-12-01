import React, {
  useRef,
  useState
} from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useHistory } from 'react-router';
import { useDispatch, useSelector } from 'react-redux';
import { useSnackbar } from 'notistack';
import {
  Avatar,
  Box,
  ButtonBase,
  Hidden,
  Menu,
  MenuItem,
  Typography,
  makeStyles
} from '@material-ui/core';
import { AuthError } from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';
import { logout } from 'src/actions/accountActions';
import { localMsalAuthEnabled, productionErpAuthEnabled } from 'src/auth/developmentAuth';
import useLocalMsalAccount from 'src/auth/useLocalMsalAccount';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { IS_DEVELOPMENT } from 'src/config';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';

const useStyles = makeStyles((theme) => ({
  avatar: {
    height: 32,
    width: 32,
    marginRight: theme.spacing(1)
  },
  popover: {
    width: 260,
    maxWidth: 'calc(100vw - 32px)',
    padding: theme.spacing(1)
  },
  identity: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    maxWidth: 220,
    marginRight: theme.spacing(1.5)
  },
  identityValue: {
    overflowWrap: 'anywhere'
  },
  accountButton: {
    minWidth: 0,
    textAlign: 'left'
  }
}));

const SAFE_MSAL_ERROR_CODES = new Set([
  'block_iframe_reload',
  'crypto_nonexistent',
  'end_session_endpoint_not_supported',
  'hash_empty_error',
  'interaction_in_progress',
  'invalid_request',
  'monitor_window_timeout',
  'no_account_error',
  'no_network_connectivity',
  'post_logout_uri_invalid',
  'redirect_in_iframe',
  'server_error',
  'state_mismatch',
  'unexpected_error',
  'user_cancelled',
  'user_cancelled_error'
]);

const SAFE_INTERACTION_STATUSES = new Set([
  'none',
  'startup',
  'login',
  'logout',
  'acquireToken',
  'ssoSilent',
  'handleRedirect'
]);

const getSafeErrorType = (error) => {
  if (error === null) {
    return 'null-error';
  }
  if (error === undefined) {
    return 'undefined-error';
  }

  try {
    if (error instanceof AuthError) {
      return 'msal-auth-error';
    }
    if (error instanceof Error) {
      return 'javascript-error';
    }
  } catch (classificationError) {
    return 'unknown-error';
  }

  return typeof error === 'object' || typeof error === 'function'
    ? 'unknown-object'
    : 'unknown-value';
};

const getSafeErrorCode = (error) => {
  try {
    const errorCode = error && error.errorCode;
    if (typeof errorCode !== 'string' || errorCode.length === 0) {
      return 'unavailable';
    }

    const normalizedCode = errorCode.toLowerCase();
    return SAFE_MSAL_ERROR_CODES.has(normalizedCode)
      ? normalizedCode
      : 'unrecognized-msal-error-code';
  } catch (codeError) {
    return 'unavailable';
  }
};

const getSafeInteractionStatus = (status) => (
  typeof status === 'string' && SAFE_INTERACTION_STATUSES.has(status)
    ? status
    : 'other-or-unavailable'
);

export const createSafeLogoutDiagnostic = (error, context = {}) => {
  try {
    return {
      errorType: getSafeErrorType(error),
      errorCode: getSafeErrorCode(error),
      interactionStatus: getSafeInteractionStatus(context.interactionStatus),
      hasSelectedAccount: context.hasSelectedAccount === true,
      hasRedirectUri: context.hasRedirectUri === true,
      hasMsalInstance: context.hasMsalInstance === true
    };
  } catch (diagnosticError) {
    return {
      errorType: 'unknown-error',
      errorCode: 'unavailable',
      interactionStatus: 'other-or-unavailable',
      hasSelectedAccount: false,
      hasRedirectUri: false,
      hasMsalInstance: false
    };
  }
};

const hasConfiguredRedirectUri = (instance) => {
  try {
    return Boolean(
      instance
      && typeof instance.getConfiguration === 'function'
      && instance.getConfiguration().auth.redirectUri
    );
  } catch (configurationError) {
    return false;
  }
};

export const performLocalMsalLogout = async ({
  instance,
  account,
  interactionStatus,
  enqueueSnackbar,
  isDevelopment = IS_DEVELOPMENT,
  logger
}) => {
  try {
    await instance.logoutRedirect({
      account,
      postLogoutRedirectUri: instance.getConfiguration().auth.redirectUri
    });
  } catch (error) {
    if (isDevelopment) {
      try {
        const diagnostic = createSafeLogoutDiagnostic(error, {
          interactionStatus,
          hasSelectedAccount: Boolean(account),
          hasRedirectUri: hasConfiguredRedirectUri(instance),
          hasMsalInstance: Boolean(instance && typeof instance.logoutRedirect === 'function')
        });
        const diagnosticLogger = logger || (typeof console !== 'undefined' ? console : null);
        if (diagnosticLogger && typeof diagnosticLogger.warn === 'function') {
          diagnosticLogger.warn('[SAFE-OP] Local MSAL logout failed', diagnostic);
        }
      } catch (loggingError) {
        // Diagnostics must never interfere with the logout error handling.
      }
    }

    enqueueSnackbar('Unable to logout', { variant: 'error' });
  }
};

function LegacyAccount() {
  const classes = useStyles();
  const history = useHistory();
  const ref = useRef(null);
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.account);
  const fullname = user.fullname || [user.firstName, user.lastName].filter(Boolean).join(' ') || '-';
  const role = user.role || '-';
  const position = user.posit || '-';
  const { enqueueSnackbar } = useSnackbar();
  const [isOpen, setOpen] = useState(false);

  const handleOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  const handleLogout = async () => {
    try {
      handleClose();
      await dispatch(logout());
      history.push('/');
    } catch (error) {
      enqueueSnackbar('Unable to logout', {
        variant: 'error'
      });
    }
  };

  return (
    <>
      <Box
        display="flex"
        alignItems="center"
        component={ButtonBase}
        className={classes.accountButton}
        onClick={handleOpen}
        ref={ref}
      >
        <Avatar
          alt="User"
          className={classes.avatar}
          src={user.avatar}
        />
        <Hidden smDown>
          <Box className={classes.identity}>
            <Typography variant="subtitle2" color="inherit" noWrap>
              {fullname}
            </Typography>
            <Typography variant="caption" color="textSecondary" noWrap>
              {role}
              ·
              {position}
            </Typography>
          </Box>
        </Hidden>
      </Box>
      <Menu
        onClose={handleClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'center'
        }}
        keepMounted
        PaperProps={{ className: classes.popover }}
        getContentAnchorEl={null}
        anchorEl={ref.current}
        open={isOpen}
      >
        <Box className={classes.identity} px={1} py={0.5}>
          <Typography className={classes.identityValue} variant="subtitle2">
            {fullname}
          </Typography>
          <Typography className={classes.identityValue} variant="caption" color="textSecondary">
            {`Role: ${role}`}
          </Typography>
          <Typography className={classes.identityValue} variant="caption" color="textSecondary">
            {`Position: ${position}`}
          </Typography>
        </Box>
        <MenuItem
          component={RouterLink}
          to="/app/social/profile"
        >
          Profile
        </MenuItem>
        <MenuItem
          component={RouterLink}
          to="/app/account"
        >
          Account
        </MenuItem>
        <MenuItem onClick={handleLogout}>
          Logout
        </MenuItem>
      </Menu>
    </>
  );
}

function LocalMsalAccount() {
  const classes = useStyles();
  const ref = useRef(null);
  const { enqueueSnackbar } = useSnackbar();
  const [isOpen, setOpen] = useState(false);
  const { account, status } = useLocalMsalAccount();
  const {
    profile,
    status: profileStatus,
    logout: logoutProfile
  } = useLocalAccountProfile();
  const displayName = (profile && profile.fullname)
    || (account && (account.name || account.username))
    || 'Microsoft account';
  const { instance, inProgress } = useMsal();

  const handleLogout = async () => {
    setOpen(false);
    try {
      await logoutProfile();
      await performLocalMsalLogout({
        instance,
        account,
        interactionStatus: inProgress,
        enqueueSnackbar
      });
    } catch (logoutError) {
      enqueueSnackbar('Unable to end account profile session', { variant: 'error' });
    }
  };

  if (status !== 'authenticated') {
    return null;
  }

  return (
    <>
      <Box
        display="flex"
        alignItems="center"
        component={ButtonBase}
        className={classes.accountButton}
        onClick={() => setOpen(true)}
        ref={ref}
      >
        <Avatar alt="Microsoft account" className={classes.avatar} />
        <Hidden smDown>
          <Box className={classes.identity}>
            <Typography variant="subtitle2" color="inherit" noWrap>
              {displayName}
            </Typography>
            <Typography variant="caption" color="textSecondary" noWrap>
              {profile ? `${profile.role} · ${profile.posit}` : '- · -'}
            </Typography>
          </Box>
        </Hidden>
      </Box>
      <Menu
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        keepMounted
        PaperProps={{ className: classes.popover }}
        getContentAnchorEl={null}
        anchorEl={ref.current}
        open={isOpen}
      >
        <Box className={classes.identity} px={1} py={0.5}>
          <Typography className={classes.identityValue} variant="subtitle2">
            {profile ? profile.fullname : displayName}
          </Typography>
          <Typography className={classes.identityValue} variant="caption" color="textSecondary">
            {`Role: ${profile ? profile.role : '-'}`}
          </Typography>
          <Typography className={classes.identityValue} variant="caption" color="textSecondary">
            {`Position: ${profile ? profile.posit : '-'}`}
          </Typography>
        </Box>
        {profileStatus === 'loading' && <MenuItem disabled>กำลังโหลดข้อมูลบัญชี...</MenuItem>}
        <MenuItem onClick={handleLogout}>Logout</MenuItem>
      </Menu>
    </>
  );
}

function StandaloneErpAccount() {
  const classes = useStyles();
  const ref = useRef(null);
  const { enqueueSnackbar } = useSnackbar();
  const [isOpen, setOpen] = useState(false);
  const { instance } = useMsal();
  const { user, logout: logoutErpSession } = useStandaloneErpAuth();
  if (!user) return null;

  const handleLogout = async () => {
    setOpen(false);
    try {
      await logoutErpSession();
    } catch (logoutError) {
      enqueueSnackbar('ERP could not confirm logout. You remain signed in.', { variant: 'error' });
      return;
    }
    try {
      const configuration = instance.getConfiguration();
      await instance.logoutRedirect({
        account: instance.getActiveAccount(),
        postLogoutRedirectUri: configuration.auth.redirectUri
      });
    } catch (logoutError) {
      enqueueSnackbar('ERP session ended. Microsoft sign-out could not be completed.', { variant: 'warning' });
    }
  };

  const fullname = user.fullname || 'ERP user';
  return (
    <>
      <Box
        display="flex"
        alignItems="center"
        component={ButtonBase}
        className={classes.accountButton}
        onClick={() => setOpen(true)}
        ref={ref}
      >
        <Avatar alt="ERP user" className={classes.avatar} />
        <Hidden smDown>
          <Box className={classes.identity}>
            <Typography variant="subtitle2" color="inherit" noWrap>{fullname}</Typography>
            <Typography variant="caption" color="textSecondary" noWrap>
              {user.role || '-'}
              {' '}
              ·
              {user.posit || '-'}
            </Typography>
          </Box>
        </Hidden>
      </Box>
      <Menu
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        keepMounted
        PaperProps={{ className: classes.popover }}
        getContentAnchorEl={null}
        anchorEl={ref.current}
        open={isOpen}
      >
        <Box className={classes.identity} px={1} py={0.5}>
          <Typography className={classes.identityValue} variant="subtitle2">{fullname}</Typography>
          <Typography className={classes.identityValue} variant="caption" color="textSecondary">
            {`Role: ${user.role || '-'}`}
          </Typography>
          <Typography className={classes.identityValue} variant="caption" color="textSecondary">
            {`Position: ${user.posit || '-'}`}
          </Typography>
        </Box>
        <MenuItem onClick={handleLogout}>Sign out of ERP</MenuItem>
      </Menu>
    </>
  );
}

function Account() {
  if (productionErpAuthEnabled) return <StandaloneErpAccount />;
  return localMsalAuthEnabled ? <LocalMsalAccount /> : <LegacyAccount />;
}

export default Account;
