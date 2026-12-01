import React, {
  useState,
  useEffect,
  useCallback,
  useRef
} from 'react';
import PropTypes from 'prop-types';
import { useParams, useHistory } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  Container,
  Divider,
  Dialog,
  DialogContent,
  DialogTitle,
  Grid,
  Hidden,
  IconButton,
  Table,
  TableContainer,
  TableBody,
  TableCell,
  TableRow,
  Typography,
  makeStyles,
  useMediaQuery
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import {
  ArrowLeft as BackIcon,
  FileText as PdfIcon,
  Eye as ViewIcon,
  User as UserIcon,
  X as CloseIcon
} from 'react-feather';
import Page from 'src/components/Page';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import {
  getDriverByCode,
  getDriverProfileImage,
  getDriverHealthCheckDocument,
  buildFullName
} from 'src/services/driverService';
import { exportSingleDriverPdf } from 'src/utils/exportDriverPdf';
import { evaluateLicense, ExpiryBadge } from 'src/utils/expiryDate';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    minHeight: '100%',
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3)
  },
  avatar: {
    width: 64,
    height: 64,
    backgroundColor: theme.palette.primary.main
  },
  pdfButton: {
    [theme.breakpoints.down('sm')]: {
      width: '100%'
    }
  },
  fieldLabel: {
    fontWeight: 600,
    width: '38%',
    color: theme.palette.text.secondary,
    [theme.breakpoints.down('xs')]: {
      display: 'block',
      width: '100%',
      paddingBottom: 0,
      borderBottom: 0
    }
  },
  detailValue: {
    [theme.breakpoints.down('xs')]: {
      display: 'block',
      width: '100%',
      paddingTop: theme.spacing(0.5),
      paddingLeft: theme.spacing(2),
      borderTop: 0
    }
  },
  vehicleTable: {
    minWidth: 520
  },
  vehicleCard: {
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    overflow: 'hidden',
    marginBottom: theme.spacing(1.5)
  },
  vehicleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing(1.25, 1.5),
    '&:nth-child(even)': {
      backgroundColor: theme.palette.action.hover
    }
  },
  vehicleLabel: {
    color: theme.palette.text.secondary,
    paddingRight: theme.spacing(1)
  },
  vehicleValue: {
    textAlign: 'right',
    overflowWrap: 'anywhere'
  },
  profileImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center top'
  },
  documentFrame: {
    display: 'block',
    width: '100%',
    maxWidth: '100%',
    height: '75vh',
    minHeight: 320,
    border: 0
  },
  documentPaper: {
    '&.MuiDialog-paperWidthLg': {
      maxHeight: 'calc(100% - 48px)',
      [theme.breakpoints.down('sm')]: {
        maxWidth: 'calc(100% - 32px)'
      },
      [theme.breakpoints.down('xs')]: {
        width: '100%',
        maxWidth: '100%',
        height: '100%',
        maxHeight: '100%',
        margin: 0,
        borderRadius: 0
      }
    }
  },
  documentContent: {
    minWidth: 0,
    overflowX: 'hidden',
    [theme.breakpoints.down('xs')]: {
      padding: theme.spacing(1.5)
    }
  },
  mobileDocumentFrame: {
    [theme.breakpoints.down('xs')]: {
      height: 'calc(100vh - 112px)',
      minHeight: 0
    }
  }
}));

function InfoRow({ label, value }) {
  const classes = useStyles();
  return (
    <TableRow>
      <TableCell className={classes.fieldLabel}>{label}</TableCell>
      <TableCell className={classes.detailValue}>{value || '-'}</TableCell>
    </TableRow>
  );
}

InfoRow.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.node
};

