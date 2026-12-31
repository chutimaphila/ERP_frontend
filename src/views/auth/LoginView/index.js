import React, { useEffect } from 'react';
import {
  Box,
  Card,
  Container,
  Divider,
  Typography,
  makeStyles
} from '@material-ui/core';
import LockOutlinedIcon from '@material-ui/icons/LockOutlined';
import ArrowForwardIcon from '@material-ui/icons/ArrowForward';
import { forgetSessionState } from 'src/hooks/useSessionState';
import Page from 'src/components/Page';
import Logo from 'src/components/Logo';
import LoginForm from './LoginForm';

const companies = [
  {
    name: 'บริษัท กุ้งพัฒนา ทรานสปอร์ต จำกัด',
    address:
      '254 ถนนบางแสนล่าง ตำบลแสนสุข อำเภอเมือง ชลบุรี จังหวัดชลบุรี 20130',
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
    background: 'radial-gradient(circle at 12% 50%, #e8f2f6 0, #f4f6f8 45%, #edf1f5 100%)',
    color: theme.palette.text.primary,
    padding: theme.spacing(0, 0, 1)
  },
  shell: {
    flex: '1 0 auto',
    display: 'flex',
    alignItems: 'center',
    padding: theme.spacing(4, 0, 3)
  },
  card: {
    width: '100%',
    maxWidth: 1120,
    margin: '0 auto',
    overflow: 'hidden',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gridTemplateAreas: '"info login"',
    minHeight: 610,
    borderRadius: 26,
    border: `1px solid ${theme.palette.divider}`,
    boxShadow: theme.shadows[12],
    [theme.breakpoints.down('sm')]: {
      gridTemplateColumns: '1fr',
      gridTemplateAreas: '"login" "info"',
      maxWidth: 560
    }
  },
  infoPanel: {
    gridArea: 'info',
    padding: theme.spacing(4.5),
    color: '#fff',
    background:
      'linear-gradient(145deg, #25213f 0%, #245776 52%, #40b5c7 100%)',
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
    margin: theme.spacing(2, 0)
  },
  companiesHeading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing(1.5),
    fontWeight: 700,
    letterSpacing: 0.3
  },
  companyCount: {
    borderRadius: 16,
    padding: theme.spacing(0.4, 1.25),
    backgroundColor: 'rgba(255,255,255,0.16)',
    color: '#71d5e5',
    fontWeight: 700
  },
  companyCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    padding: theme.spacing(1.75, 2),
    marginBottom: theme.spacing(1.25),
    borderRadius: 15,
    border: '1px solid rgba(180,220,240,0.25)',
    backgroundColor: 'rgba(10,30,52,0.62)',
    boxShadow: '0 8px 18px rgba(4, 22, 37, 0.14)'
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
    display: 'inline-block',
    marginTop: theme.spacing(1),
    padding: theme.spacing(0.5, 1),
    borderRadius: 8,
    backgroundColor: 'rgba(5,18,33,0.72)',
    fontWeight: 700
  },
  loginPanel: {
    gridArea: 'login',
    padding: theme.spacing(6, 7),
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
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
  policyDivider: {
    margin: theme.spacing(3, 0),
    color: theme.palette.text.secondary
  },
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
  policyIcon: {
    color: theme.palette.primary.main,
    marginRight: theme.spacing(1.5)
  },
  footer: {
    padding: theme.spacing(1.5, 1),
    textAlign: 'center',
    color: theme.palette.text.secondary,
    fontSize: 13
  }
}));

function LoginView() {
  // signing out does not reload the page, so the filters are dropped here
  useEffect(forgetSessionState, []);
  const classes = useStyles();

  return (
    <Page className={classes.page} title="Sign in | ERP">
      <Box className={classes.shell}>
        <Container maxWidth="lg">
          <Card className={classes.card} elevation={0}>
            <Box className={classes.infoPanel}>
              <Typography className={classes.systemLabel} variant="caption">
                K-PATT GROUP SYSTEM
              </Typography>
              <Typography className={classes.infoTitle} variant="h3">
                ERP Enterprise
              </Typography>
              <Typography className={classes.infoSubtitle} variant="body2">
                ระบบบริหารจัดการทรัพยากรองค์กร
              </Typography>
              <Divider className={classes.companyDivider} />
              <Box className={classes.companiesHeading}>
                <Typography variant="caption">
                  บริษัทในเครือ (AFFILIATED COMPANIES)
                </Typography>
                <Typography className={classes.companyCount} variant="caption">
                  3 นิติบุคคล
                </Typography>
              </Box>
              {companies.map((company) => (
                <Box className={classes.companyCard} key={company.taxId}>
                  <Typography className={classes.companyName} variant="body2">
                    {company.name}
                  </Typography>
                  <Typography
                    className={classes.companyAddress}
                    variant="caption"
                  >
                    {company.address}
                  </Typography>
                  <Typography className={classes.taxId} variant="caption">
                    เลขประจำตัวผู้เสียภาษี
                    {' '}
                    {company.taxId}
                  </Typography>
                </Box>
              ))}
            </Box>

            <Box className={classes.loginPanel}>
              <Logo className={classes.logo} />
              <Typography className={classes.authLabel} variant="body2">
                <LockOutlinedIcon className={classes.authIcon} />
                Single Sign-On Authentication
              </Typography>
              <Typography className={classes.loginTitle} variant="h4">
                Sign in
              </Typography>
              <Typography className={classes.loginSubtitle} variant="body1">
                เข้าสู่ระบบ ERP ด้วยบัญชี Microsoft 365 ขององค์กร
              </Typography>
              <Box mt={3}>
                <LoginForm
                  buttonClassName={classes.loginButton}
                  buttonLabel="Sign in with Microsoft 365"
                  endIcon={<ArrowForwardIcon />}
                />
              </Box>
              <Box
                display="flex"
                alignItems="center"
                className={classes.policyDivider}
              >
                <Divider style={{ flex: 1 }} />
                <Typography className={classes.policyTitle}>
                  CORPORATE POLICY
                </Typography>
                <Divider style={{ flex: 1 }} />
              </Box>
              <Box className={classes.policy}>
                <LockOutlinedIcon className={classes.policyIcon} />
                <Typography variant="caption">
                  สงวนสิทธิ์เฉพาะบุคลากรในเครือ K-PATT Group โปรดใช้บัญชีองค์กร
                  {' '}
                  <strong>(@khungpattana.com)</strong>
                  {' '}
                  เพื่อยืนยันตัวตน
                </Typography>
              </Box>
            </Box>
          </Card>
        </Container>
      </Box>

      <Container maxWidth="lg">
        <Typography className={classes.footer} component="footer">
          © 2026 K-PATT Group ERP
        </Typography>
      </Container>
    </Page>
  );
}

export default LoginView;
