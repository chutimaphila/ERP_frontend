import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Container, Tab, Tabs, makeStyles
} from '@material-ui/core';
import useSessionState from 'src/hooks/useSessionState';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import OpAccessView from '../OpAccessView';
import AccountAccessPanel from './AccountAccessPanel';
import ApproverPanel from './ApproverPanel';
import UserAccountPanel from './UserAccountPanel';

const TABS = [
  { id: 'op', label: 'จัดการ OP', Panel: OpAccessView },
  { id: 'account', label: 'จัดการ Account', Panel: AccountAccessPanel },
  { id: 'approvers', label: 'ผู้ดูแลแผนก', Panel: ApproverPanel },
  { id: 'users', label: 'ผู้ใช้งาน', Panel: UserAccountPanel }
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

/** "จัดการสิทธิ์พนักงาน": what the Managing Director allows each person, one tab per department. */
function StaffAccessView({ module }) {
  const classes = useStyles();
  const Icon = module.icon;
  const [tab, setTab] = useSessionState('staff-access.tab', TABS[0].id);

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <SectionHeader
          icon={<Icon />}
          eyebrow={module.sectionTitle}
          title={module.title}
          description="กำหนดหน้าที่ แผนก ตำแหน่ง และผู้อนุมัติของพนักงานแต่ละคน"
        />
        <Box mt={1} mb={2}>
          <Tabs
            className={classes.tabs}
            value={tab}
            onChange={(event, value) => setTab(value)}
            indicatorColor="primary"
            textColor="primary"
            aria-label="เลือกแผนก"
          >
            {TABS.map(({ id, label }) => (
              <Tab key={id} value={id} label={label} id={`access-tab-${id}`} aria-controls={`access-panel-${id}`} />
            ))}
          </Tabs>
        </Box>
        {/* all stay mounted: switching tabs must not drop unsaved choices */}
        {TABS.map(({ id, Panel }) => (
          <div key={id} role="tabpanel" hidden={id !== tab} id={`access-panel-${id}`} aria-labelledby={`access-tab-${id}`}>
            <Panel />
          </div>
        ))}
      </Container>
    </Page>
  );
}

StaffAccessView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default StaffAccessView;
