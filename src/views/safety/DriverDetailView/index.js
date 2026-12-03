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
import BusinessOutlinedIcon from '@material-ui/icons/BusinessOutlined';
import AssignmentIndOutlinedIcon from '@material-ui/icons/AssignmentIndOutlined';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import LocalHospitalOutlinedIcon from '@material-ui/icons/LocalHospitalOutlined';
import CreditCardOutlinedIcon from '@material-ui/icons/CreditCardOutlined';
import GavelOutlinedIcon from '@material-ui/icons/GavelOutlined';
import AirportShuttleOutlinedIcon from '@material-ui/icons/AirportShuttleOutlined';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import {
  ArrowLeft as BackIcon,
  Download as PdfIcon,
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
  getDriverEmployeeDocument,
  buildFullName
} from 'src/services/driverService';
import { exportSingleDriverPdf } from 'src/utils/exportDriverPdf';
import { evaluateLicense, ExpiryBadge } from 'src/utils/expiryDate';
import { parseToADDate } from 'src/utils/dateConverter';

const vehicleKeys = new WeakMap();
let nextVehicleKey = 0;

function getVehicleKey(vehicle) {
  if (!vehicleKeys.has(vehicle)) {
    nextVehicleKey += 1;
    vehicleKeys.set(vehicle, `vehicle-${nextVehicleKey}`);
  }
  return vehicleKeys.get(vehicle);
}

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    minHeight: '100%',
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3)
  },
  profileCard: {
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: `0 1px 3px ${theme.palette.action.disabledBackground}`
  },
  profileCardContent: {
    padding: theme.spacing(2.5),
    '&:last-child': { paddingBottom: theme.spacing(2.5) },
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  breadcrumb: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: theme.spacing(2.5),
    color: theme.palette.primary.main
  },
  breadcrumbButton: {
    color: theme.palette.primary.main,
    padding: theme.spacing(0.5),
    minWidth: 0
  },
  breadcrumbCurrent: {
    color: theme.palette.text.secondary,
    fontWeight: 400
  },
  sectionIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    color: theme.palette.primary.main,
    marginRight: theme.spacing(1)
  },
  profileHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(2),
    minWidth: 0,
    [theme.breakpoints.down('xs')]: {
      alignItems: 'flex-start',
      flexDirection: 'column'
    }
  },
  avatar: {
    width: 96,
    height: 96,
    flex: '0 0 auto',
    backgroundColor: theme.palette.primary.main,
    [theme.breakpoints.down('xs')]: {
      width: 96,
      height: 96
    }
  },
  profileImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center top'
  },
  profileName: {
    fontWeight: 700,
    overflowWrap: 'anywhere'
  },
  profileMeta: {
    overflowWrap: 'anywhere'
  },
  profileDetails: {
    minWidth: 0,
    flex: 1,
    marginLeft: theme.spacing(1),
    [theme.breakpoints.down('xs')]: {
      marginLeft: 0,
      marginTop: theme.spacing(1.5)
    }
  },
  pdfButton: {
    flex: '0 0 auto',
    minWidth: 130,
    minHeight: 52,
    borderRadius: 10,
    [theme.breakpoints.down('sm')]: {
      width: '100%',
      marginTop: theme.spacing(2)
    }
  },
  card: {
    borderRadius: 12,
    height: '100%'
  },
  infoField: {
    minWidth: 0,
    padding: theme.spacing(0.25, 0)
  },
  fieldLabel: {
    display: 'block',
    color: theme.palette.text.secondary,
    marginBottom: theme.spacing(0.5)
  },
  fieldValue: {
    overflowWrap: 'anywhere',
    wordBreak: 'break-word'
  },
  documentRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(2),
    padding: theme.spacing(1.5, 0),
    '&:not(:last-child)': {
      borderBottom: `1px solid ${theme.palette.divider}`
    },
    [theme.breakpoints.down('xs')]: {
      alignItems: 'flex-start',
      flexDirection: 'column'
    }
  },
  documentTitle: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0,
    overflowWrap: 'anywhere'
  },
  documentIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#E3F2FD',
    color: theme.palette.primary.main,
    marginRight: theme.spacing(1.5),
    flex: '0 0 auto'
  },
  documentDescription: {
    display: 'block',
    color: theme.palette.text.secondary
  },
  documentAction: {
    flex: '0 0 auto',
    [theme.breakpoints.down('xs')]: {
      width: '100%'
    }
  },
  vehicleTable: {
    minWidth: 560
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
    gap: theme.spacing(1),
    padding: theme.spacing(1.25, 1.5),
    '&:nth-child(even)': {
      backgroundColor: theme.palette.action.hover
    }
  },
  vehicleLabel: {
    color: theme.palette.text.secondary,
    flex: '0 0 35%',
    overflowWrap: 'anywhere'
  },
  vehicleValue: {
    textAlign: 'right',
    overflowWrap: 'anywhere',
    minWidth: 0
  },
  registrationPlate: {
    width: 136,
    maxWidth: '100%',
    boxSizing: 'border-box',
    border: `2px solid ${theme.palette.text.primary}`,
    borderRadius: 7,
    backgroundColor: '#fff',
    padding: theme.spacing(0.5, 0.75),
    textAlign: 'center',
    margin: '0 auto'
  },
  registrationPlateText: {
    color: theme.palette.text.primary,
    fontWeight: 600,
    lineHeight: 1.25,
    overflowWrap: 'anywhere'
  },
  registrationProvince: {
    color: theme.palette.primary.dark,
    fontSize: 11,
    lineHeight: 1.25,
    overflowWrap: 'anywhere'
  },
  documentFrame: {
    display: 'block',
    width: '100%',
    maxWidth: '100%',
    height: '75vh',
    minHeight: 320,
    border: 0
  },
  documentImage: {
    display: 'block',
    maxWidth: '100%',
    maxHeight: '75vh',
    height: 'auto',
    objectFit: 'contain',
    margin: '0 auto'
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

function InfoField({ label, value }) {
  const classes = useStyles();
  const hasValue = value !== null && value !== undefined && value !== '';
  return (
    <Grid item xs={12} sm={6}>
      <Box className={classes.infoField}>
        <Typography className={classes.fieldLabel} variant="body2">{label}</Typography>
        <Typography
          className={classes.fieldValue}
          variant="body1"
          color="textPrimary"
          component="div"
        >
          {hasValue ? value : '-'}
        </Typography>
      </Box>
    </Grid>
  );
}

InfoField.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.node
};

