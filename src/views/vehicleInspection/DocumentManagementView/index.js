import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory, useLocation } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  InputAdornment,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import ArrowBackIcon from '@material-ui/icons/ArrowBack';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import SearchOutlinedIcon from '@material-ui/icons/SearchOutlined';
import { Alert, Autocomplete } from '@material-ui/lab';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import {
  DOCUMENT_SCOPES, getDocumentTemplateCode, getSignatureSlots
} from '../documentManagementUtils';
import {
  findInspectionHistoryCycleFixture,
  findInspectionHistoryFactoryFixture,
  findInspectionHistoryFixture
} from '../inspectionHistoryFixtures';
import { FactoryDocumentTemplate, IndividualDocumentTemplate } from './DocumentTemplates';
import SignatureScanner from './SignatureScanner';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    boxSizing: 'border-box',
    minHeight: '100%',
    minWidth: 0,
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  header: { marginBottom: theme.spacing(2) },
  action: { minHeight: 40, [theme.breakpoints.down('xs')]: { width: '100%' } },
  workspace: {
    padding: theme.spacing(2),
    backgroundColor: theme.palette.background.default,
    borderRadius: theme.spacing(1.5),
    border: `1px solid ${theme.palette.divider}`
  },
  documentStage: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    minWidth: 0,
    overflow: 'auto',
    padding: theme.spacing(2),
    borderRadius: theme.spacing(1),
    backgroundColor: '#E1E8ED'
  },
  signaturePanel: { height: 'fit-content' },
  factoryFilter: { marginBottom: theme.spacing(2) },
  signatureAccessNote: {
    display: 'block',
    color: theme.palette.error.main,
    marginBottom: theme.spacing(1.5)
  },
  notice: { marginBottom: theme.spacing(2) },
  note: { marginTop: theme.spacing(1) }
}));

function getContextFromLocation(location) {
  if (location.state && location.state.documentContext) return location.state.documentContext;
  const params = new URLSearchParams(location.search);
  const scope = params.get('scope');
  if (!Object.values(DOCUMENT_SCOPES).includes(scope)) return null;
  const context = {
    scope,
    inspectionId: params.get('inspectionId') || '',
    cycleId: params.get('cycleId') || '',
    factoryId: params.get('factoryId') || ''
  };
  if (process.env.NODE_ENV !== 'development') return context;
  if (scope === DOCUMENT_SCOPES.INDIVIDUAL) {
    return { ...context, record: findInspectionHistoryFixture(context.inspectionId) };
  }
  if (scope === DOCUMENT_SCOPES.FACTORY) {
    const records = findInspectionHistoryFactoryFixture(context.cycleId, context.factoryId);
    const firstRecord = records[0];
    return firstRecord ? {
      ...context,
      records,
      factoryName: firstRecord.factoryName,
      year: firstRecord.year,
      roundNumber: firstRecord.roundNumber,
      month: firstRecord.month,
      monthName: firstRecord.monthName,
      inspectionDate: firstRecord.inspectionDate
    } : context;
  }
  const cycle = findInspectionHistoryCycleFixture(context.cycleId);
  return cycle ? { ...context, ...cycle } : context;
}

function getFactoryDocumentId(cycleId, factoryId) {
  return `factory-${cycleId || 'cycle'}-${factoryId || 'factory'}`;
}

