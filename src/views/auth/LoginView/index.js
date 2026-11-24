import React from 'react';
import {
  Box,
  Button,
  Card,
  Container,
  Divider,
  Typography,
  makeStyles
} from '@material-ui/core';
import Brightness4Icon from '@material-ui/icons/Brightness4';
import Brightness7Icon from '@material-ui/icons/Brightness7';
import BusinessIcon from '@material-ui/icons/Business';
import LockOutlinedIcon from '@material-ui/icons/LockOutlined';
import ArrowForwardIcon from '@material-ui/icons/ArrowForward';
import Page from 'src/components/Page';
import Logo from 'src/components/Logo';
import useSettings from 'src/hooks/useSettings';
import { THEMES } from 'src/constants';
import LoginForm from './LoginForm';

const companies = [
  {
    name: 'บริษัท กุ้งพัฒนา ทรานสปอร์ต จำกัด',
    address: '254 ถนนบางแสนล่าง ตำบลแสนสุข อำเภอเมือง ชลบุรี จังหวัดชลบุรี 20130',
    taxId: '0205556035227'
  },
  {
    name: 'บริษัท กุ้งพัฒนา โลจิสติกส์ จำกัด',
    address: '254/1 ถนนบางแสนล่าง ตำบลแสนสุข อำเภอเมือง จังหวัดชลบุรี 20130',
    taxId: '0205553010819'
  },
  {
    name: 'บริษัท เค-พลัส บัสแอนด์บอดี้ จำกัด',
    address: '21/5 หมู่ที่ 6 ตำบลห้วยกะปิ อำเภอเมืองชลบุรี จังหวัดชลบุรี 20000',
    taxId: '0205562035462'
  }
];

const useStyles = makeStyles((theme) => ({
  page: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: theme.palette.type === 'dark'
      ? 'radial-gradient(circle at 12% 50%, #1d3045 0, #141625 42%, #10121d 100%)'
      : 'radial-gradient(circle at 12% 50%, #e8f2f6 0, #f4f6f8 45%, #edf1f5 100%)',
    color: theme.palette.text.primary,
    padding: theme.spacing(2, 0)
  },
  header: {
    minHeight: 54,
    marginBottom: theme.spacing(3),
    padding: theme.spacing(0, 1)
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    color: theme.palette.text.secondary,
    fontSize: 14,
    fontWeight: 700,
    letterSpacing: 0.7
  },
  brandDot: {
    height: 12,
    width: 12,
    borderRadius: '50%',
    marginRight: theme.spacing(1.5),
    backgroundColor: theme.palette.secondary.main
  },
  modeButton: {
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    boxShadow: theme.shadows[1],
    color: theme.palette.text.primary,
    padding: theme.spacing(1, 2),
    '&:hover': { backgroundColor: theme.palette.action.hover }
  },
  shell: {
    flex: '1 0 auto',
    display: 'flex',
    alignItems: 'center',
    paddingBottom: theme.spacing(2)
  },
  card: {
    width: '100%',
    maxWidth: 1120,
    margin: '0 auto',
    overflow: 'hidden',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    borderRadius: 26,
    border: `1px solid ${theme.palette.divider}`,
    boxShadow: theme.shadows[12],
    [theme.breakpoints.down('sm')]: {
      gridTemplateColumns: '1fr',
      maxWidth: 560
    }
  },
  infoPanel: {
    padding: theme.spacing(5),
    color: '#fff',
    background: 'linear-gradient(145deg, #25213f 0%, #245776 52%, #40b5c7 100%)',
    [theme.breakpoints.down('sm')]: { padding: theme.spacing(4, 3) }
  },
  systemLabel: {
    display: 'inline-flex',
    borderRadius: 18,
    padding: theme.spacing(0.75, 1.5),
    marginBottom: theme.spacing(1.5),
    backgroundColor: 'rgba(255,255,255,0.15)',
    color: '#71d5e5',
    fontWeight: 700,
    letterSpacing: 0.8
  },
  infoTitle: {
    fontWeight: 700,
    marginBottom: theme.spacing(0.5)
  },
  infoSubtitle: {
    color: 'rgba(255,255,255,0.88)',
    lineHeight: 1.7
  },
  companyDivider: {
    backgroundColor: 'rgba(255,255,255,0.24)',
    margin: theme.spacing(2.5, 0)
  },
  companyCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: theme.spacing(1.5),
    padding: theme.spacing(1.75),
    marginBottom: theme.spacing(1.5),
    borderRadius: 15,
    border: '1px solid rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.10)'
  },
  companyIcon: {
    flex: '0 0 auto',
    height: 36,
    width: 36,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 10,
    color: '#67d0e1',
    backgroundColor: 'rgba(255,255,255,0.16)'
  },
  companyName: {
    fontWeight: 700,
    marginBottom: theme.spacing(0.5)
  },
  companyAddress: {
    color: 'rgba(255,255,255,0.88)',
    lineHeight: 1.6
  },
  taxId: {
    color: '#79d8e7',
    marginTop: theme.spacing(0.5)
  },
  loginPanel: {
    padding: theme.spacing(6, 7),
    backgroundColor: theme.palette.background.paper,
    [theme.breakpoints.down('sm')]: { padding: theme.spacing(5, 4) },
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(4, 3) }
  },
  logo: {
    width: 170,
    maxWidth: '60%',
    height: 68,
    objectFit: 'contain',
    objectPosition: 'left center',
    marginBottom: theme.spacing(2)
  },
  authLabel: {
    display: 'inline-flex',
    alignItems: 'center',
    borderRadius: 10,
    padding: theme.spacing(1, 1.5),
    color: theme.palette.primary.main,
    backgroundColor: theme.palette.action.hover,
    fontWeight: 700,
    marginBottom: theme.spacing(2)
  },
  authIcon: { marginRight: theme.spacing(1), fontSize: 18 },
  loginTitle: { fontWeight: 700, marginBottom: theme.spacing(0.5) },
  loginSubtitle: { color: theme.palette.text.secondary, lineHeight: 1.7 },
  loginButton: {
    minHeight: 58,
    justifyContent: 'space-between',
    padding: theme.spacing(1.5, 2),
    border: `1px solid ${theme.palette.divider}`,
    backgroundImage: 'none',
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    '&:hover': {
      backgroundImage: 'none',
      backgroundColor: theme.palette.action.hover
    }
  },
  policyDivider: { margin: theme.spacing(3, 0), color: theme.palette.text.secondary },
  policyTitle: {
    padding: theme.spacing(0, 1.5),
    color: theme.palette.text.secondary,
    fontSize: 12,
    letterSpacing: 0.7,
    whiteSpace: 'nowrap'
  },
  policy: {
    display: 'flex',
    alignItems: 'flex-start',
    padding: theme.spacing(2),
    borderRadius: 14,
    border: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.action.hover,
    color: theme.palette.text.secondary,
    lineHeight: 1.7
  },
  policyIcon: { color: theme.palette.primary.main, marginRight: theme.spacing(1.5) },
  footer: {
    padding: theme.spacing(1.5, 1),
    textAlign: 'center',
    color: theme.palette.text.secondary,
    fontSize: 13
  }
}));

