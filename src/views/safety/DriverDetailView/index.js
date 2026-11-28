import React, { useState, useEffect, useCallback } from 'react';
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
  Download as DownloadIcon,
  ArrowLeft as BackIcon,
  FileText as PdfIcon,
  Eye as ViewIcon,
  User as UserIcon
} from 'react-feather';
import Page from 'src/components/Page';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import { getDriverByCode, buildFullName } from 'src/services/driverService';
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

InfoRow.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.node
};

function DriverDetailView() {
  const classes = useStyles();
  const history = useHistory();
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
                            label="วันหมดอายุใบขับขี่"
                            value={<ExpiryBadge status={licenseStatus} />}
                          />
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12}>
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
                            label="สถานะเอกสารตรวจสุขภาพ"
                            value="รอการเชื่อมต่อระบบเอกสาร ERP"
                          />
                          <InfoRow
                            label="การดำเนินการ"
                            value={(
                              <Box display="flex" gridGap={8}>
                                <Button disabled startIcon={<ViewIcon size={16} />}>
                                  ดูเอกสาร
                                </Button>
                                <Button disabled startIcon={<DownloadIcon size={16} />}>
                                  ดาวน์โหลด PDF
                                </Button>
                              </Box>
                            )}
                          />
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>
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
                    <Table size="small">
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
      </Container>
    </Page>
  );
}

export default DriverDetailView;
