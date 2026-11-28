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
import { localMsalAuthEnabled } from 'src/auth/developmentAuth';
import useLocalMsalAccount from 'src/auth/useLocalMsalAccount';

const useStyles = makeStyles((theme) => ({
  avatar: {
    height: 32,
    width: 32,
    marginRight: theme.spacing(1)
  },
  popover: {
    width: 200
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
  isDevelopment = process.env.NODE_ENV === 'development',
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
  const account = useSelector((state) => state.account);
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
        onClick={handleOpen}
        ref={ref}
      >
        <Avatar
          alt="User"
          className={classes.avatar}
          src={account.user.avatar}
        />
        <Hidden smDown>
          <Typography
            variant="h6"
            color="inherit"
          >
            {`${account.user.firstName} ${account.user.lastName}`}
          </Typography>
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
  const { instance, inProgress } = useMsal();

  const handleLogout = async () => {
    setOpen(false);
    await performLocalMsalLogout({
      instance,
      account,
      interactionStatus: inProgress,
      enqueueSnackbar
    });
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
        onClick={() => setOpen(true)}
        ref={ref}
      >
        <Avatar alt="Microsoft account" className={classes.avatar} />
        <Hidden smDown>
          <Typography variant="h6" color="inherit">
            {account.name || account.username || 'Microsoft account'}
          </Typography>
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
        <MenuItem onClick={handleLogout}>Logout</MenuItem>
      </Menu>
    </>
  );
}

function Account() {
  return localMsalAuthEnabled ? <LocalMsalAccount /> : <LegacyAccount />;
}

export default Account;