function formatEmploymentStartDate(value) {
  const rawDate = value === null || value === undefined ? '' : String(value).trim();
  if (!rawDate || rawDate.startsWith('0000-00-00')) return '-';
  const parsed = parseToADDate(value);
  if (!parsed) return String(value);
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const buddhistYear = parsed.getFullYear() + 543;
  return `${day}/${month}/${buddhistYear}`;
}

function DocumentRow({
  classes,
  title,
  icon,
  description,
  type,
  availability,
  loading,
  busy,
  error,
  onOpen,
  ariaLabel
}) {
  const unavailable = availability === false;
  return (
    <Box>
      <Box className={classes.documentRow}>
        <Box className={classes.documentTitle}>
          <span className={classes.documentIcon}>{icon}</span>
          <Box>
            <Typography variant="body1">{title}</Typography>
            {description && (
              <Typography className={classes.documentDescription} variant="body2">
                {description}
              </Typography>
            )}
            {unavailable && (
              <Typography variant="caption" color="textSecondary">
                ไม่มีเอกสารในระบบ
              </Typography>
            )}
          </Box>
        </Box>
        {unavailable ? (
          <Typography variant="body2" color="textSecondary">-</Typography>
        ) : (
          <Button
            className={classes.documentAction}
            aria-label={ariaLabel}
            title={`ดู${title}`}
            variant="outlined"
            color="primary"
            size="small"
            startIcon={loading ? <CircularProgress size={16} /> : <ViewIcon size={17} />}
            onClick={() => onOpen(type)}
            disabled={Boolean(loading || busy)}
          >
            {loading ? 'กำลังโหลดเอกสาร' : 'ดูเอกสาร'}
          </Button>
        )}
      </Box>
      {error && <Alert severity="warning">{error}</Alert>}
    </Box>
  );
}

