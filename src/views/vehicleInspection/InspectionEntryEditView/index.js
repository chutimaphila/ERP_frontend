import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory, useParams } from 'react-router-dom';
import { Box, Typography } from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import InspectionWorkflowView from '../InspectionWorkflowView';
import { loadInspectionDetail, toWorkflowVehicle } from '../inspectionHistoryService';
import useInspectionSession from '../useInspectionSession';

/**
 * /history/:inspectionId/edit edits a saved entry; /history/:inspectionId/correction records a
 * correction entry for the same vehicle and round (linked to the round's first inspection).
 */
function InspectionEntryEditView({ mode }) {
  const history = useHistory();
  const { inspectionId } = useParams();
  const { canWrite } = useInspectionSession();
  const [state, setState] = useState({ status: 'loading', detail: null });

  useEffect(() => {
    let active = true;
    loadInspectionDetail(Number(inspectionId))
      .then((detail) => { if (active) setState({ status: 'ready', detail }); })
      .catch(() => { if (active) setState({ status: 'error', detail: null }); });
    return () => { active = false; };
  }, [inspectionId]);

  if (!canWrite) {
    return (
      <Page title="ผลตรวจ">
        <Box p={3}><Alert severity="warning">บัญชีนี้ดูผลตรวจได้อย่างเดียว</Alert></Box>
      </Page>
    );
  }
  if (state.status !== 'ready') {
    return (
      <Page title="ผลตรวจ">
        <Box p={3}>
          {state.status === 'loading'
            ? <Typography color="textSecondary">กำลังโหลดผลตรวจ...</Typography>
            : <Alert severity="error">ไม่พบผลตรวจนี้ หรือโหลดไม่สำเร็จ</Alert>}
        </Box>
      </Page>
    );
  }

  const { round, entry } = state.detail;
  if (mode === 'edit') {
    return (
      <InspectionWorkflowView
        initialRound={round}
        onBackToRounds={() => history.goBack()}
        editInspection={entry}
      />
    );
  }
  return (
    <InspectionWorkflowView
      initialRound={round}
      onBackToRounds={() => history.goBack()}
      parentInspectionId={entry.parentId === null ? entry.id : entry.parentId}
      initialVehicle={toWorkflowVehicle(entry)}
    />
  );
}

InspectionEntryEditView.propTypes = { mode: PropTypes.oneOf(['edit', 'correction']).isRequired };

export default InspectionEntryEditView;
