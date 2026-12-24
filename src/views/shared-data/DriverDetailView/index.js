import React, {
  useState,
  useEffect,
  useCallback,
  useRef
} from 'react';
import PropTypes from 'prop-types';
import { useParams, useHistory } from 'react-router-dom';
import clsx from 'clsx';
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
  Grid,
  Hidden,
  Table,
  TableContainer,
  TableBody,
  TableCell,
  TableRow,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import BusinessOutlinedIcon from '@material-ui/icons/BusinessOutlined';
import AssignmentIndOutlinedIcon from '@material-ui/icons/AssignmentIndOutlined';
import LocalTaxiOutlinedIcon from '@material-ui/icons/LocalTaxiOutlined';
import LocalHospitalOutlinedIcon from '@material-ui/icons/LocalHospitalOutlined';
import AccountBalanceOutlinedIcon from '@material-ui/icons/AccountBalanceOutlined';
import AirportShuttleOutlinedIcon from '@material-ui/icons/AirportShuttleOutlined';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import CreditCardOutlinedIcon from '@material-ui/icons/CreditCardOutlined';
import DriveEtaOutlinedIcon from '@material-ui/icons/DriveEtaOutlined';
import GavelOutlinedIcon from '@material-ui/icons/GavelOutlined';
import {
  ArrowLeft as BackIcon,
  Download as DownloadIcon,
  User as UserIcon
} from 'react-feather';
import InfoField from 'src/components/InfoField';
import DocumentTile from 'src/components/DocumentTile';
import DriverWriteDialog from 'src/components/DriverWriteDialog';
import DocumentUploadButton from 'src/components/DocumentUploadButton';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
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
  canReadDriverBankInformation,
  canReadDriverInformation,
  canReadEmployeeInformation,
  canReadSensitiveDriverInformation
} from 'src/utils/permissions';
import DriverListView from '../DriverListView';
import REGISTRIES from '../DriverListView/registries';
import { DRIVER_DOCUMENT_COLUMNS } from '../DriverListView/driverRegistryUtils';
import DriverHistoryDocumentDialog from './DriverHistoryDocumentDialog';

const DOCUMENT_ICONS = {
  idcard: <CreditCardOutlinedIcon />,
  drivinglicense: <DriveEtaOutlinedIcon />,
  health: <LocalHospitalOutlinedIcon />,
  criminalrecord: <GavelOutlinedIcon />
};

const vehicleKeys = new WeakMap();
let nextVehicleKey = 0;

function getVehicleKey(vehicle) {
  if (!vehicleKeys.has(vehicle)) {
    nextVehicleKey += 1;
    vehicleKeys.set(vehicle, `vehicle-${nextVehicleKey}`);
  }
  return vehicleKeys.get(vehicle);
}

function removeSensitiveDriverFields(driver, keepBank = false) {
  if (!driver) return driver;
  const {
    IDENNO, RFID, BDATE, IDCARD_EXP, IDCARD_NAME, ADDRESS, DISTRICTS, AMPHURES,
    PROVINCES, ZIPCODE, BANK_ACCOUNT, BANK_NAME, BANK_OWNER,
    HEALTHCHECKUP_NAME, CRIMINALRECORD_NAME, DRIVINGLICENSE_NAME,
    documents, ...permittedFields
  } = driver;
  return {
    ...permittedFields,
    ...(keepBank ? { BANK_ACCOUNT, BANK_NAME, BANK_OWNER } : {}),
    documents: null
  };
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
  card: {
    borderRadius: 12,
    height: '100%'
  },
  wrappingHeader: {
    [theme.breakpoints.down('xs')]: {
      flexWrap: 'wrap',
      '& .MuiCardHeader-action': { flex: '1 0 100%', margin: theme.spacing(1.5, 0, 0) }
    }
  },
  contentDivider: {
    marginTop: theme.spacing(1),
    marginBottom: theme.spacing(1)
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
  }
}));

function formatDriverDate(value) {
  return formatDateToAD(value);
}

