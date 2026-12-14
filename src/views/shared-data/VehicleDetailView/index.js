import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory, useParams } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, CardHeader, Chip, CircularProgress,
  Container, Divider, Grid, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import {
  ArrowLeft as BackIcon,
  Edit2 as EditIcon,
  Eye as ViewIcon
} from 'react-feather';
import VerifiedUserOutlinedIcon from '@material-ui/icons/VerifiedUserOutlined';
import SecurityOutlinedIcon from '@material-ui/icons/SecurityOutlined';
import AttachMoneyOutlinedIcon from '@material-ui/icons/AttachMoneyOutlined';
import PersonOutlineOutlinedIcon from '@material-ui/icons/PersonOutlineOutlined';
import SettingsOutlinedIcon from '@material-ui/icons/SettingsOutlined';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import VehicleIcon from '@material-ui/icons/AirportShuttleOutlined';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import InfoField from 'src/components/InfoField';
import { evaluateExpiryDate, ExpiryBadge } from 'src/utils/expiryDate';
import DocumentPreview from 'src/components/DocumentPreview';
import Page from 'src/components/Page';
import { SAFETY_API_CONFIGURATION_ERROR } from 'src/config';
import { useNavigationPreview } from 'src/context/NavigationPreviewContext';
import { fetchVehicleDetail, fetchVehicleDocument } from 'src/services/vehicleService';
import { formatDateToAD } from 'src/utils/dateConverter';
import { hasPermission } from 'src/utils/permissions';

const DOCUMENT_LABELS = {
  registration: ['ทะเบียนรถ', 'เอกสารรายการจดทะเบียน'],
  insurance: ['ใบกรมธรรม์ประกันภัย', 'เอกสารประกันภัย'],
  act: ['ใบกรมธรรม์ พ.ร.บ.', 'เอกสารประ พ.ร.บ.'],
  tax: ['ใบชำระภาษี', 'เอกสารการชำระภาษี'],
  checkup: ['เอกสารตรวจสภาพรถ']
};

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3),
    backgroundColor: theme.palette.background.dark
  },
  breadcrumb: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: theme.spacing(2)
  },
  breadcrumbButton: { paddingLeft: 0, color: theme.palette.primary.main },
  breadcrumbCurrent: { color: theme.palette.text.secondary },
  headerCard: {
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 12,
    boxShadow: `0 1px 3px ${theme.palette.action.disabledBackground}`
  },
  sectionCard: {
    height: '100%',
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 12,
    boxShadow: `0 1px 3px ${theme.palette.action.disabledBackground}`
  },
  cardHeader: {
    padding: theme.spacing(2, 2.5),
    '& .MuiCardHeader-action': { alignSelf: 'center', margin: 0 },
    '& .MuiCardHeader-title': { fontWeight: 400 },
    '& .MuiCardHeader-avatar': { color: theme.palette.primary.main, marginRight: theme.spacing(1.5) },
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(1.5) }
  },
  headerContent: {
    padding: theme.spacing(3),
    '&:last-child': { paddingBottom: theme.spacing(3) },
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  summary: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: theme.spacing(3),
    [theme.breakpoints.down('sm')]: { gridTemplateColumns: 'minmax(0, 1fr)' }
  },
  summaryFields: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: theme.spacing(2),
    alignContent: 'start'
  },
  company: { gridColumn: '1 / -1' },
  registration: {
    display: 'grid',
    gap: theme.spacing(2),
    borderLeft: `1px solid ${theme.palette.divider}`,
    paddingLeft: theme.spacing(3),
    [theme.breakpoints.down('sm')]: {
      borderLeft: 0, borderTop: `1px solid ${theme.palette.divider}`, padding: theme.spacing(2, 0, 0)
    }
  },
  fileRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing(1.5),
    [theme.breakpoints.down('xs')]: { width: '100%' }
  },
  fileIcon: {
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

  plate: {
    display: 'inline-flex',
    flexDirection: 'column',
    justifyContent: 'center',
    minWidth: 112,
    minHeight: 50,
    border: `2px solid ${theme.palette.text.primary}`,
    borderRadius: 7,
    backgroundColor: '#fff',
    textAlign: 'center',
    padding: theme.spacing(0.4, 1)
  },
  plateNumber: { fontWeight: 700, lineHeight: 1.2, overflowWrap: 'anywhere' },
  plateProvince: { color: theme.palette.text.secondary, fontSize: 11, lineHeight: 1.2 },
  infoLabel: { color: theme.palette.text.secondary, overflowWrap: 'anywhere' },
  infoValue: { color: theme.palette.text.primary, fontWeight: 500, overflowWrap: 'anywhere' },
  docRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    marginTop: theme.spacing(1.5),
    paddingTop: theme.spacing(1.5),
    borderTop: `1px solid ${theme.palette.divider}`,
    [theme.breakpoints.down('xs')]: {
      alignItems: 'stretch', flexDirection: 'column', gap: 0
    }
  },
  docLabel: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0,
    [theme.breakpoints.down('xs')]: { width: '100%' }
  },
  documentButton: {
    [theme.breakpoints.down('xs')]: { width: '100%' }
  },
  docIcon: { color: theme.palette.primary.main, flex: '0 0 auto' },
  docHint: { color: theme.palette.text.secondary, marginTop: theme.spacing(0.5) },
  ownerAddress: { whiteSpace: 'pre-line', overflowWrap: 'anywhere' },
  error: { marginBottom: theme.spacing(2) },
  contentGrid: { marginTop: theme.spacing(2) }
}));

