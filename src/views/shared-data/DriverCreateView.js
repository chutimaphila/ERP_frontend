import React from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Container, Typography } from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { ArrowLeft } from 'react-feather';
import { useHistory } from 'react-router-dom';
import Page from 'src/components/Page';
import DriverWriteDialog from 'src/components/DriverWriteDialog';
import useDriverPermissionFreshness from 'src/auth/useDriverPermissionFreshness';
import REGISTRIES from './DriverListView/registries';

export default function DriverCreateView({ registry }) {
  const history = useHistory();
  const config = REGISTRIES[registry];
  const { user, profileReady, refreshPermissions } = useDriverPermissionFreshness();
  const back = () => history.push(config.basePath);
  const heading = `ลงทะเบียน${config.title.replace(/^ข้อมูล/, '')}ใหม่`;
  return (
    <Page title={heading}>
      <Container maxWidth="xl">
        <Box py={3}>
          <Button startIcon={<ArrowLeft size={16} />} onClick={back}>{config.title}</Button>
          <Box my={3}><Typography variant="h3">{heading}</Typography></Box>
          {profileReady && (user?.permissions?.includes(`${registry}.create`)
            ? (
              <DriverWriteDialog
                action="create"
                registry={registry}
                refreshPermissions={refreshPermissions}
                onClose={back}
                onSaved={() => history.replace(config.basePath)}
              />
            )
            : <Alert severity="error">{`ไม่มีสิทธิ์${heading}`}</Alert>)}
        </Box>
      </Container>
    </Page>
  );
}

DriverCreateView.propTypes = { registry: PropTypes.oneOf(['driver', 'employee']) };
DriverCreateView.defaultProps = { registry: 'driver' };
