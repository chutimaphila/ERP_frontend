import React from 'react';
import { Box, Button, Container, Typography } from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { ArrowLeft } from 'react-feather';
import { useHistory } from 'react-router-dom';
import Page from 'src/components/Page';
import DriverWriteDialog from 'src/components/DriverWriteDialog';
import useDriverPermissionFreshness from 'src/auth/useDriverPermissionFreshness';

export default function DriverCreateView() {
  const history = useHistory();
  const { user, profileReady, refreshPermissions } = useDriverPermissionFreshness();
  const back = () => history.push('/app/master-data/drivers');
  return (
    <Page title="ลงทะเบียนพนักงานขับรถใหม่">
      <Container maxWidth="xl">
        <Box py={3}>
          <Button startIcon={<ArrowLeft size={16} />} onClick={back}>ทะเบียนข้อมูลพนักงานขับรถ</Button>
          <Box my={3}><Typography variant="h3">ลงทะเบียนพนักงานขับรถใหม่</Typography></Box>
          {profileReady && (user?.role === 'AdminIT' && user.permissions?.includes('driver.create')
            ? <DriverWriteDialog action="create" refreshPermissions={refreshPermissions} onClose={back} onSaved={() => history.replace('/app/master-data/drivers')} />
            : <Alert severity="error">ไม่มีสิทธิ์ลงทะเบียนพนักงานขับรถ</Alert>)}
        </Box>
      </Container>
    </Page>
  );
}