function DocumentStatus({ type, available, vehicleId }) {
  const classes = useStyles();
  const [open, setOpen] = useState(false);
  const [viewer, setViewer] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open || !available || !vehicleId) return undefined;
    let active = true;
    let url;
    fetchVehicleDocument(vehicleId, type).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setViewer({ url, mimeType: blob.type, title: DOCUMENT_LABELS[type][0] });
    }).catch(() => {
      if (active) {
        setError('เปิดเอกสารไม่สำเร็จ กรุณาลองใหม่');
        setOpen(false);
      }
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [available, open, vehicleId, type]);
  return (
    <Box className={classes.docRow}>
      <Box className={classes.docLabel}>
        <Box className={classes.fileIcon}><DescriptionOutlinedIcon /></Box>
        <Box>
          <Typography variant="body1">{DOCUMENT_LABELS[type][0]}</Typography>
          {DOCUMENT_LABELS[type][1] && <Typography color="textSecondary" variant="body2">{DOCUMENT_LABELS[type][1]}</Typography>}
        </Box>
      </Box>
      <Box className={classes.fileRow}>
        {!available && (
          <Chip size="small" label="ไม่มีข้อมูลเอกสาร" variant="outlined" />
        )}
        {available && vehicleId && (
          <Button
            className={classes.documentButton}
            onClick={() => { setViewer(null); setError(''); setOpen(true); }}
            disabled={open || Boolean(SAFETY_API_CONFIGURATION_ERROR)}
            variant="outlined"
            size="small"
            color="primary"
            startIcon={<ViewIcon size={16} />}
            aria-label={`ดูเอกสาร ${DOCUMENT_LABELS[type][0]}`}
          >
            {open && !viewer ? 'กำลังโหลด…' : 'ดูเอกสาร'}
          </Button>
        )}
        {error && <Alert severity="error">{error}</Alert>}
        {available && vehicleId && open && viewer && (
          <DocumentPreview viewer={viewer} onClose={() => { setOpen(false); setViewer(null); }} />
        )}
      </Box>
    </Box>
  );
}

DocumentStatus.propTypes = {
  type: PropTypes.oneOf(Object.keys(DOCUMENT_LABELS)).isRequired,
  available: PropTypes.bool,
  vehicleId: PropTypes.number
};

DocumentStatus.defaultProps = { available: false };

export function formatVehicleAddress(vehicle = {}) {
  const parts = [
    vehicle.OWNER_ADDRESS,
    [vehicle.OWNER_DISTRICTS && `ต.${vehicle.OWNER_DISTRICTS}`, vehicle.OWNER_AMPHURES && `อ.${vehicle.OWNER_AMPHURES}`]
      .filter(Boolean).join(' '),
    [vehicle.OWNER_PROVINCES && `จ.${vehicle.OWNER_PROVINCES}`, vehicle.OWNER_ZIPCODE]
      .filter(Boolean).join(' ')
  ].map((part) => String(part || '').trim()).filter(Boolean);
  const uniqueParts = parts.filter((part, index) => (
    parts.findIndex((candidate) => (
      candidate.toLocaleLowerCase() === part.toLocaleLowerCase()
    )) === index
  ));
  return uniqueParts.length ? uniqueParts.join('\n') : '-';
}

function HeaderDatum({ label, children }) {
  const classes = useStyles();
  return (
    <Box minWidth={0} py={0.25}>
      <Typography className={classes.infoLabel} variant="body2" gutterBottom>{label}</Typography>
      <Typography className={classes.infoValue} variant="body1">{children || '-'}</Typography>
    </Box>
  );
}

HeaderDatum.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

