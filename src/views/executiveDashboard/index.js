import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Container, Tab, Tabs, makeStyles
} from '@material-ui/core';
import useSessionState from 'src/hooks/useSessionState';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import PaymentDashboard from 'src/views/paymentDashboard';
import ArrangeStatusCard from './ArrangeStatusCard';

/** One tab per dashboard; add the next one here. */
const DASHBOARDS = [
  { id: 'payment', label: 'การเบิกเงิน', Dashboard: PaymentDashboard }
];

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  tabs: { borderBottom: '1px solid #D9E4EB' }
}));

/** "แดชบอร์ดผู้บริหาร": the dashboards of the Managing Director, one per tab. */
function ExecutiveDashboardView({ module }) {
  const classes = useStyles();
  const [tab, setTab] = useSessionState('executive-dashboard.tab', DASHBOARDS[0].id);
  const { Dashboard } = DASHBOARDS.find(({ id }) => id === tab);

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description="ภาพรวมการเบิกเงินของบริษัท และสถานะจัดรถวันนี้"
        />
        <ArrangeStatusCard />
        <Box mt={1}>
          <Tabs
            className={classes.tabs}
            value={tab}
            onChange={(event, value) => setTab(value)}
            indicatorColor="primary"
            textColor="primary"
            variant="scrollable"
            scrollButtons="auto"
            aria-label="เลือกแดชบอร์ด"
          >
            {DASHBOARDS.map(({ id, label }) => (
              <Tab
                key={id}
                value={id}
                label={label}
                id={`dashboard-tab-${id}`}
                aria-controls={`dashboard-panel-${id}`}
              />
            ))}
          </Tabs>
        </Box>
        <div role="tabpanel" id={`dashboard-panel-${tab}`} aria-labelledby={`dashboard-tab-${tab}`}>
          <Dashboard />
        </div>
      </Container>
    </Page>
  );
}

ExecutiveDashboardView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default ExecutiveDashboardView;
