import React from 'react';
import PropTypes from 'prop-types';
import { Box, Container, makeStyles } from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import useSessionState from 'src/hooks/useSessionState';
import { canCompareTrips } from 'src/utils/permissions';
import ComparePanel from './ComparePanel';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  }
}));

/** ACCOUNT's "ตารางเทียบจำนวนเที่ยว": the totals Operation sent from "สรุปเที่ยววิ่ง". */
function TripCompareView({ module }) {
  const classes = useStyles();
  const { user, profileReady } = useNavigationProfile();
  const canRead = profileReady && canCompareTrips(user);
  const [company, setCompany] = useSessionState('trip-compare.company', null);

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description="ยอดเที่ยวที่ Operation ส่งให้บัญชีแล้ว วันที่ยังไม่ส่งจะยังไม่แสดงยอด"
        />
        {profileReady && !canRead && (
          <Box mt={2}><Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้</Alert></Box>
        )}
        {canRead && <ComparePanel company={company} onCompany={setCompany} sentOnly />}
      </Container>
    </Page>
  );
}

TripCompareView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default TripCompareView;