function DocumentManagementView() {
  const classes = useStyles();
  const history = useHistory();
  const location = useLocation();
  const context = getContextFromLocation(location);
  const {
    scope, cycleId, inspectionId, factories: suppliedFactories
  } = context || {};
  const factories = context && scope === DOCUMENT_SCOPES.CYCLE
    && Array.isArray(suppliedFactories) ? suppliedFactories : [];
  const firstFactoryId = factories.length > 0 ? String(factories[0].id) : '';
  const [selectedFactoryId, setSelectedFactoryId] = useState(
    firstFactoryId
  );
  const [signaturesByDocument, setSignaturesByDocument] = useState({});

  useEffect(() => {
    setSelectedFactoryId(firstFactoryId);
  }, [cycleId, firstFactoryId]);

  const selectedFactory = useMemo(() => factories.find((factory) => (
    String(factory.id) === selectedFactoryId
  )) || null, [factories, selectedFactoryId]);
  const activeContext = context && scope === DOCUMENT_SCOPES.CYCLE
    ? { ...context, ...(selectedFactory || {}) }
    : context;
  let documentId = '';
  if (context && scope === DOCUMENT_SCOPES.INDIVIDUAL) {
    documentId = `inspection-${inspectionId || 'record'}`;
  } else if (context) {
    documentId = getFactoryDocumentId(cycleId, activeContext.factoryId);
  }
  const signatureSlots = context ? getSignatureSlots(scope) : [];
  const signatures = signaturesByDocument[documentId] || {};
  const activeRecords = activeContext && activeContext.records;
  const hasRecordData = Boolean(activeContext && (
    activeContext.record || (Array.isArray(activeRecords) && activeRecords.length > 0)
  ));
  const hasSyntheticContent = Boolean(
    activeContext && activeContext.record && activeContext.record.isSynthetic
  ) || Boolean(Array.isArray(activeRecords) && activeRecords.some((record) => record.isSynthetic));
  const templateCode = context ? getDocumentTemplateCode(scope) : '';
  let title = 'จัดการเอกสาร';
  let scopeDescription = '';
  if (scope === DOCUMENT_SCOPES.INDIVIDUAL) {
    title = 'จัดการเอกสารรายคัน';
    scopeDescription = 'รายคัน';
  } else if (scope === DOCUMENT_SCOPES.CYCLE) {
    title = 'จัดการเอกสารทั้งรอบ';
    scopeDescription = 'ทุกโรงงานในรอบ';
  } else if (scope === DOCUMENT_SCOPES.FACTORY) {
    title = 'จัดการเอกสารรายโรงงาน';
    scopeDescription = 'รายโรงงาน';
  }
  const contextDescription = context
    ? `${templateCode} · ${scopeDescription}`
    : 'เลือกขอบเขตจากประวัติการตรวจ';

  const updateSignatures = (next) => setSignaturesByDocument((current) => ({
    ...current,
    [documentId]: next
  }));

  return (
    <Page className={classes.root} title={title}>
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="VEHICLE INSPECTION / DOCUMENT MANAGEMENT"
          title={title}
          description={contextDescription}
          icon={<DescriptionOutlinedIcon />}
          actions={(
            <Button
              className={classes.action}
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              onClick={() => history.push('/app/vehicle-inspection/history')}
            >
              กลับประวัติ
            </Button>
          )}
        />

        {!context && (
          <Alert severity="info" className={classes.notice}>
            หน้านี้เปิดเอกสารจากขอบเขตที่เลือกในประวัติการตรวจ
            และยังไม่มีข้อมูลประวัติจริงให้จัดเตรียม
          </Alert>
        )}
        {context && !hasRecordData && (
          <Alert severity="warning" className={classes.notice}>
            ยังไม่มี Inspection History API ข้อมูลในแบบฟอร์มจึงเว้นว่าง
            ลายเซ็นที่เพิ่มจะอยู่ในหน้านี้ชั่วคราวและหายเมื่อรีเฟรชหรือออกจากหน้า
          </Alert>
        )}
        {process.env.NODE_ENV === 'development' && hasSyntheticContent && (
          <Alert severity="warning" className={classes.notice}>
            Development preview: ข้อมูลแบบฟอร์มและลายเซ็นใช้ทดสอบเท่านั้น ไม่ใช่เอกสารจริง
          </Alert>
        )}

        {context && scope === DOCUMENT_SCOPES.CYCLE && factories.length > 0 && (
          <DocumentPanel
            classes={classes}
            context={activeContext}
            documentId={documentId}
            signatures={signatures}
            slots={signatureSlots}
            factories={factories}
            selectedFactoryId={selectedFactoryId}
            onFactoryChange={setSelectedFactoryId}
            onSignaturesChange={updateSignatures}
          />
        )}

        {context && scope !== DOCUMENT_SCOPES.CYCLE && (
          <DocumentPanel
            classes={classes}
            context={activeContext}
            documentId={documentId}
            signatures={signatures}
            slots={signatureSlots}
            onSignaturesChange={updateSignatures}
          />
        )}

        {context && scope === DOCUMENT_SCOPES.CYCLE && factories.length === 0 && (
          <Card><CardContent><Typography color="textSecondary">ยังไม่มีข้อมูลโรงงานและรายการตรวจจริงในรอบนี้</Typography></CardContent></Card>
        )}
      </Box>
    </Page>
  );
}

