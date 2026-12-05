import React, { useState } from 'react';
import clsx from 'clsx';
import PropTypes from 'prop-types';
import { useDispatch } from 'react-redux';
import { useHistory } from 'react-router';
import {
  Box,
  Button,
  CircularProgress,
  Divider,
  FormHelperText,
  makeStyles
} from '@material-ui/core';
import { useIsAuthenticated, useMsal } from '@azure/msal-react';
import MicrosoftIcon from 'src/components/MicrosoftIcon';
import { msalConfigured } from 'src/auth/msalConfig';
import {
  developmentAuthEnabled,
  localMsalAuthEnabled,
  productionErpAuthEnabled
} from 'src/auth/developmentAuth';
import { developmentLogin } from 'src/actions/accountActions';
import useLocalMsalAccount from 'src/auth/useLocalMsalAccount';
import { beginAccountProfileReauthentication } from 'src/services/localAccountProfileService';
import { IS_DEVELOPMENT } from 'src/config';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';

const useStyles = makeStyles((theme) => ({
  root: {},
  buttonIcon: {
    marginRight: theme.spacing(1)
  },
  progress: {
    color: theme.palette.common.white,
    marginRight: theme.spacing(1)
  },
  helper: {
    textAlign: 'center'
  }
}));

function LocalMsalAccountPicker({ onAccountSelected }) {
  const classes = useStyles();
  const { accounts, status, selectAccount } = useLocalMsalAccount();

  if (status !== 'ambiguous') {
    return null;
  }

  return (
    <Box mt={2}>
      <FormHelperText className={classes.helper}>
        Select the Microsoft account to use for this local session.
      </FormHelperText>
      {accounts.map((account) => (
        <Button
          key={`${account.homeAccountId}:${account.tenantId}`}
          fullWidth
          onClick={() => {
            if (selectAccount(account)) {
              onAccountSelected();
            }
          }}
        >
          {account.name || account.username || 'Microsoft account'}
        </Button>
      ))}
    </Box>
  );
}

LocalMsalAccountPicker.propTypes = {
  onAccountSelected: PropTypes.func.isRequired
};

function MicrosoftLoginButton({ buttonClassName, buttonLabel, endIcon }) {
  const classes = useStyles();
  const { instance, inProgress } = useMsal();
  const isAuthenticated = useIsAuthenticated();
  const erpAuth = useStandaloneErpAuth();
  const [error, setError] = useState('');
  const isLoading = inProgress !== 'none'
    || (productionErpAuthEnabled && ['authenticating', 'logging-out'].includes(erpAuth.status));

  const handleLogin = async () => {
    if (isLoading) {
      return;
    }

    setError('');

    try {
      if (productionErpAuthEnabled) {
        await erpAuth.startLogin();
      } else if (localMsalAuthEnabled) {
        await beginAccountProfileReauthentication(instance);
      } else {
        await instance.loginRedirect({ scopes: ['openid', 'profile', 'email'] });
      }
    } catch (loginError) {
      window.sessionStorage.removeItem('safeop.local-profile.pending-nonce');
      if (localMsalAuthEnabled && IS_DEVELOPMENT) {
        // eslint-disable-next-line no-console
        console.error('[SAFE-OP] Microsoft sign-in failed', {
          stage: loginError.stage || 'msal_login_redirect',
          httpStatus: loginError.httpStatus || null,
          errorCode: loginError.errorCode || 'MSAL_REDIRECT_ERROR'
        });
      }
      if (!productionErpAuthEnabled) {
        setError('ไม่สามารถเริ่มการเข้าสู่ระบบ Microsoft ได้ กรุณาลองอีกครั้งหรือติดต่อผู้ดูแลระบบ');
      }
    }
  };

  return (
    <>
      <Button
        className={buttonClassName}
        color="primary"
        disabled={isLoading}
        fullWidth
        size="large"
        variant="contained"
        endIcon={endIcon}
        onClick={handleLogin}
      >
        {isLoading ? (
          <CircularProgress className={classes.progress} size={20} />
        ) : (
          <MicrosoftIcon className={classes.buttonIcon} />
        )}
        {isLoading ? 'กำลังดำเนินการ...' : buttonLabel}
      </Button>
      {localMsalAuthEnabled && (
        <LocalMsalAccountPicker onAccountSelected={handleLogin} />
      )}
      {!localMsalAuthEnabled && !productionErpAuthEnabled && isAuthenticated && (
        <FormHelperText className={classes.helper}>
          ลงชื่อเข้าใช้ Microsoft สำเร็จแล้ว การเชื่อมต่อบัญชี SAFE-OP ยังไม่พร้อมใช้งาน
        </FormHelperText>
      )}
      {(productionErpAuthEnabled && erpAuth.error) && (
        <FormHelperText className={classes.helper} error>
          {erpAuth.error}
        </FormHelperText>
      )}
      {error && (
        <FormHelperText className={classes.helper} error>
          {error}
        </FormHelperText>
      )}
    </>
  );
}

MicrosoftLoginButton.propTypes = {
  buttonClassName: PropTypes.string,
  buttonLabel: PropTypes.string,
  endIcon: PropTypes.node,
};

MicrosoftLoginButton.defaultProps = {
  buttonClassName: undefined,
  buttonLabel: 'Sign in with Microsoft',
  endIcon: null
};

function LoginForm({
  className, buttonClassName, buttonLabel, endIcon, ...rest
}) {
  const classes = useStyles();
  const dispatch = useDispatch();
  const history = useHistory();

  const handleDevelopmentLogin = () => {
    if (!developmentAuthEnabled) {
      return;
    }

    dispatch(developmentLogin());
    history.push('/app');
  };

  return (
    <Box className={clsx(classes.root, className)} {...rest}>
      {msalConfigured ? (
        <MicrosoftLoginButton
          buttonClassName={buttonClassName}
          buttonLabel={buttonLabel}
          endIcon={endIcon}
        />
      ) : (
        <FormHelperText className={classes.helper} error>
          ยังไม่ได้ตั้งค่า Microsoft App Registration กรุณาติดต่อผู้ดูแลระบบ
        </FormHelperText>
      )}
      {developmentAuthEnabled && (
        <>
          <Box display="flex" alignItems="center" mt={2} mb={2}>
            <Divider style={{ flex: 1 }} />
            <FormHelperText style={{ margin: '0 12px' }}>LOCAL DEVELOPMENT</FormHelperText>
            <Divider style={{ flex: 1 }} />
          </Box>
          <Button
            color="default"
            fullWidth
            size="large"
            variant="outlined"
            onClick={handleDevelopmentLogin}
          >
            เข้าใช้งานโหมดพัฒนา (Development Mode)
          </Button>
        </>
      )}
    </Box>
  );
}

LoginForm.propTypes = {
  buttonClassName: PropTypes.string,
  buttonLabel: PropTypes.string,
  className: PropTypes.string,
  endIcon: PropTypes.node
};

LoginForm.defaultProps = {
  buttonClassName: undefined,
  buttonLabel: 'Sign in with Microsoft',
  className: undefined,
  endIcon: null
};

export default LoginForm;