function DriverDetailView() {
  const classes = useStyles();
  const history = useHistory();
  const isMountedRef = useIsMountedRef();
  const { code } = useParams();
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down('xs'));

  const [driver, setDriver] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [imageState, setImageState] = useState({ code: '', url: '', loading: false });
  const [documentState, setDocumentState] = useState({ url: '', loading: false, error: '' });
  const [documentAvailable, setDocumentAvailable] = useState(null);
  const documentRequestCode = useRef('');
  const activeCode = useRef(code);
  activeCode.current = code;

  const loadDriverDetail = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    setErrorMessage('');

    try {
      const data = await getDriverByCode(code);
      if (isMountedRef.current) {
        setDriver(data);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setErrorMessage(err.message || 'ไม่สามารถดึงรายละเอียดพนักงานขับรถได้');
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [code, isMountedRef]);

  useEffect(() => {
    loadDriverDetail();
  }, [loadDriverDetail]);

  useEffect(() => {
    let cancelled = false;
    let imageUrl = '';
    setImageState({ code, url: '', loading: true });
    setDocumentState({ url: '', loading: false, error: '' });
    setDocumentAvailable(null);
    documentRequestCode.current = '';
    getDriverProfileImage(code).then((blob) => {
      if (cancelled) return;
      imageUrl = URL.createObjectURL(blob);
      setImageState({ code, url: imageUrl, loading: false });
    }).catch(() => {
      if (!cancelled) setImageState({ code, url: '', loading: false });
    });
    return () => {
      cancelled = true;
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [code]);

  useEffect(() => () => {
    if (documentState.url) URL.revokeObjectURL(documentState.url);
  }, [documentState.url]);

  const handleHealthDocument = async () => {
    if (documentRequestCode.current === code || !code) return;
    documentRequestCode.current = code;
    setDocumentState({ url: '', loading: true, error: '' });
    const requestedCode = code;
    try {
      const blob = await getDriverHealthCheckDocument(requestedCode);
      if (activeCode.current !== requestedCode) return;
      setDocumentAvailable(true);
      setDocumentState({ url: URL.createObjectURL(blob), loading: false, error: '' });
    } catch (error) {
      if (activeCode.current !== requestedCode) return;
      const statusCode = error.response ? error.response.status : error.status;
      if (statusCode === 404) {
        setDocumentAvailable(false);
        setDocumentState({ url: '', loading: false, error: '' });
        return;
      }
      let message = 'ไม่สามารถเชื่อมต่อบริการเอกสารได้';
      if (statusCode === 401 || statusCode === 403) {
        message = 'ไม่มีสิทธิ์เข้าถึงเอกสารนี้';
      } else if (statusCode === 404) {
        message = 'ไม่พบเอกสารตรวจสุขภาพ';
      } else if (statusCode === 503) {
        message = 'บริการเอกสารยังไม่พร้อมใช้งาน';
      }
      setDocumentState({ url: '', loading: false, error: message });
    } finally {
      if (documentRequestCode.current === requestedCode) documentRequestCode.current = '';
    }
  };

  const closeHealthDocument = () => {
    setDocumentState({ url: '', loading: false, error: '' });
  };

  const handleBack = () => {
    history.push('/app/safety/drivers');
  };

  if (loading) {
    return (
      <Page className={classes.root} title="รายละเอียดพนักงานขับรถ">
        <Container maxWidth="lg">
          <Box display="flex" justifyContent="center" py={8}>
            <CircularProgress />
          </Box>
        </Container>
      </Page>
    );
  }

  if (errorMessage || !driver) {
    return (
      <Page className={classes.root} title="รายละเอียดพนักงานขับรถ">
        <Container maxWidth="lg">
          <Button
            startIcon={<BackIcon size={16} />}
            onClick={handleBack}
            style={{ marginBottom: 16 }}
          >
            กลับหน้ารายชื่อ
          </Button>
          <Alert severity="error">
            {errorMessage || 'ไม่พบข้อมูลพนักงานขับรถ'}
          </Alert>
        </Container>
      </Page>
    );
  }

  const fullNameTh = driver.FULL_NAME || buildFullName(driver);
  const licenseStatus = evaluateLicense(driver.DRIVER_LC_EXP);
  const vehicles = Array.isArray(driver.vehicles) ? driver.vehicles : [];

  return (
    <Page
      className={classes.root}
      title={`รายละเอียดพนักงานขับรถ - ${fullNameTh}`}
    >
      <Container maxWidth="lg">
        {/* Header Bar */}
        <Grid container justify="space-between" alignItems="center" spacing={2}>
          <Grid item xs={12} md={8}>
            <Button
              startIcon={<BackIcon size={16} />}
              onClick={handleBack}
              style={{ marginBottom: 8 }}
            >
              กลับไปทะเบียนรายชื่อ
            </Button>
            <Box display="flex" alignItems="center">
              <Avatar
                className={classes.avatar}
                src={imageState.code === code ? imageState.url : ''}
                imgProps={{ className: classes.profileImage }}
              >
                {imageState.loading && imageState.code === code
                  ? <CircularProgress size={24} />
                  : <UserIcon size={32} />}
              </Avatar>
              <Box ml={2}>
                <Typography variant="h3" color="textPrimary">
                  {fullNameTh}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  รหัสพนักงาน:
                  {' '}
                  <strong>{driver.EMPLOYEE_CODE}</strong>
                  {' '}
                  |
                  ตำแหน่ง:
                  {' '}
                  <strong>{driver.POSIT || '-'}</strong>
                </Typography>
              </Box>
            </Box>
          </Grid>

          <Grid item xs={12} md="auto">
            <Button
              className={classes.pdfButton}
              variant="contained"
              color="primary"
              size="large"
              startIcon={<PdfIcon size={18} />}
              onClick={() => exportSingleDriverPdf(driver)}
            >
              ส่งออก PDF รายคน
            </Button>
          </Grid>
        </Grid>

        {/* Content Cards */}
        <Box mt={3}>
          <Grid container spacing={3}>
            {/* 1. ข้อมูลส่วนตัวและสังกัด */}
            <Grid item xs={12}>
              <Card>
                <CardHeader title="1. ข้อมูลส่วนบุคคลและการจ้างงาน" />
                <Divider />
                <CardContent>
                  <Table size="small">
                    <TableBody>
                      <InfoRow
                        label="รหัสพนักงาน"
                        value={driver.EMPLOYEE_CODE}
                      />
                      <InfoRow label="ชื่อ-นามสกุล (ไทย)" value={fullNameTh} />
                      <InfoRow
                        label="ประเภทพนักงาน"
                        value={driver.EMPLOYEE_TYPE}
                      />
                      <InfoRow label="ตำแหน่ง (POSIT)" value={driver.POSIT} />
                      <InfoRow
                        label="ชื่อลูกค้า (เต็ม)"
                        value={driver.CUSTOMER_FULL_NAME}
                      />
                      <InfoRow
                        label="ชื่อลูกค้า (ย่อ)"
                        value={driver.CUSTOMER_SHORT_NAME}
                      />
                      <InfoRow
                        label="รหัสลูกค้า"
                        value={driver.M_CUSTOMER}
                      />
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </Grid>

            {/* 2. ใบขับขี่ สุขภาพ และเอกสารสำคัญ */}
            <Grid item xs={12} md={6}>
              <Card>
                <CardHeader title="2. ข้อมูลใบอนุญาตขับขี่" />
                <Divider />
                <CardContent>
                  <Table size="small">
                    <TableBody>
                      <InfoRow
                        label="เลขที่ใบอนุญาตขับขี่"
                        value={driver.DRIVER_LC_NO}
                      />
                      <InfoRow
                        label="ประเภทใบขับขี่"
                        value={driver.DRIVER_LC_TYPE}
                      />
                      <InfoRow
                        label="วันหมดอายุใบขับขี่"
                        value={<ExpiryBadge status={licenseStatus} />}
                      />
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={6}>
              <Card>
                <CardHeader title="3. ข้อมูลสุขภาพและเอกสารตรวจสุขภาพ" />
                <Divider />
                <CardContent>
                  <Table size="small">
                    <TableBody>
                      <InfoRow
                        label="วันที่ตรวจสุขภาพล่าสุด"
                        value={driver.HEALTHCHECKUP_DATE}
                      />
                      <InfoRow
                        label="เอกสารตรวจสุขภาพ"
                        value={documentAvailable === false
                          ? '-'
                          : (
                            <Button
                              aria-label="View health-check document"
                              title="ดูเอกสารตรวจสุขภาพ"
                              color="primary"
                              size="small"
                              startIcon={<ViewIcon size={18} />}
                              onClick={handleHealthDocument}
                              disabled={documentState.loading}
                            >
                              {documentState.loading
                                ? <CircularProgress size={16} />
                                : 'ดูเอกสาร'}
                            </Button>
                          )}
                      />
                    </TableBody>
                  </Table>
                  {documentState.error && (
                    <Alert severity="warning">{documentState.error}</Alert>
                  )}
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12}>
              <Card>
                <CardHeader title="ยานพาหนะที่เชื่อมโยง" />
                <Divider />
                <CardContent>
                  {vehicles.length === 0 ? (
                    <Typography variant="body2" color="textSecondary">
                      ไม่มีข้อมูลยานพาหนะที่เชื่อมโยงในระบบ
                    </Typography>
                  ) : (
                    <>
                      <Hidden smDown>
                        <TableContainer>
                          <Table size="small" className={classes.vehicleTable}>
                            <TableBody>
                              <TableRow>
                                <TableCell><strong>รหัสรถ</strong></TableCell>
                                <TableCell><strong>ทะเบียน</strong></TableCell>
                                <TableCell><strong>จังหวัด</strong></TableCell>
                                <TableCell><strong>ประเภทรถ</strong></TableCell>
                              </TableRow>
                              {vehicles.map((vehicle, index) => (
                                <TableRow key={vehicle.VH_CODE || vehicle.VH_REGIS_PLATE || index}>
                                  <TableCell>{vehicle.VH_CODE || '-'}</TableCell>
                                  <TableCell>{vehicle.VH_REGIS_PLATE || '-'}</TableCell>
                                  <TableCell>{vehicle.VH_REGIS_PROVINCE || '-'}</TableCell>
                                  <TableCell>{vehicle.VH_TYPE || '-'}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </Hidden>
                      <Hidden mdUp>
                        {vehicles.map((vehicle, index) => (
                          <Box
                            className={classes.vehicleCard}
                            key={vehicle.VH_CODE || vehicle.VH_REGIS_PLATE || index}
                          >
                            {[
                              ['รหัสรถ', vehicle.VH_CODE],
                              ['ทะเบียนรถ', vehicle.VH_REGIS_PLATE],
                              ['จังหวัด', vehicle.VH_REGIS_PROVINCE],
                              ['ประเภทรถ', vehicle.VH_TYPE]
                            ].map(([label, value]) => (
                              <Box className={classes.vehicleRow} key={label}>
                                <Typography className={classes.vehicleLabel} variant="body2">{label}</Typography>
                                <Typography className={classes.vehicleValue} variant="body2">{value || '-'}</Typography>
                              </Box>
                            ))}
                          </Box>
                        ))}
                      </Hidden>
                    </>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
        <Box mt={3}>
          <Typography variant="caption" color="textSecondary">
            อัปเดตข้อมูลล่าสุด:
            {' '}
            {driver.UDATE || '-'}
          </Typography>
        </Box>
        <Dialog
          open={Boolean(documentState.url)}
          onClose={closeHealthDocument}
          disablePortal
          fullScreen={isMobile}
          fullWidth
          maxWidth="lg"
          scroll="paper"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0
          }}
          PaperProps={{
            className: classes.documentPaper
          }}
          BackdropProps={{
            style: { position: 'absolute' }
          }}
          aria-labelledby="health-document-dialog-title"
        >
          <DialogTitle id="health-document-dialog-title">
            <Box display="flex" alignItems="center" justifyContent="space-between">
              <span>เอกสารตรวจสุขภาพ</span>
              <IconButton
                aria-label="Close PDF viewer"
                onClick={closeHealthDocument}
                size="small"
              >
                <CloseIcon size={20} />
              </IconButton>
            </Box>
          </DialogTitle>
          <DialogContent className={classes.documentContent} dividers>
            {documentState.url && (
              <iframe
                className={`${classes.documentFrame} ${classes.mobileDocumentFrame}`}
                src={documentState.url}
                title="เอกสารตรวจสุขภาพ"
              />
            )}
          </DialogContent>
        </Dialog>
      </Container>
    </Page>
  );
}

export default DriverDetailView;