function DocumentPanel({
  classes,
  context,
  documentId,
  signatures,
  slots,
  factories = [],
  selectedFactoryId = '',
  onFactoryChange,
  onSignaturesChange
}) {
  const { scope, record, records = [] } = context;
  const isIndividual = scope === DOCUMENT_SCOPES.INDIVIDUAL;
  const slotSignatures = slots.reduce((result, slot) => ({
    ...result,
    [slot.id]: signatures[`${documentId}:${slot.id}`]
  }), {});
  return (
    <Box className={classes.workspace}>
      <Grid container spacing={2}>
        <Grid item xs={12} lg={8}>
          <Box className={classes.documentStage}>
            {isIndividual
              ? <IndividualDocumentTemplate record={record || {}} signatures={slotSignatures} />
              : (
                <FactoryDocumentTemplate
                  context={context}
                  records={records}
                  signatures={slotSignatures}
                />
              )}
          </Box>
        </Grid>
        <Grid item xs={12} lg={4}>
          {factories.length > 0 && (
            <Autocomplete
              className={classes.factoryFilter}
              options={factories}
              value={factories.find((factory) => String(factory.id) === selectedFactoryId) || null}
              getOptionLabel={(factory) => factory.name || ''}
              getOptionSelected={(factory, value) => String(factory.id) === String(value.id)}
              onChange={(event, factory) => {
                if (factory && onFactoryChange) onFactoryChange(String(factory.id));
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  fullWidth
                  size="small"
                  variant="outlined"
                  placeholder="พิมพ์ค้นหาโรงงาน..."
                  inputProps={{ ...params.inputProps, 'aria-label': 'ค้นหาโรงงาน' }}
                  InputProps={{
                    ...params.InputProps,
                    startAdornment: (
                      <>
                        <InputAdornment position="start">
                          <SearchOutlinedIcon color="action" />
                        </InputAdornment>
                        {params.InputProps.startAdornment}
                      </>
                    )
                  }}
                />
              )}
            />
          )}
          <Card className={classes.signaturePanel}>
            <CardContent>
              <Typography variant="h5" gutterBottom>ลายเซ็นเอกสาร</Typography>
              <Typography variant="body2" color="textSecondary" paragraph>
                ภาพที่เพิ่มเป็นลายเซ็นประกอบเอกสารเท่านั้น ไม่ใช่ลายเซ็นดิจิทัลหรือการอนุมัติในระบบ
              </Typography>
              <Typography className={classes.signatureAccessNote} variant="body2">
                หมายเหตุ: ผู้ใช้แต่ละบัญชีจะเข้าถึงได้เฉพาะลายเซ็นของตนเองเท่านั้น
              </Typography>
              <SignatureScanner
                documentId={documentId}
                slots={slots}
                signatures={signatures}
                onChange={onSignaturesChange}
              />
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      <Alert className={classes.note} severity="info">
        เอกสารแสดงบนหน้าจอเท่านั้น ยังไม่มีการสร้างหรือดาวน์โหลด PDF
      </Alert>
    </Box>
  );
}

DocumentPanel.propTypes = {
  classes: PropTypes.object.isRequired,
  context: PropTypes.object.isRequired,
  documentId: PropTypes.string.isRequired,
  signatures: PropTypes.object.isRequired,
  slots: PropTypes.arrayOf(PropTypes.object).isRequired,
  factories: PropTypes.arrayOf(PropTypes.object),
  selectedFactoryId: PropTypes.string,
  onFactoryChange: PropTypes.func,
  onSignaturesChange: PropTypes.func.isRequired
};

export default DocumentManagementView;
