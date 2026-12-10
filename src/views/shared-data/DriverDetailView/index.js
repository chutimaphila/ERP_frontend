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
import LocalTaxiOutlinedIcon from '@material-ui/icons/LocalTaxiOutlined';
import LocalHospitalOutlinedIcon from '@material-ui/icons/LocalHospitalOutlined';
import CreditCardOutlinedIcon from '@material-ui/icons/CreditCardOutlined';
import AccountBalanceOutlinedIcon from '@material-ui/icons/AccountBalanceOutlined';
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
import useDriverPermissionFreshness from 'src/auth/useDriverPermissionFreshness';
import {
  getDriverByCode,
  getDriverProfileImage,
  getDriverHealthCheckDocument,
  getDriverEmployeeDocument,
  buildFullName,
  buildEnglishFullName,
  buildDriverAddress
} from 'src/services/driverService';
import { evaluateIdCard, evaluateLicense, ExpiryBadge } from 'src/utils/expiryDate';
import { formatDateToAD } from 'src/utils/dateConverter';
import {
  canReadDriverInformation,
  canReadSensitiveDriverInformation
} from 'src/utils/permissions';
import DriverHistoryDocumentDialog from './DriverHistoryDocumentDialog';

const vehicleKeys = new WeakMap();
let nextVehicleKey = 0;

function getVehicleKey(vehicle) {
  if (!vehicleKeys.has(vehicle)) {
    nextVehicleKey += 1;
    vehicleKeys.set(vehicle, `vehicle-${nextVehicleKey}`);
  }
  return vehicleKeys.get(vehicle);
}