function DriverDetailView({ editing = false, registry = 'driver' }) {
  const classes = useStyles();
  const config = REGISTRIES[registry] || REGISTRIES.driver;
  const isEmployee = config.id === 'employee';
  const canReadRegistry = isEmployee ? canReadEmployeeInformation : canReadDriverInformation;
  const history = useHistory();
  const isMountedRef = useIsMountedRef();
  const { code } = useParams();
  const {
    user, profileReady, refreshPermissions, getCurrentProfile, getProfileRevision
  } = useDriverPermissionFreshness();
  const [writeAction, setWriteAction] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [permissionsVerified, setPermissionsVerified] = useState(false);
  const canReadSensitive = permissionsVerified && profileReady
    && canReadSensitiveDriverInformation(user);
  const canReadBank = permissionsVerified && profileReady
    && canReadDriverBankInformation(user);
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
  const documentRequest = useRef('');
  const documentUrlsRef = useRef([]);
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
      if (!freshProfile || !canReadRegistry(freshProfile)) {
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
      const data = await getDriverByCode(requestedCode, config.id);
      const latestProfile = getCurrentProfile();
      if (
        isMountedRef.current
        && activeCode.current === requestedCode
        && latestProfile
        && canReadRegistry(latestProfile)
        && getProfileRevision() === requestProfileRevision
      ) {
        const nextDriver = canReadSensitiveDriverInformation(latestProfile)
          ? data : removeSensitiveDriverFields(data, canReadDriverBankInformation(latestProfile));
        driverRef.current = nextDriver;
        setDriver(nextDriver);
      }
    } catch (err) {
      const latestProfile = getCurrentProfile();
      if (
        isMountedRef.current
        && activeCode.current === requestedCode
        && latestProfile
        && canReadRegistry(latestProfile)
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
  }, [
    code, config.id, canReadRegistry, getCurrentProfile, getProfileRevision, isMountedRef,
    profileReady, refreshPermissions
  ]);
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
      const projected = removeSensitiveDriverFields(current, canReadBank);
      driverRef.current = projected;
      return projected;
    });
    documentRequest.current = '';
    setDocumentLoading('');
    setDocumentErrors({});
    documentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    documentUrlsRef.current = [];
  }, [canReadSensitive, canReadBank]);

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
    documentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    documentUrlsRef.current = [];

    if (!profileImageReference) {
      setImageState({ code, url: '', loading: false });
      return () => { cancelled = true; };
    }

    getDriverProfileImage(profileImageReference, config.id).then((blob) => {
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
  }, [code, config.id, profileImageReference]);

  useEffect(() => () => {
    documentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const handleDocument = async (type) => {
    if (!canReadSensitiveRef.current || !code || documentRequest.current) return;
    const requestId = { code, type };
    const currentDriver = driverRef.current;
    if (!currentDriver) return;
    // Open the tab inside the click; Safari blocks window.open after an await.
    const tab = window.open('', '_blank');
    if (!tab) {
      setDocumentErrors((current) => ({
        ...current, [type]: 'เบราว์เซอร์บล็อกการเปิดแท็บใหม่ กรุณาอนุญาตป๊อปอัปแล้วลองอีกครั้ง'
      }));
      return;
    }
    tab.opener = null;
    let opened = false;
    documentRequest.current = requestId;
    setDocumentLoading(type);
    setDocumentErrors((current) => ({ ...current, [type]: '' }));

    let profileRevision = null;
    let verified = false;
    try {
      const freshProfile = await refreshPermissions();
      if (!isMountedRef.current || activeCode.current !== code || documentRequest.current !== requestId) return;
      if (!canReadRegistry(freshProfile) || !canReadSensitiveDriverInformation(freshProfile)) {
        setPermissionsVerified(false);
        return;
      }
      verified = true;
      profileRevision = getProfileRevision();
      const blob = type === 'health'
        ? await getDriverHealthCheckDocument(currentDriver.HEALTHCHECKUP_NAME, config.id)
        : await getDriverEmployeeDocument(
          {
            criminalrecord: currentDriver.CRIMINALRECORD_NAME,
            drivinglicense: currentDriver.DRIVINGLICENSE_NAME,
            idcard: currentDriver.IDCARD_NAME
          }[type],
          type,
          config.id
        );
      if (
        !isMountedRef.current || documentRequest.current !== requestId || activeCode.current !== code
        || !canReadSensitiveDriverInformation(getCurrentProfile())
        || (profileRevision !== null && getProfileRevision() !== profileRevision)
      ) return;
      if (type === 'health') setHealthDocumentAvailable(true);
      if (tab.closed) return;
      const url = URL.createObjectURL(blob);
      documentUrlsRef.current.push(url);
      tab.location.href = url;
      opened = true;
    } catch (error) {
      if (!verified && isMountedRef.current && documentRequest.current === requestId && activeCode.current === code) {
        setPermissionsVerified(false);
        return;
      }
      if (
        !isMountedRef.current || documentRequest.current !== requestId || activeCode.current !== code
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
      if (!opened && !tab.closed) tab.close();
      if (documentRequest.current === requestId) {
        documentRequest.current = '';
        if (activeCode.current === code) setDocumentLoading('');
      }
    }
  };

  const handleBack = () => history.push(config.basePath);

  // Same fragment shape as the editing render below, so the list is not mounted twice.
  if (editing && (loading || !profileReady)) return <><DriverListView registry={isEmployee ? 'employee' : 'driver'} /></>;

  if (loading) {
    return (
      <Page className={classes.root} title={`รายละเอียด${config.title.replace(/^ข้อมูล/, '')}`}>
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
      <Page className={classes.root} title={`รายละเอียด${config.title.replace(/^ข้อมูล/, '')}`}>
        <Container maxWidth="xl">
          <Button
            startIcon={<BackIcon size={16} />}
            onClick={handleBack}
            style={{ marginBottom: 16 }}
          >
            กลับหน้ารายชื่อ
          </Button>
          <Alert severity="error">{errorMessage || `ไม่พบ${config.title}`}</Alert>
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

  const renderDocument = (documentType) => {
    if (!canReadSensitive) return null;
    const { type, title, field } = DRIVER_DOCUMENT_COLUMNS
      .find((column) => column.type === documentType);
    return (
      <DocumentTile
        title={`ไฟล์เอกสาร${title}`}
        icon={DOCUMENT_ICONS[type]}
        available={Boolean(String(driver[field] || '').trim())
          && !(type === 'health' && healthDocumentAvailable === false)}
        opening={documentLoading === type}
        disabled={Boolean(documentLoading)}
        error={documentErrors[type]}
        onClick={() => handleDocument(type)}
      />
    );
  };

  const detailPath = `${config.basePath}/${encodeURIComponent(code)}`;
  // Permissions follow the registry: driver.* for drivers, employee.* for company employees.
  const registryId = isEmployee ? 'employee' : 'driver';
  const handleResigned = () => {
    history.replace(config.basePath);
  };
  const editTitle = `แก้ไข${config.title}`;
  const uploadCsrfToken = async () => {
    const profile = await refreshPermissions();
    if (!profile || !profile.permissions.includes(`${registryId}.update`)) {
      throw new Error('ไม่มีสิทธิ์อัปโหลดเอกสารนี้');
    }
    return profile.csrfToken;
  };
  const mayEdit = canReadSensitive && user.permissions.includes(`${registryId}.update`);
  const mayResign = !editing && user.permissions.includes(`${registryId}.delete`);
  if (editing && !mayEdit) return <Alert severity="error">{`ไม่มีสิทธิ์${editTitle}`}</Alert>;
  const editDialog = editing && (
    <DriverWriteDialog
      key={code}
      action="update"
      registry={registryId}
      driver={driver}
      refreshPermissions={refreshPermissions}
      // Opened from the list it closes back to the list; from the detail page, back there.
      onClose={() => history.replace(
        history.location.state?.fromDetail ? detailPath : config.basePath
      )}
      onSaved={() => history.replace(config.basePath)}
      profileImageUrl={imageState.code === code ? imageState.url : ''}
      profileAction={(
        <DocumentUploadButton
          registry={registryId}
          locator={driver.CODE}
          type="profile"
          imageOnly
          hasFile={Boolean(driver.PROFILEIMAGE_NAME)}
          getCsrfToken={uploadCsrfToken}
          onUploaded={loadDriverDetail}
        />
      )}
      documentActions={(uploadTypes) => {
        const documentRows = [
          ['idcard', 'idcard', 'บัตรประชาชน', Boolean(driver.IDCARD_NAME)],
          ['drivinglicense', 'drivinglicense', 'ใบขับขี่', documentMetadata.drivingLicense?.available],
          ['health', 'healthcheckup', 'ใบตรวจสุขภาพ', healthDocumentAvailable],
          ['criminalrecord', 'criminalrecord', 'ประวัติอาชญากรรม', documentMetadata.criminalRecord?.available]
        ].filter(([, uploadType]) => uploadTypes.includes(uploadType));
        return (
          <Box mt={3}>
            <Typography variant="subtitle1" gutterBottom>เอกสาร</Typography>
            <Grid container spacing={2}>
              {documentRows.map(([type, uploadType, title, available]) => (
                <Grid item xs={12} sm={6} key={uploadType}>
                  <Box border={1} borderColor="divider" borderRadius={8} p={1.5}>
                    <Box display="flex" alignItems="center">
                      <DescriptionOutlinedIcon color={available === false ? 'disabled' : 'primary'} />
                      <Box ml={1.5} flexGrow={1} minWidth={0}>
                        <Typography variant="body2">{title}</Typography>
                        <Typography variant="caption" color="textSecondary">
                          {available === false ? 'ยังไม่มีเอกสาร' : 'มีเอกสารในระบบ'}
                        </Typography>
                      </Box>
                      {type && (
                        <Button
                          size="small"
                          color="primary"
                          disabled={available === false || Boolean(documentLoading)}
                          onClick={() => handleDocument(type)}
                        >
                          ดูไฟล์เอกสาร
                        </Button>
                      )}
                      <DocumentUploadButton
                        registry={registryId}
                        locator={driver.CODE}
                        type={uploadType}
                        imageOnly={uploadType === 'profile'}
                        hasFile={available !== false}
                        getCsrfToken={uploadCsrfToken}
                        onUploaded={loadDriverDetail}
                      />
                    </Box>
                    {type && documentErrors[type] && <Alert severity="error">{documentErrors[type]}</Alert>}
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Box>
        );
      }}
    />
  );
  // Editing opens over the registry list, so saving or closing lands on the list with its filters.
  if (editing) {
    return (
      <>
        <DriverListView registry={registryId} />
        {editDialog}
      </>
    );
  }
  return (
    <Page className={classes.root} title={`รายละเอียด${config.title.replace(/^ข้อมูล/, '')} - ${fullNameTh}`}>
      <Container maxWidth="xl">
        <Box className={classes.breadcrumb}>
          <Button
            className={classes.breadcrumbButton}
            startIcon={<BackIcon size={16} />}
            onClick={handleBack}
          >
            {isEmployee ? config.title : 'ทะเบียนพนักงานขับรถ'}
          </Button>
          <ChevronRightIcon fontSize="small" color="disabled" />
          <Typography className={classes.breadcrumbCurrent} variant="body2">
            {editing ? 'แก้ไขข้อมูลพนักงาน' : 'รายละเอียดพนักงาน'}
          </Typography>
        </Box>
        {mayResign && writeAction === 'resign' && (
          <DriverWriteDialog key={code} action="resign" registry={registryId} driver={driver} refreshPermissions={refreshPermissions}
            onClose={() => setWriteAction('')} onSaved={handleResigned} />
        )}
        <Card className={classes.profileCard}>
          <CardHeader
            className={clsx(classes.profileCardHeader, classes.wrappingHeader)}
            avatar={<AssignmentIndOutlinedIcon color="primary" />}
            title={editing ? editTitle : config.title}
            action={!editing && (canReadSensitive || mayResign) && (
              <Box display="flex" flexWrap="wrap">
                {canReadSensitive && (
                  <Box mr={1} mb={{ xs: 1, sm: 0 }}>
                    <Button variant="outlined" color="primary" startIcon={<DownloadIcon size={18} />} onClick={() => setExportOpen(true)}>ส่งออกเอกสารพนักงาน</Button>
                  </Box>
                )}
                {mayEdit && <Button variant="contained" color="primary" onClick={() => history.push(`${detailPath}/edit`, { fromDetail: true })}>แก้ไขข้อมูล</Button>}
                {mayResign && <Box ml={1}><Button style={{ backgroundColor: '#fff' }} variant="outlined" color="primary" onClick={() => setWriteAction('resign')} aria-label="Resign employee">ลบพนักงาน</Button></Box>}
              </Box>
            )}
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
            {!isEmployee && <Divider />}
            {!isEmployee && (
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
            </Box>
            )}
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
                    <Grid item xs={12} sm={6}>
                      <Grid container spacing={1}>
                        <InfoField label="เลขบัตรประจำตัวประชาชน" value={driver.IDENNO} sm={12} />
                        <InfoField label="วันเกิด" value={formatDriverDate(driver.BDATE)} sm={12} />
                        <InfoField label="ที่อยู่" value={driverAddress} sm={12} />
                      </Grid>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Grid container spacing={1}>
                        <InfoField label="RFID" value={driver.RFID} sm={12} />
                        <InfoField
                          label="วันหมดอายุบัตรประจำตัวประชาชน"
                          value={<ExpiryBadge status={idCardExpiryStatus} />}
                          sm={12}
                        />
                      </Grid>
                      {renderDocument('idcard')}
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>}

            {canReadBank && <Grid item xs={12}>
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
                  {renderDocument('drivinglicense')}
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
                    <InfoField
                      label="วันที่ตรวจสุขภาพล่าสุด"
                      value={formatDriverDate(driver.HEALTHCHECKUP_DATE)}
                    />
                  </Grid>
                  {renderDocument('health')}
                  {renderDocument('criminalrecord')}
                </CardContent>
              </Card>
            </Grid>

            {!isEmployee && (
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
            )}
          </Grid>
        </Box>
        <Box mt={3}>
          <Typography variant="caption" color="textSecondary">
            อัปเดตข้อมูลล่าสุด:
            {formatDateToAD(driver.UDATE, { preserveTime: true })}
          </Typography>
        </Box>
        {canReadSensitive && (
          <DriverHistoryDocumentDialog
            open={exportOpen}
            driver={driver}
            photoUrl={imageState.code === code ? imageState.url : ''}
            onClose={() => setExportOpen(false)}
          />
        )}
      </Container>
    </Page>
  );
}

DriverDetailView.propTypes = {
  editing: PropTypes.bool,
  registry: PropTypes.oneOf(['driver', 'employee'])
};

export function DriverEditView() {
  return <DriverDetailView editing />;
}

export function EmployeeEditView() {
  return <DriverDetailView registry="employee" editing />;
}

export default DriverDetailView;