DocumentRow.propTypes = {
  classes: PropTypes.object.isRequired,
  title: PropTypes.string.isRequired,
  icon: PropTypes.node.isRequired,
  description: PropTypes.string,
  type: PropTypes.string.isRequired,
  availability: PropTypes.bool,
  loading: PropTypes.bool,
  busy: PropTypes.bool,
  error: PropTypes.string,
  onOpen: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string.isRequired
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
  const [healthDocumentAvailable, setHealthDocumentAvailable] = useState(null);
  const [documentLoading, setDocumentLoading] = useState('');
  const [documentErrors, setDocumentErrors] = useState({});
  const [viewer, setViewer] = useState({ url: '', mimeType: '', title: '' });
  const documentRequest = useRef('');
  const viewerUrl = useRef('');
  const activeCode = useRef(code);
  activeCode.current = code;

  const loadDriverDetail = useCallback(async () => {
    if (!code) return;
    const requestedCode = code;
    setLoading(true);
    setDriver(null);
    setErrorMessage('');
    try {
      const data = await getDriverByCode(code);
      if (isMountedRef.current && activeCode.current === requestedCode) setDriver(data);
    } catch (err) {
      if (isMountedRef.current && activeCode.current === requestedCode) {
        setErrorMessage(err.message || 'ไม่สามารถดึงรายละเอียดพนักงานขับรถได้');
      }
    } finally {
      if (isMountedRef.current && activeCode.current === requestedCode) setLoading(false);
    }
  }, [code, isMountedRef]);

  useEffect(() => {
    loadDriverDetail();
  }, [loadDriverDetail]);

  useEffect(() => {
    let cancelled = false;
    let imageUrl = '';
    setImageState({ code, url: '', loading: true });
    setHealthDocumentAvailable(null);
    setDocumentErrors({});
    setDocumentLoading('');
    documentRequest.current = '';
    if (viewerUrl.current) {
      URL.revokeObjectURL(viewerUrl.current);
      viewerUrl.current = '';
    }
    setViewer({ url: '', mimeType: '', title: '' });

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
    if (viewerUrl.current) URL.revokeObjectURL(viewerUrl.current);
  }, []);

  const handleDocument = async (type) => {
    if (!code || documentRequest.current) return;
    const requestId = `${code}:${type}`;
    documentRequest.current = requestId;
    setDocumentLoading(type);
    setDocumentErrors((current) => ({ ...current, [type]: '' }));

    const documentConfig = {
      health: { title: 'ใบตรวจสุขภาพ' },
      drivinglicense: { title: 'ใบขับขี่' },
      criminalrecord: { title: 'ประวัติอาชญากรรม' }
    };
    try {
      const blob = type === 'health'
        ? await getDriverHealthCheckDocument(code)
        : await getDriverEmployeeDocument(driver.EMPLOYEE_CODE, type);
      if (activeCode.current !== code) return;
      const url = URL.createObjectURL(blob);
      viewerUrl.current = url;
      if (type === 'health') setHealthDocumentAvailable(true);
      setViewer({
        url,
        mimeType: String(blob.type || '').split(';')[0].toLowerCase(),
        title: documentConfig[type].title
      });
    } catch (error) {
      if (activeCode.current !== code) return;
      const statusCode = error.response ? error.response.status : error.status;
      if (type === 'health' && statusCode === 404) {
        setHealthDocumentAvailable(false);
      } else {
        let message = 'ไม่สามารถเชื่อมต่อบริการเอกสารได้';
        if (statusCode === 401 || statusCode === 403) {
          message = 'ไม่มีสิทธิ์เข้าถึงเอกสารนี้';
        } else if (statusCode === 503) {
          message = 'บริการเอกสารยังไม่พร้อมใช้งาน';
        } else if (statusCode === 404) {
          message = 'ไม่พบหรือไม่สามารถเรียกเอกสารได้';
        }
        setDocumentErrors((current) => ({ ...current, [type]: message }));
      }
    } finally {
      if (documentRequest.current === requestId) {
        documentRequest.current = '';
        if (activeCode.current === code) setDocumentLoading('');
      }
    }
  };

  const closeDocumentViewer = () => {
    if (viewerUrl.current) {
      URL.revokeObjectURL(viewerUrl.current);
      viewerUrl.current = '';
    }
    setViewer({ url: '', mimeType: '', title: '' });
  };

  const handleBack = () => history.push('/app/safety/drivers');

  if (loading) {
    return (
      <Page className={classes.root} title="รายละเอียดพนักงานขับรถ">
        <Container maxWidth="xl">
          <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box>
        </Container>
      </Page>
    );
  }

  if (errorMessage || !driver) {
    return (
      <Page className={classes.root} title="รายละเอียดพนักงานขับรถ">
        <Container maxWidth="xl">
          <Button
            startIcon={<BackIcon size={16} />}
            onClick={handleBack}
            style={{ marginBottom: 16 }}
          >
            กลับหน้ารายชื่อ
          </Button>
          <Alert severity="error">{errorMessage || 'ไม่พบข้อมูลพนักงานขับรถ'}</Alert>
        </Container>
      </Page>
    );
  }

  const fullNameTh = driver.FULL_NAME || buildFullName(driver);
  const licenseStatus = evaluateLicense(driver.DRIVER_LC_EXP);
  const vehicles = Array.isArray(driver.vehicles) ? driver.vehicles : [];
  const documentMetadata = driver.documents || {};
  const hasAdditionalCustomerName = Boolean(
    driver.CUSTOMER_SHORT_NAME
    && driver.CUSTOMER_FULL_NAME
    && driver.CUSTOMER_SHORT_NAME !== driver.CUSTOMER_FULL_NAME
  );
  const renderRegistrationPlate = (vehicle) => (
    <Box className={classes.registrationPlate}>
      <Typography className={classes.registrationPlateText} variant="body2" component="div">
        {vehicle.VH_REGIS_PLATE || '-'}
      </Typography>
      {vehicle.VH_REGIS_PROVINCE && (
        <Typography className={classes.registrationProvince} variant="caption" component="div">
          {vehicle.VH_REGIS_PROVINCE}
        </Typography>
      )}
    </Box>
  );
  const renderVehicleRows = () => vehicles.map((vehicle) => (
    <TableRow key={getVehicleKey(vehicle)}>
      <TableCell>{vehicle.VH_CODE || '-'}</TableCell>
      <TableCell align="center">{renderRegistrationPlate(vehicle)}</TableCell>
      <TableCell>{vehicle.VH_TYPE || '-'}</TableCell>
    </TableRow>
  ));

  return (
    <Page className={classes.root} title={`รายละเอียดพนักงานขับรถ - ${fullNameTh}`}>
      <Container maxWidth="xl">
        <Box className={classes.breadcrumb}>
          <Button
            className={classes.breadcrumbButton}
            startIcon={<BackIcon size={16} />}
            onClick={handleBack}
          >
            ทะเบียนพนักงานขับรถ
          </Button>
          <ChevronRightIcon fontSize="small" color="disabled" />
          <Typography className={classes.breadcrumbCurrent} variant="body2">
            รายละเอียดพนักงาน
          </Typography>
        </Box>
        <Card className={classes.profileCard}>
          <CardContent className={classes.profileCardContent}>
            <Grid container justify="space-between" alignItems="center" spacing={2}>
              <Grid item xs={12} md>
                <Box className={classes.profileHeader}>
                  <Avatar
                    className={classes.avatar}
                    src={imageState.code === code ? imageState.url : ''}
                    imgProps={{ className: classes.profileImage }}
                  >
                    {imageState.loading && imageState.code === code
                      ? <CircularProgress size={24} />
                      : <UserIcon size={36} />}
                  </Avatar>
                  <Box className={classes.profileDetails}>
                    <Typography variant="body1" color="textSecondary">
                      ข้อมูลพนักงานขับรถ
                    </Typography>
                    <Typography className={classes.profileName} variant="h4" color="textPrimary">
                      {fullNameTh}
                    </Typography>
                    <Typography
                      className={classes.profileMeta}
                      variant="body2"
                      color="textSecondary"
                    >
                      {driver.EMPLOYEE_CODE || '-'}
                      {' · '}
                      {driver.POSIT || '-'}
                      {' · '}
                      {driver.EMPLOYEE_TYPE || '-'}
                    </Typography>
                    {(driver.CUSTOMER_SHORT_NAME || driver.CUSTOMER_FULL_NAME) && (
                      <Box display="flex" alignItems="center" mt={0.75}>
                        <BusinessOutlinedIcon fontSize="small" color="primary" style={{ marginRight: 6 }} />
                        <Typography className={classes.profileMeta} variant="body2" color="textSecondary">
                          <strong>
                            {driver.CUSTOMER_SHORT_NAME || driver.CUSTOMER_FULL_NAME}
                          </strong>
                          {hasAdditionalCustomerName ? ` · ${driver.CUSTOMER_FULL_NAME}` : ''}
                        </Typography>
                      </Box>
                    )}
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
          </CardContent>
        </Card>

        <Box mt={3}>
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<BusinessOutlinedIcon color="primary" />}
                  title="ข้อมูลส่วนบุคคลและการจ้างงาน"
                />
                <Divider />
                <CardContent>
                  <Grid container spacing={1}>
                    <InfoField label="รหัสพนักงาน" value={driver.EMPLOYEE_CODE} />
                    <InfoField label="ชื่อ-นามสกุล (ไทย)" value={fullNameTh} />
                    <InfoField label="ประเภทพนักงาน" value={driver.EMPLOYEE_TYPE} />
                    <InfoField label="ตำแหน่ง (POSIT)" value={driver.POSIT} />
                    <InfoField label="ชื่อลูกค้า (เต็ม)" value={driver.CUSTOMER_FULL_NAME} />
                    <InfoField label="ชื่อลูกค้า (ย่อ)" value={driver.CUSTOMER_SHORT_NAME} />
                    <InfoField label="รหัสลูกค้า" value={driver.M_CUSTOMER} />
                    <InfoField
                      label="วันที่เริ่มงาน"
                      value={formatEmploymentStartDate(driver.REGISTOR)}
                    />
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<AssignmentIndOutlinedIcon color="primary" />}
                  title="ข้อมูลใบอนุญาตขับขี่"
                />
                <Divider />
                <CardContent>
                  <Grid container spacing={1}>
                    <InfoField label="เลขที่ใบอนุญาตขับขี่" value={driver.DRIVER_LC_NO} />
                    <InfoField label="ประเภทใบขับขี่" value={driver.DRIVER_LC_TYPE} />
                    <InfoField
                      label="วันหมดอายุใบขับขี่"
                      value={<ExpiryBadge status={licenseStatus} />}
                    />
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<LocalHospitalOutlinedIcon color="primary" />}
                  title="ข้อมูลสุขภาพ"
                />
                <Divider />
                <CardContent>
                  <Grid container spacing={1}>
                    <InfoField label="วันที่ตรวจสุขภาพล่าสุด" value={driver.HEALTHCHECKUP_DATE} />
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<DescriptionOutlinedIcon color="primary" />}
                  title="เอกสารพนักงาน"
                />
                <Divider />
                <CardContent>
                  <DocumentRow
                    classes={classes}
                    title="ใบตรวจสุขภาพ"
                    description="เอกสารผลการตรวจสุขภาพพนักงาน"
                    icon={<LocalHospitalOutlinedIcon />}
                    type="health"
                    availability={healthDocumentAvailable === false ? false : null}
                    loading={documentLoading === 'health'}
                    busy={Boolean(documentLoading)}
                    error={documentErrors.health}
                    onOpen={handleDocument}
                    ariaLabel="View health-check document"
                  />
                  <DocumentRow
                    classes={classes}
                    title="ใบขับขี่"
                    description="เอกสารใบอนุญาตขับขี่"
                    icon={<CreditCardOutlinedIcon />}
                    type="drivinglicense"
                    availability={documentMetadata.drivingLicense
                      && documentMetadata.drivingLicense.available}
                    loading={documentLoading === 'drivinglicense'}
                    busy={Boolean(documentLoading)}
                    error={documentErrors.drivinglicense}
                    onOpen={handleDocument}
                    ariaLabel="View driving license document"
                  />
                  <DocumentRow
                    classes={classes}
                    title="ประวัติอาชญากรรม"
                    description="เอกสารผลการตรวจสอบประวัติ"
                    icon={<GavelOutlinedIcon />}
                    type="criminalrecord"
                    availability={documentMetadata.criminalRecord
                      && documentMetadata.criminalRecord.available}
                    loading={documentLoading === 'criminalrecord'}
                    busy={Boolean(documentLoading)}
                    error={documentErrors.criminalrecord}
                    onOpen={handleDocument}
                    ariaLabel="View criminal record document"
                  />
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<AirportShuttleOutlinedIcon color="primary" />}
                  title="ยานพาหนะที่เชื่อมโยง"
                  action={(
                    <Typography color="textSecondary">
                      {vehicles.length}
                      {' คัน'}
                    </Typography>
                  )}
                />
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
                                <TableCell><strong>เบอร์รถ</strong></TableCell>
                                <TableCell align="center"><strong>ทะเบียนรถ</strong></TableCell>
                                <TableCell><strong>ประเภทรถ</strong></TableCell>
                              </TableRow>
                              {renderVehicleRows()}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </Hidden>
                      <Hidden mdUp>
                        {vehicles.map((vehicle) => (
                          <Box
                            className={classes.vehicleCard}
                            key={getVehicleKey(vehicle)}
                          >
                            <Box className={classes.vehicleRow}>
                              <Typography
                                className={classes.vehicleLabel}
                                variant="body2"
                              >
                                เบอร์รถ
                              </Typography>
                              <Typography className={classes.vehicleValue} variant="body2">
                                {vehicle.VH_CODE || '-'}
                              </Typography>
                            </Box>
                            <Box className={classes.vehicleRow}>
                              <Typography
                                className={classes.vehicleLabel}
                                variant="body2"
                              >
                                ทะเบียนรถ
                              </Typography>
                              <Box className={classes.vehicleValue}>
                                {renderRegistrationPlate(vehicle)}
                              </Box>
                            </Box>
                            <Box className={classes.vehicleRow}>
                              <Typography
                                className={classes.vehicleLabel}
                                variant="body2"
                              >
                                ประเภทรถ
                              </Typography>
                              <Typography className={classes.vehicleValue} variant="body2">
                                {vehicle.VH_TYPE || '-'}
                              </Typography>
                            </Box>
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
            {driver.UDATE || '-'}
          </Typography>
        </Box>

        <Dialog
          open={Boolean(viewer.url)}
          onClose={closeDocumentViewer}
          disablePortal
          fullScreen={isMobile}
          fullWidth
          maxWidth="lg"
          scroll="paper"
          style={{
            position: 'absolute', top: 0, right: 0, bottom: 0, left: 0
          }}
          PaperProps={{ className: classes.documentPaper }}
          BackdropProps={{ style: { position: 'absolute' } }}
          aria-labelledby="employee-document-dialog-title"
        >
          <DialogTitle id="employee-document-dialog-title">
            <Box display="flex" alignItems="center" justifyContent="space-between">
              <span>{viewer.title}</span>
              <IconButton aria-label="Close PDF viewer" onClick={closeDocumentViewer} size="small">
                <CloseIcon size={20} />
              </IconButton>
            </Box>
          </DialogTitle>
          <DialogContent className={classes.documentContent} dividers>
            {viewer.url && viewer.mimeType === 'application/pdf' && (
              <iframe
                className={`${classes.documentFrame} ${classes.mobileDocumentFrame}`}
                src={viewer.url}
                title={viewer.title}
              />
            )}
            {viewer.url && viewer.mimeType.startsWith('image/') && (
              <img className={classes.documentImage} src={viewer.url} alt={viewer.title} />
            )}
          </DialogContent>
        </Dialog>
      </Container>
    </Page>
  );
}

export default DriverDetailView;