function removeSensitiveDriverFields(driver) {
  if (!driver) return driver;
  const {
    IDENNO, BDATE, IDCARD_EXP, IDCARD_NAME, ADDRESS, DISTRICTS, AMPHURES,
    PROVINCES, ZIPCODE, BANK_ACCOUNT, BANK_NAME, BANK_OWNER,
    HEALTHCHECKUP_NAME, CRIMINALRECORD_NAME, DRIVINGLICENSE_NAME,
    documents, ...permittedFields
  } = driver;
  return { ...permittedFields, documents: null };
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
  profileCardHeader: {
    padding: theme.spacing(2, 2.5),
    '& .MuiCardHeader-title': { fontWeight: 400 }
  },
  profileCardContent: {
    padding: theme.spacing(3),
    '&:last-child': { paddingBottom: theme.spacing(3) },
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  profileMain: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0,
    paddingBottom: theme.spacing(2.5),
    [theme.breakpoints.down('xs')]: {
      flexDirection: 'column',
      alignItems: 'center'
    }
  },
  profileAvatarColumn: {
    display: 'flex',
    flex: '0 0 128px',
    flexDirection: 'column',
    alignItems: 'center',
    marginRight: theme.spacing(5),
    [theme.breakpoints.down('xs')]: {
      flexBasis: 'auto',
      marginRight: 0,
      marginBottom: theme.spacing(3)
    }
  },
  profileInfo: {
    flex: '1 1 auto',
    minWidth: 0,
    [theme.breakpoints.down('xs')]: { width: '100%' }
  },
  profileNameBlock: {
    minWidth: 0,
    [theme.breakpoints.down('xs')]: { textAlign: 'center' }
  },
  profileDatumLabel: {
    display: 'block',
    color: theme.palette.text.secondary,
    fontSize: 14,
    fontWeight: 400,
    marginBottom: theme.spacing(0.75)
  },
  profileDatumValue: {
    color: theme.palette.text.primary,
    fontSize: 16,
    fontWeight: 400,
    overflowWrap: 'anywhere'
  },
  profileEnglishName: {
    marginTop: theme.spacing(0.5),
    color: theme.palette.text.secondary,
    fontSize: 16,
    fontWeight: 400,
    lineHeight: 1.4,
    overflowWrap: 'anywhere',
    [theme.breakpoints.down('xs')]: { fontSize: 15 }
  },
  profileInfoGrid: {
    marginTop: theme.spacing(2.5),
    [theme.breakpoints.down('xs')]: { marginTop: theme.spacing(2) }
  },
  profileFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(2),
    paddingTop: theme.spacing(2),
    [theme.breakpoints.down('xs')]: {
      alignItems: 'stretch',
      flexDirection: 'column'
    }
  },
  profileCustomer: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0
  },
  profileCustomerIcon: {
    display: 'flex',
    flex: '0 0 48px',
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
    marginRight: theme.spacing(2.5),
    borderRadius: 10,
    color: theme.palette.primary.main,
    backgroundColor: '#E3F2FD'
  },
  profileCustomerLabel: {
    display: 'block',
    color: theme.palette.text.secondary,
    fontSize: 13,
    marginBottom: theme.spacing(0.5)
  },
  profileCustomerValue: {
    color: theme.palette.text.primary,
    fontSize: 16,
    fontWeight: 400,
    overflowWrap: 'anywhere'
  },
  profileFooterActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    flex: '0 0 auto'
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
  avatar: {
    width: 128,
    height: 128,
    flex: '0 0 auto',
    backgroundColor: 'transparent',
    [theme.breakpoints.down('xs')]: {
      width: 112,
      height: 112
    }
  },
  profileImage: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    objectPosition: 'center center',
    transform: 'translateX(4%) scale(0.86)'
  },
  profileName: {
    fontWeight: 700,
    fontSize: 26,
    lineHeight: 1.4,
    color: theme.palette.text.primary,
    overflowWrap: 'anywhere',
    wordBreak: 'break-word',
    [theme.breakpoints.down('xs')]: { fontSize: 22 }
  },
  pdfButton: {
    flex: '0 0 auto',
    minHeight: 48,
    padding: theme.spacing(0, 2.5),
    borderRadius: 9,
    fontSize: 14,
    fontWeight: 400,
    [theme.breakpoints.down('xs')]: {
      width: '100%'
    }
  },
  card: {
    borderRadius: 12,
    height: '100%'
  },
  contentDivider: {
    marginTop: theme.spacing(1),
    marginBottom: theme.spacing(1)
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

function InfoField({ label, value, sm = 6 }) {
  const classes = useStyles();
  const hasValue = value !== null && value !== undefined && value !== '';
  return (
    <Grid item xs={12} sm={sm}>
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
  value: PropTypes.node,
  sm: PropTypes.number
};

function formatDriverDate(value) {
  return formatDateToAD(value);
}

function DocumentRow({
  canReadSensitive,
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
  if (!canReadSensitive) return null;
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
  canReadSensitive: PropTypes.bool,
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
  const {
    user, profileReady, refreshPermissions, getCurrentProfile, getProfileRevision
  } = useDriverPermissionFreshness();
  const [permissionsVerified, setPermissionsVerified] = useState(false);
  const canReadSensitive = permissionsVerified && profileReady
    && canReadSensitiveDriverInformation(user);
  const canReadSensitiveRef = useRef(canReadSensitive);
  const previousSensitivePermissionRef = useRef(canReadSensitive);
  const permissionRevisionRef = useRef(0);
  canReadSensitiveRef.current = canReadSensitive;

  const [driver, setDriver] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [imageState, setImageState] = useState({ code: '', url: '', loading: false });
  const [healthDocumentAvailable, setHealthDocumentAvailable] = useState(null);
  const [documentLoading, setDocumentLoading] = useState('');
  const [documentErrors, setDocumentErrors] = useState({});
  const [viewer, setViewer] = useState({ url: '', mimeType: '', title: '' });
  const [historyDocumentOpen, setHistoryDocumentOpen] = useState(false);
  const documentRequest = useRef('');
  const viewerUrl = useRef('');
  const driverRef = useRef(null);
  driverRef.current = driver;
  const activeCode = useRef(code);
  activeCode.current = code;

  const loadDriverDetail = useCallback(async () => {
    if (!profileReady) return;
    if (!code) return;
    const requestedCode = code;
    setLoading(true);
    setDriver(null);
    driverRef.current = null;
    setPermissionsVerified(false);
    setErrorMessage('');
    let requestProfileRevision = null;
    try {
      const freshProfile = await refreshPermissions();
      if (!freshProfile || !canReadDriverInformation(freshProfile)) {
        if (isMountedRef.current && activeCode.current === requestedCode) {
          setLoading(false);
          setErrorMessage(freshProfile
            ? 'You do not have permission to view Driver Information.'
            : 'Unable to verify current Driver Information permissions. Please retry.');
        }
        return;
      }
      const freshCanReadSensitive = canReadSensitiveDriverInformation(freshProfile);
      canReadSensitiveRef.current = freshCanReadSensitive;
      setPermissionsVerified(true);
      requestProfileRevision = getProfileRevision();
      const data = await getDriverByCode(requestedCode);
      const latestProfile = getCurrentProfile();
      if (
        isMountedRef.current
        && activeCode.current === requestedCode
        && latestProfile
        && canReadDriverInformation(latestProfile)
        && getProfileRevision() === requestProfileRevision
      ) {
        const nextDriver = canReadSensitiveDriverInformation(latestProfile)
          ? data : removeSensitiveDriverFields(data);
        driverRef.current = nextDriver;
        setDriver(nextDriver);
      }
    } catch (err) {
      const latestProfile = getCurrentProfile();
      if (
        isMountedRef.current
        && activeCode.current === requestedCode
        && latestProfile
        && canReadDriverInformation(latestProfile)
        && (requestProfileRevision === null
          || getProfileRevision() === requestProfileRevision)
      ) {
        setErrorMessage(err.message || 'ไม่สามารถดึงรายละเอียดพนักงานขับรถได้');
      }
    } finally {
      if (
        isMountedRef.current
        && activeCode.current === requestedCode
        && (requestProfileRevision === null
          || getProfileRevision() === requestProfileRevision)
      ) setLoading(false);
    }
  }, [code, getCurrentProfile, getProfileRevision, isMountedRef, profileReady, refreshPermissions]);
  const profileImageReference = driver && driver.PROFILEIMAGE_NAME;

  useEffect(() => {
    const wasSensitiveAllowed = previousSensitivePermissionRef.current;
    if (wasSensitiveAllowed !== canReadSensitive) {
      previousSensitivePermissionRef.current = canReadSensitive;
    }
    if (wasSensitiveAllowed && !canReadSensitive) {
      permissionRevisionRef.current += 1;
      setHealthDocumentAvailable(null);
    }
    if (canReadSensitive) return;
    setDriver((current) => {
      const projected = removeSensitiveDriverFields(current);
      driverRef.current = projected;
      return projected;
    });
    setHistoryDocumentOpen(false);
    documentRequest.current = '';
    setDocumentLoading('');
    setDocumentErrors({});
    if (viewerUrl.current) {
      URL.revokeObjectURL(viewerUrl.current);
      viewerUrl.current = '';
    }
    setViewer({ url: '', mimeType: '', title: '' });
  }, [canReadSensitive]);

  useEffect(() => {
    loadDriverDetail();
  }, [code, loadDriverDetail, profileReady]);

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

    if (!profileImageReference) {
      setImageState({ code, url: '', loading: false });
      return () => { cancelled = true; };
    }

    getDriverProfileImage(profileImageReference).then((blob) => {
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
  }, [code, profileImageReference]);

  useEffect(() => () => {
    if (viewerUrl.current) URL.revokeObjectURL(viewerUrl.current);
  }, []);

  const handleDocument = async (type) => {
    if (!canReadSensitiveRef.current || !code || documentRequest.current) return;
    const requestId = `${code}:${type}`;
    const currentDriver = driverRef.current;
    if (!currentDriver) return;
    documentRequest.current = requestId;
    canReadSensitiveRef.current = false;
    setPermissionsVerified(false);
    setDocumentLoading(type);
    setDocumentErrors((current) => ({ ...current, [type]: '' }));

    const documentConfig = {
      health: { title: 'ใบตรวจสุขภาพ' },
      drivinglicense: { title: 'ใบขับขี่' },
      criminalrecord: { title: 'ประวัติอาชญากรรม' },
      idcard: { title: 'บัตรประชาชน' }
    };
    let profileRevision = null;
    try {
      const freshProfile = await refreshPermissions();
      if (!freshProfile || !canReadSensitiveDriverInformation(freshProfile)) return;
      profileRevision = getProfileRevision();
      if (activeCode.current !== code) return;
      setPermissionsVerified(true);
      const blob = type === 'health'
        ? await getDriverHealthCheckDocument(currentDriver.HEALTHCHECKUP_NAME)
        : await getDriverEmployeeDocument(
          {
            criminalrecord: currentDriver.CRIMINALRECORD_NAME,
            drivinglicense: currentDriver.DRIVINGLICENSE_NAME,
            idcard: currentDriver.IDCARD_NAME
          }[type],
          type
        );
      if (
        activeCode.current !== code
        || !canReadSensitiveDriverInformation(getCurrentProfile())
        || (profileRevision !== null && getProfileRevision() !== profileRevision)
      ) return;
      const url = URL.createObjectURL(blob);
      viewerUrl.current = url;
      if (type === 'health') setHealthDocumentAvailable(true);
      setViewer({
        url,
        mimeType: String(blob.type || '').split(';')[0].toLowerCase(),
        title: documentConfig[type].title
      });
    } catch (error) {
      if (
        activeCode.current !== code
        || !canReadSensitiveDriverInformation(getCurrentProfile())
        || (profileRevision !== null && getProfileRevision() !== profileRevision)
      ) return;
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

  const handleOpenHistoryDocument = async () => {
    const requestedCode = code;
    canReadSensitiveRef.current = false;
    setPermissionsVerified(false);
    const freshProfile = await refreshPermissions();
    if (!freshProfile || !canReadSensitiveDriverInformation(freshProfile)) {
      setHistoryDocumentOpen(false);
      return;
    }
    const profileRevision = getProfileRevision();
    try {
      const freshDriver = await getDriverByCode(requestedCode);
      if (activeCode.current !== requestedCode
        || !canReadSensitiveDriverInformation(getCurrentProfile())
        || getProfileRevision() !== profileRevision) return;
      driverRef.current = freshDriver;
      setDriver(freshDriver);
      setPermissionsVerified(true);
      setHistoryDocumentOpen(true);
    } catch {
      setHistoryDocumentOpen(false);
    }
  };

  const closeDocumentViewer = () => {
    if (viewerUrl.current) {
      URL.revokeObjectURL(viewerUrl.current);
      viewerUrl.current = '';
    }
    setViewer({ url: '', mimeType: '', title: '' });
  };

  const handleBack = () => history.push('/app/master-data/drivers');

  if (loading) {
    return (
      <Page className={classes.root} title="รายละเอียดพนักงานขับรถ">
        <Container maxWidth="xl">
          <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box>
        </Container>
      </Page>
    );
  }

  if (!profileReady) {
    return (
      <Page className={classes.root} title="Driver Information">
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
  const fullNameEn = buildEnglishFullName(driver);
  const driverAddress = buildDriverAddress(driver);
  const licenseStatus = evaluateLicense(driver.DRIVER_LC_EXP);
  const idCardExpiryStatus = evaluateIdCard(driver.IDCARD_EXP);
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
          <CardHeader
            className={classes.profileCardHeader}
            avatar={<AssignmentIndOutlinedIcon color="primary" />}
            title="ข้อมูลพนักงานขับรถ"
          />
          <Divider />
          <CardContent className={classes.profileCardContent}>
            <Box className={classes.profileMain}>
              <Box className={classes.profileAvatarColumn}>
                <Avatar
                  className={classes.avatar}
                  src={imageState.code === code ? imageState.url : ''}
                  imgProps={{ className: classes.profileImage }}
                >
                  {imageState.loading && imageState.code === code
                    ? <CircularProgress size={24} />
                    : <UserIcon size={36} />}
                </Avatar>
              </Box>
              <Box className={classes.profileInfo}>
                <Box className={classes.profileNameBlock}>
                  <Typography className={classes.profileName} variant="h5" color="textPrimary">
                    {fullNameTh}
                  </Typography>
                  <Typography className={classes.profileEnglishName} variant="subtitle1">
                    {fullNameEn}
                  </Typography>
                </Box>
                <Grid container spacing={1} className={classes.profileInfoGrid}>
                  <Grid item xs={12} sm={6} lg={4}>
                    <Typography className={classes.profileDatumLabel} variant="body2">
                      รหัสพนักงาน
                    </Typography>
                    <Typography className={classes.profileDatumValue} variant="body1">
                      {driver.EMPLOYEE_CODE || '-'}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6} lg={4}>
                    <Typography className={classes.profileDatumLabel} variant="body2">
                      ตำแหน่ง
                    </Typography>
                    <Typography className={classes.profileDatumValue} variant="body1">
                      {driver.POSIT || '-'}
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6} lg={4}>
                    <Typography className={classes.profileDatumLabel} variant="body2">
                      วันที่เริ่มงาน
                    </Typography>
                    <Typography className={classes.profileDatumValue} variant="body1">
                      {formatDriverDate(driver.REGISTOR) || '-'}
                    </Typography>
                  </Grid>
                </Grid>
              </Box>
            </Box>
            <Divider />
            <Box className={classes.profileFooter}>
              <Box className={classes.profileCustomer}>
                <Box className={classes.profileCustomerIcon}>
                  <BusinessOutlinedIcon />
                </Box>
                <Box minWidth={0}>
                  <Typography className={classes.profileCustomerLabel} variant="body2">
                    ลูกค้า / หน่วยงาน
                  </Typography>
                  <Typography className={classes.profileCustomerValue} variant="body1">
                    {driver.CUSTOMER_SHORT_NAME || driver.CUSTOMER_FULL_NAME || '-'}
                    {hasAdditionalCustomerName ? ` · ${driver.CUSTOMER_FULL_NAME}` : ''}
                  </Typography>
                </Box>
              </Box>
              {canReadSensitive && <Box className={classes.profileFooterActions}>
                <Button
                  className={classes.pdfButton}
                  variant="contained"
                  color="primary"
                  size="large"
                  startIcon={<PdfIcon size={18} />}
                  onClick={handleOpenHistoryDocument}
                >
                  ออกเอกสารประวัติผู้ประจำรถ
                </Button>
              </Box>}
            </Box>
          </CardContent>
        </Card>

        <Box mt={3}>
          <Grid container spacing={3}>
            {canReadSensitive && <Grid item xs={12}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<AssignmentIndOutlinedIcon color="primary" />}
                  title="ข้อมูลบัตรประจำตัวประชาชน"
                />
                <Divider />
                <CardContent>
                  <Grid container spacing={1}>
                    <InfoField label="เลขบัตรประจำตัวประชาชน" value={driver.IDENNO} />
                    <InfoField
                      label="วันเกิด"
                      value={formatDriverDate(driver.BDATE)}
                    />
                    <InfoField label="ที่อยู่" value={driverAddress} />
                    <InfoField
                      label="วันหมดอายุบัตรประจำตัวประชาชน"
                      value={<ExpiryBadge status={idCardExpiryStatus} />}
                    />
                  </Grid>
                  {canReadSensitive && <Divider className={classes.contentDivider} />}
                  <Grid item xs={12}>
                    <DocumentRow
                      classes={classes}
                      title="บัตรประชาชน"
                      description="เอกสารสำเนาบัตรประชาชน"
                      icon={<CreditCardOutlinedIcon />}
                      type="idcard"
                      canReadSensitive={canReadSensitive}
                      availability={Boolean(driver.IDCARD_NAME)}
                      loading={documentLoading === 'idcard'}
                      busy={Boolean(documentLoading)}
                      error={documentErrors.idcard}
                      onOpen={handleDocument}
                      ariaLabel="View ID card document"
                    />
                  </Grid>
                </CardContent>
              </Card>
            </Grid>}

            {canReadSensitive && <Grid item xs={12}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<AccountBalanceOutlinedIcon color="primary" />}
                  title="ข้อมูลธนาคาร"
                />
                <Divider />
                <CardContent>
                  <Grid container spacing={1}>
                    <InfoField label="ชื่อบัญชี" value={driver.BANK_OWNER} sm={4} />
                    <InfoField label="เลขบัญชี" value={driver.BANK_ACCOUNT} sm={4} />
                    <InfoField label="ธนาคาร" value={driver.BANK_NAME} sm={4} />
                  </Grid>
                </CardContent>
              </Card>
            </Grid>}

            <Grid item xs={12} md={6}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<LocalTaxiOutlinedIcon color="primary" />}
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
                    <InfoField label="นายทะเบียนประจำจังหวัด" value={driver.DRIVER_LC_ISSUE_LOCA} />
                  </Grid>
                  {canReadSensitive && <Divider className={classes.contentDivider} />}
                  <DocumentRow
                    classes={classes}
                    title="ใบขับขี่"
                    description="เอกสารใบอนุญาตขับขี่"
                    icon={<CreditCardOutlinedIcon />}
                    type="drivinglicense"
                    canReadSensitive={canReadSensitive}
                    availability={documentMetadata.drivingLicense
                      && documentMetadata.drivingLicense.available}
                    loading={documentLoading === 'drivinglicense'}
                    busy={Boolean(documentLoading)}
                    error={documentErrors.drivinglicense}
                    onOpen={handleDocument}
                    ariaLabel="View driving license document"
                  />
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card className={classes.card}>
                <CardHeader
                  avatar={<LocalHospitalOutlinedIcon color="primary" />}
                  title={canReadSensitive ? "Health and criminal history" : "Health information"}
                />
                <Divider />
                <CardContent>
                  <Grid container spacing={1}>
                    <InfoField
                      label="วันที่ตรวจสุขภาพล่าสุด"
                      value={formatDriverDate(driver.HEALTHCHECKUP_DATE)}
                    />
                  </Grid>
                  {canReadSensitive && <Divider className={classes.contentDivider} />}
                  <DocumentRow
                    classes={classes}
                    title="ใบตรวจสุขภาพ"
                    description="เอกสารผลการตรวจสุขภาพพนักงาน"
                    icon={<LocalHospitalOutlinedIcon />}
                    type="health"
                    canReadSensitive={canReadSensitive}
                    availability={healthDocumentAvailable === false ? false : null}
                    loading={documentLoading === 'health'}
                    busy={Boolean(documentLoading)}
                    error={documentErrors.health}
                    onOpen={handleDocument}
                    ariaLabel="View health-check document"
                  />
                  {canReadSensitive && <Divider className={classes.contentDivider} />}
                  <DocumentRow
                    classes={classes}
                    title="ประวัติอาชญากรรม"
                    description="เอกสารผลการตรวจสอบประวัติ"
                    icon={<GavelOutlinedIcon />}
                    type="criminalrecord"
                    canReadSensitive={canReadSensitive}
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
            {formatDateToAD(driver.UDATE, { preserveTime: true })}
          </Typography>
        </Box>

        {canReadSensitive && <DriverHistoryDocumentDialog
          open={historyDocumentOpen}
          driver={driver}
          photoUrl={imageState.code === code ? imageState.url : ''}
          onClose={() => setHistoryDocumentOpen(false)}
        />}

        {canReadSensitive && <Dialog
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
        </Dialog>}
      </Container>
    </Page>
  );
}

export default DriverDetailView;