function VehicleDetailView() {
  const classes = useStyles();
  const history = useHistory();
  const { id } = useParams();
  const { actualUser, profileReady } = useNavigationPreview();
  const canRead = profileReady && hasPermission(actualUser && actualUser.permissions, 'vehicle.read');
  const canEdit = canRead && hasPermission(actualUser.permissions, 'vehicle.update');
  const canViewDocuments = canRead
    && hasPermission(actualUser.permissions, 'vehicle.document.read');
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadVehicle = useCallback(() => {
    if (!profileReady) return undefined;
    if (!canRead) {
      setVehicle(null);
      setError('ไม่มีสิทธิ์ดูข้อมูลยานพาหนะ');
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError('');
    fetchVehicleDetail(id).then((record) => {
      if (active) setVehicle(record);
    }).catch((requestError) => {
      if (active) {
        setVehicle(null);
        setError(requestError.message || 'ไม่สามารถโหลดข้อมูลยานพาหนะได้');
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [canRead, id, profileReady]);

  useEffect(() => loadVehicle(), [loadVehicle]);

  const goBack = () => history.push('/app/master-data/vehicles');
  const formatDate = (value, preserveTime = false) => (
    value ? formatDateToAD(value, { preserveTime }) : '-'
  );
  const documents = vehicle && vehicle.DOCUMENTS ? vehicle.DOCUMENTS : {};

  return (
    <Page className={classes.root} title={`รายละเอียดยานพาหนะ - ${vehicle ? vehicle.VH_CODE || vehicle.ID : id}`}>
      <Container maxWidth="xl">
        <Box className={classes.breadcrumb}>
          <Button
            className={classes.breadcrumbButton}
            startIcon={<BackIcon size={16} />}
            onClick={goBack}
          >
            หน้าทะเบียนข้อมูลยานพาหนะ
          </Button>
          <ChevronRightIcon fontSize="small" color="disabled" />
          <Typography className={classes.breadcrumbCurrent} variant="body2">รายละเอียดยานพาหนะ</Typography>
        </Box>

        {error && <Alert className={classes.error} severity="error">{error}</Alert>}
        {loading || !profileReady ? (
          <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box>
        ) : vehicle && (
          <>
            <Card className={classes.headerCard}>
              <CardHeader
                className={classes.cardHeader}
                avatar={<VehicleIcon color="primary" />}
                title="ข้อมูลยานพาหนะ"
                action={canEdit && (
                  <Button
                    color="primary"
                    variant="contained"
                    startIcon={<EditIcon size={16} />}
                    onClick={() => history.push(`/app/master-data/vehicles/${vehicle.ID}/edit`)}
                    aria-label="Edit vehicle"
                  >
                    แก้ไขข้อมูล
                  </Button>
                )}
              />
              <Divider />
              <CardContent className={classes.headerContent}>
                <Box className={classes.summary}>
                  <Box className={classes.summaryFields}>
                    <HeaderDatum label="เบอร์รถ">{vehicle.VH_CODE}</HeaderDatum>
                    <HeaderDatum label="ประเภทรถ">{vehicle.VH_TYPE}</HeaderDatum>
                    <HeaderDatum label="GPS">{vehicle.VH_GPS}</HeaderDatum>
                    <HeaderDatum label="พขร.">{vehicle.DRIVER_NAME}</HeaderDatum>
                    <Box className={classes.company}>
                      <HeaderDatum label="บริษัทที่วิ่งงาน">
                        {[vehicle.CUSTOMER_SHORT_NAME, vehicle.CUSTOMER_FULL_NAME].filter(Boolean).join(' · ')}
                      </HeaderDatum>
                    </Box>
                  </Box>
                  <Box className={classes.registration}>
                    <Grid container spacing={2} alignItems="center">
                      <Grid item xs={6}>
                        <Typography variant="body2" className={classes.infoLabel}>ทะเบียนรถ</Typography>
                        <Box className={classes.plate}>
                          <Typography className={classes.plateNumber} variant="body1">
                            {vehicle.VH_REGIS_PLATE || '-'}
                          </Typography>
                          {vehicle.VH_REGIS_PROVINCE && (
                            <Typography className={classes.plateProvince} variant="caption">
                              {vehicle.VH_REGIS_PROVINCE}
                            </Typography>
                          )}
                        </Box>
                      </Grid>
                      <Grid item xs={6}>
                        <HeaderDatum label="วันที่จดทะเบียน">{formatDate(vehicle.VH_REGIS_DATE)}</HeaderDatum>
                      </Grid>
                    </Grid>
                    <DocumentStatus key={`${id}-${canViewDocuments}`} type="registration" available={documents.registration} vehicleId={canViewDocuments ? vehicle.ID : null} />
                  </Box>
                </Box>
              </CardContent>
            </Card>

            <Grid container spacing={3} className={classes.contentGrid}>
              <Grid item xs={12} md={6}>
                <Card className={classes.sectionCard}>
                  <CardHeader
                    avatar={<VerifiedUserOutlinedIcon color="primary" />}
                    title="ประกันภัยรถ"
                  />
                  <Divider />
                  <CardContent>
                    <Grid container spacing={1}>
                      <InfoField label="บริษัทประกันภัย" value={vehicle.INRC_NAME} />
                      <InfoField label="เลขที่กรมธรรม์" value={vehicle.INRC_POLICY_NO} />
                      <InfoField label="วันสิ้นสุดความคุ้มครอง" value={<ExpiryBadge status={evaluateExpiryDate(vehicle.INRC_EXP_DATE)} />} />
                    </Grid>
                    <DocumentStatus key={`${id}-${canViewDocuments}`} type="insurance" available={documents.insurance} vehicleId={canViewDocuments ? vehicle.ID : null} />
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={6}>
                <Card className={classes.sectionCard}>
                  <CardHeader
                    avatar={<SecurityOutlinedIcon color="primary" />}
                    title="ประกันภัยภาคบังคับ (พ.ร.บ.)"
                  />
                  <Divider />
                  <CardContent>
                    <Grid container spacing={1}>
                      <InfoField label="บริษัทประกันภัย" value={vehicle.ACT_NAME} />
                      <InfoField label="เลขที่กรมธรรม์" value={vehicle.ACT_POLICY_NO} />
                      <InfoField label="วันสิ้นสุดความคุ้มครอง" value={<ExpiryBadge status={evaluateExpiryDate(vehicle.ACT_EXP_DATE)} />} />
                    </Grid>
                    <DocumentStatus key={`${id}-${canViewDocuments}`} type="act" available={documents.act} vehicleId={canViewDocuments ? vehicle.ID : null} />
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={6}>
                <Card className={classes.sectionCard}>
                  <CardHeader
                    avatar={<AttachMoneyOutlinedIcon color="primary" />}
                    title="ภาษีรถประจำปี"
                  />
                  <Divider />
                  <CardContent>
                    <Grid container spacing={1}>
                      <InfoField label="วันที่ตรวจสภาพรถ" value={formatDate(vehicle.VH_CHECKUP_DATE)} />
                      <InfoField label="วันหมดอายุภาษีรถ" value={<ExpiryBadge status={evaluateExpiryDate(vehicle.TAX_EXP_DATE)} />} />
                      <InfoField label="วันที่ยื่นชำระภาษี" value={formatDate(vehicle.TAX_PAY_DATE)} />
                      <InfoField label="เลขที่อ้างอิง" value={vehicle.TAX_REF_NO} />
                    </Grid>
                    <DocumentStatus key={`${id}-${canViewDocuments}`} type="tax" available={documents.tax} vehicleId={canViewDocuments ? vehicle.ID : null} />
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={6}>
                <Card className={classes.sectionCard}>
                  <CardHeader
                    avatar={<PersonOutlineOutlinedIcon color="primary" />}
                    title="ข้อมูลเจ้าของรถ"
                  />
                  <Divider />
                  <CardContent>
                    <Grid container spacing={1}>
                      <InfoField label="ชื่อเจ้าของรถ" value={vehicle.OWNER_NAME} />
                      <InfoField label="เบอร์โทรศัพท์" value={vehicle.OWNER_TEL} />
                      <InfoField label="ที่อยู่" sm={12} value={<span className={classes.ownerAddress}>{formatVehicleAddress(vehicle)}</span>} />
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12}>
                <Card className={classes.sectionCard}>
                  <CardHeader
                    avatar={<SettingsOutlinedIcon color="primary" />}
                    title="การตรวจสภาพรถกลางปี"
                  />
                  <Divider />
                  <CardContent>
                    {vehicle.VH_MIDYEAR_CHECKUP_DATE ? (
                      <Grid container spacing={1}>
                        <InfoField label="วันที่ตรวจสภาพ" value={formatDate(vehicle.VH_MIDYEAR_CHECKUP_DATE)} />
                      </Grid>
                    ) : (
                      <Typography color="textSecondary" align="center" variant="body2">
                        ยังไม่มีข้อมูล
                      </Typography>
                    )}
                    {documents.checkup && <DocumentStatus key={`${id}-${canViewDocuments}`} type="checkup" available />}
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </>
        )}
      </Container>
    </Page>
  );
}

export default VehicleDetailView;
