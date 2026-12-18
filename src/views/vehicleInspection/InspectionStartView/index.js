import React, { useEffect, useState } from 'react';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import { Box, CircularProgress } from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import InspectionWorkflowView from '../InspectionWorkflowView';
import { listInspectionRounds } from '../inspectionRoundService';

/** /rounds/:roundId/inspect: the workflow with the plan's round chosen ("เริ่มตรวจเช็ค"). */
function InspectionStartView() {
  const history = useHistory();
  const { roundId } = useParams();
  const planId = Number(new URLSearchParams(useLocation().search).get('planId')) || null;
  const [state, setState] = useState({ status: 'loading', round: null });

  useEffect(() => {
    let active = true;
    listInspectionRounds()
      .then((rounds) => {
        const round = rounds.find((item) => item.id === Number(roundId));
        if (active) setState({ status: round ? 'ready' : 'missing', round: round || null });
      })
      .catch(() => { if (active) setState({ status: 'error', round: null }); });
    return () => { active = false; };
  }, [roundId]);

  if (state.status === 'ready') {
    return (
      <InspectionWorkflowView
        initialRound={state.round}
        planId={planId}
        onBackToRounds={() => history.goBack()}
      />
    );
  }
  return (
    <Page title="ตรวจเช็คยานพาหนะ">
      <Box p={3} display="flex" justifyContent="center">
        {state.status === 'loading' && <CircularProgress aria-label="กำลังโหลดรอบการตรวจ" />}
        {state.status === 'missing' && <Alert severity="error">ไม่พบรอบการตรวจนี้</Alert>}
        {state.status === 'error' && <Alert severity="error">โหลดรอบการตรวจไม่สำเร็จ กรุณาลองใหม่</Alert>}
      </Box>
    </Page>
  );
}

export default InspectionStartView;