function LoginView() {
  const classes = useStyles();
  const { settings, saveSettings } = useSettings();
  const isDark = settings.theme === THEMES.ONE_DARK;

  const toggleTheme = () => {
    saveSettings({ theme: isDark ? THEMES.LIGHT : THEMES.ONE_DARK });
  };

  return (
    <Page className={classes.page} title="Sign in | K-PATT Group System">
      <Container maxWidth="lg">
        <Box className={classes.header} display="flex" alignItems="center" justifyContent="space-between">
          <Box className={classes.brand}>
            <span className={classes.brandDot} />
            K-PATT CORPORATE SSO
          </Box>
          <Button className={classes.modeButton} startIcon={isDark ? <Brightness7Icon /> : <Brightness4Icon />} onClick={toggleTheme}>
            {isDark ? 'Light Mode' : 'Dark Mode'}
          </Button>
        </Box>
      </Container>

      <Box className={classes.shell}>
        <Container maxWidth="lg">
          <Card className={classes.card} elevation={0}>
            <Box className={classes.infoPanel}>
              <Typography className={classes.systemLabel} variant="caption">
                K-PATT GROUP SYSTEM
              </Typography>
              <Typography className={classes.infoTitle} variant="h3">ERP Enterprise</Typography>
              <Typography className={classes.infoSubtitle} variant="body2">
                ระบบบริหารจัดการทรัพยากรองค์กรและการเดินรถครบวงจร
              </Typography>
              <Divider className={classes.companyDivider} />
              {companies.map((company) => (
                <Box className={classes.companyCard} key={company.taxId}>
                  <Box className={classes.companyIcon}><BusinessIcon fontSize="small" /></Box>
                  <Box>
                    <Typography className={classes.companyName} variant="body2">{company.name}</Typography>
                    <Typography className={classes.companyAddress} variant="caption">{company.address}</Typography>
                    <Typography className={classes.taxId} variant="caption">
                      เลขประจำตัวผู้เสียภาษี {company.taxId}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>

            <Box className={classes.loginPanel}>
              <Logo className={classes.logo} />
              <Typography className={classes.authLabel} variant="body2">
                <LockOutlinedIcon className={classes.authIcon} />
                Single Sign-On Authentication
              </Typography>
              <Typography className={classes.loginTitle} variant="h4">Sign in</Typography>
              <Typography className={classes.loginSubtitle} variant="body1">
                เข้าสู่ระบบ ERP Enterprise ด้วยบัญชี Microsoft 365 ขององค์กร
              </Typography>
              <Box mt={3}>
                <LoginForm
                  buttonClassName={classes.loginButton}
                  buttonLabel="Sign in with Microsoft 365"
                  endIcon={<ArrowForwardIcon />}
                />
              </Box>
              <Box display="flex" alignItems="center" className={classes.policyDivider}>
                <Divider style={{ flex: 1 }} />
                <Typography className={classes.policyTitle}>CORPORATE POLICY</Typography>
                <Divider style={{ flex: 1 }} />
              </Box>
              <Box className={classes.policy}>
                <LockOutlinedIcon className={classes.policyIcon} />
                <Typography variant="caption">
                  สงวนสิทธิ์เฉพาะบุคลากรในเครือ K-PATT Group โปรดใช้บัญชีองค์กร
                  {' '}<strong>(@kpatt.co.th)</strong>{' '}เพื่อยืนยันตัวตน
                </Typography>
              </Box>
            </Box>
          </Card>
        </Container>
      </Box>

      <Container maxWidth="lg">
        <Typography className={classes.footer} component="footer">
          © {new Date().getFullYear()} K-PATT Group Enterprise System • Powered by Microsoft Entra ID &amp; Material-UI v4
        </Typography>
      </Container>
    </Page>
  );
}

export default LoginView;
