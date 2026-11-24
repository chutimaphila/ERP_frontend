import React, { useState, useEffect, useCallback } from 'react';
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
  Grid,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import {
  ArrowLeft as BackIcon,
  FileText as PdfIcon,
  User as UserIcon
} from 'react-feather';
import Page from 'src/components/Page';
import Label from 'src/components/Label';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import { getDriverByCode, buildFullName } from 'src/services/driverService';
import { exportSingleDriverPdf } from 'src/utils/exportDriverPdf';
import {
  evaluateExpiryDate,
  evaluateLicense,
  ExpiryBadge
} from 'src/utils/expiryDate';
const useStyles = makeStyles(theme => ({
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
  fieldLabel: {
    fontWeight: 600,
    width: '38%',
    color: theme.palette.text.secondary
  }
}));

function InfoRow({ label, value }) {
  const classes = useStyles();
  return (
    <TableRow>
      <TableCell className={classes.fieldLabel}>{label}</TableCell>
      <TableCell>{value || '-'}</TableCell>
    </TableRow>
  );
}

function DocumentBadge({ fileName }) {
  if (fileName && String(fileName).trim() !== '') {
    return <Label color="success">มีเอกสาร ({fileName})</Label>;
  }
  return <Label color="error">ยังไม่มีข้อมูล</Label>;
}

function DriverDetailView() {
  const classes = useStyles();
  const history = useHistory();
  const { employeeCode } = useParams();
  const isMountedRef = useIsMountedRef();

  const [driver, setDriver] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const { code } = useParams();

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
  const fullNameEn =
    [driver.EnglishTitlename, driver.EnglishFirstname, driver.EnglishLastname]
      .filter(Boolean)
      .join(' ') || '-';

  const fullAddress =
    [
      driver.ADDRESS,
      driver.DISTRICTS ? `ต.${driver.DISTRICTS}` : '',
      driver.AMPHURES ? `อ.${driver.AMPHURES}` : '',
      driver.PROVINCES ? `จ.${driver.PROVINCES}` : '',
      driver.ZIPCODE
    ]
      .filter(Boolean)
      .join(' ') || '-';

  const licenseStatus = evaluateLicense(driver.DRIVER_LC_EXP);
  const idCardStatus = evaluateExpiryDate(driver.IDCARD_EXP, 30);

  return (
    <Page
      className={classes.root}
      title={`รายละเอียดพนักงานขับรถ - ${fullNameTh}`}
    >
      <Container maxWidth="lg">
        {/* Header Bar */}
        <Grid container justify="space-between" alignItems="center" spacing={2}>
          <Grid item>
            <Button
              startIcon={<BackIcon size={16} />}
              onClick={handleBack}
              style={{ marginBottom: 8 }}
            >
              กลับไปทะเบียนรายชื่อ
            </Button>
            <Box display="flex" alignItems="center">
              <Avatar className={classes.avatar}>
                <UserIcon size={32} />
              </Avatar>
              <Box ml={2}>
                <Typography variant="h3" color="textPrimary">
                  {fullNameTh}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  รหัสพนักงาน: <strong>{driver.EMPLOYEE_CODE}</strong> |
                  ตำแหน่ง: <strong>{driver.POSIT || '-'}</strong>
                </Typography>
              </Box>
            </Box>
          </Grid>

          <Grid item>
            <Button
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
            <Grid item xs={12} md={6}>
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
                      <InfoRow label="รหัสบัตร RFID" value={driver.RFID} />
                      <InfoRow label="ชื่อ-นามสกุล (ไทย)" value={fullNameTh} />
                      <InfoRow
                        label="ชื่อ-นามสกุล (อังกฤษ)"
                        value={fullNameEn}
                      />
                      <InfoRow
                        label="ประเภทพนักงาน"
                        value={driver.EMPLOYEE_TYPE}
                      />
                      <InfoRow label="ตำแหน่ง (POSIT)" value={driver.POSIT} />
                      <InfoRow label="เบอร์โทรศัพท์" value={driver.TEL} />
                      <InfoRow label="วันที่เริ่มงาน" value={driver.REGISTOR} />
                      <InfoRow
                        label="ลูกค้า / โรงงานที่สังกัด"
                        value={driver.M_CUSTOMER || driver.FACTORY_NAME}
                      />
                      <InfoRow
                        label="ทะเบียนรถประจำ"
                        value={driver.VH_REGIS_PLATE}
                      />
                      <InfoRow
                        label="ที่อยู่ตามทะเบียนบ้าน"
                        value={fullAddress}
                      />
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </Grid>

            {/* 2. ใบขับขี่ สุขภาพ และเอกสารสำคัญ */}
            <Grid item xs={12} md={6}>
              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <Card>
                    <CardHeader title="2. ข้อมูลใบอนุญาตขับขี่และบัตรประชาชน" />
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
                            label="วันที่ออกใบขับขี่"
                            value={driver.DRIVER_LC_ISSUE}
                          />
                          <InfoRow
                            label="สถานที่ออกใบขับขี่"
                            value={driver.DRIVER_LC_ISSUE_LOCA}
                          />
                          <InfoRow
                            label="วันหมดอายุใบขับขี่"
                            value={<ExpiryBadge status={licenseStatus} />}
                          />
                          <InfoRow
                            label="วันหมดอายุบัตรประชาชน"
                            value={<ExpiryBadge status={idCardStatus} />}
                          />
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12}>
                  <Card>
                    <CardHeader title="3. สุขภาพและสถานะเอกสารประกอบ" />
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
                            value={
                              <DocumentBadge
                                fileName={driver.HEALTHCHECKUP_NAME}
                              />
                            }
                          />
                          <InfoRow
                            label="สำเนาบัตรประชาชน"
                            value={
                              <DocumentBadge fileName={driver.IDCARD_NAME} />
                            }
                          />
                          <InfoRow
                            label="สำเนาใบขับขี่"
                            value={
                              <DocumentBadge
                                fileName={driver.DRIVINGLICENSE_NAME}
                              />
                            }
                          />
                          <InfoRow
                            label="ประวัติอาชญากรรม"
                            value={
                              <DocumentBadge
                                fileName={driver.CRIMINALRECORD_NAME}
                              />
                            }
                          />
                          <InfoRow
                            label="อัปเดตข้อมูลล่าสุด"
                            value={driver.UDATE}
                          />
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
            </Grid>
          </Grid>
        </Box>
      </Container>
    </Page>
  );
}

export default DriverDetailView;
