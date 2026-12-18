import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  ExpansionPanel as Accordion,
  ExpansionPanelDetails as AccordionDetails,
  ExpansionPanelSummary as AccordionSummary,
  Box, Button, Card, CardContent,
  Dialog, DialogActions, DialogContent, DialogTitle, Divider, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import Autocomplete from '@material-ui/lab/Autocomplete';
import ExpandMoreIcon from '@material-ui/icons/ExpandMore';
import ExpandLessIcon from '@material-ui/icons/ExpandLess';
import CheckCircleOutlineIcon from '@material-ui/icons/CheckCircleOutline';
import CheckIcon from '@material-ui/icons/Check';
import CloseIcon from '@material-ui/icons/Close';
import AddIcon from '@material-ui/icons/Add';
import DeleteOutlineIcon from '@material-ui/icons/DeleteOutline';
import FormatListBulletedOutlinedIcon from '@material-ui/icons/FormatListBulletedOutlined';
import SettingsOutlinedIcon from '@material-ui/icons/SettingsOutlined';
import WbIncandescentOutlinedIcon from '@material-ui/icons/WbIncandescentOutlined';
import SecurityOutlinedIcon from '@material-ui/icons/SecurityOutlined';
import WarningOutlinedIcon from '@material-ui/icons/WarningOutlined';
import GpsFixedOutlinedIcon from '@material-ui/icons/GpsFixedOutlined';
import ImageAttachments from './ImageAttachments';
import { getChecklistGroupProgress, isMeaningfulText } from './inspectionValidation';

const problemTypeSuggestions = [
  'ชำรุด', 'เสื่อมสภาพ', 'ไม่สามารถใช้งานได้', 'อุปกรณ์ไม่ครบ', 'ไม่ตรงตามมาตรฐาน', 'อื่น ๆ'
];

const checklistGroupIcons = {
  'engine-transmission': SettingsOutlinedIcon,
  'electrical-tires': WbIncandescentOutlinedIcon,
  'safety-cabin': SecurityOutlinedIcon,
  'emergency-equipment': WarningOutlinedIcon,
  'tracking-age': GpsFixedOutlinedIcon
};

const useStyles = makeStyles((theme) => ({
  group: { marginBottom: theme.spacing(1.5), border: `1px solid ${theme.palette.divider}`, borderRadius: theme.spacing(1) },
  groupSummary: {
    minHeight: 56,
    '& .MuiExpansionPanelSummary-content': { margin: theme.spacing(1.5, 0) }
  },
  groupTitle: { flex: '1 1 auto', minWidth: 0, overflowWrap: 'anywhere' },
  groupHeading: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    minWidth: 0,
    flex: '1 1 auto'
  },
  groupIcon: { color: theme.palette.primary.main, flexShrink: 0 },
  groupCount: { color: theme.palette.text.secondary, whiteSpace: 'nowrap', marginLeft: theme.spacing(1) },
  completedIcon: { color: theme.palette.success.main, marginLeft: theme.spacing(1) },
  groupDetails: {
    display: 'block',
    padding: theme.spacing(2),
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(1.5) }
  },
  collapseAction: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: theme.spacing(2),
    paddingTop: theme.spacing(1.5),
    borderTop: `1px solid ${theme.palette.divider}`
  },
  collapseButton: { minHeight: 44 },
  item: { padding: theme.spacing(2, 0), minWidth: 0 },
  itemHeader: {
    display: 'flex', gap: theme.spacing(1.5), alignItems: 'flex-start', minWidth: 0
  },
  itemNumber: {
    flex: '0 0 28px',
    height: 28,
    borderRadius: '50%',
    backgroundColor: theme.palette.action.hover,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 600
  },
  itemLabel: { minWidth: 0, overflowWrap: 'anywhere', flex: '1 1 auto' },
  criteria: { marginTop: theme.spacing(0.25), color: theme.palette.text.secondary, overflowWrap: 'anywhere' },
  resultButtons: {
    display: 'flex', gap: theme.spacing(1), marginTop: theme.spacing(1.5), width: '100%'
  },
  // no transition and no tap delay: the chosen color shows on the first tap.
  // touch-action: manipulation drops the browser's double-tap-zoom wait on phones.
  resultButton: {
    flex: '1 1 50%', minHeight: 48, textTransform: 'none', transition: 'none', touchAction: 'manipulation'
  },
  // hover repeats the base color: on phones hover sticks after a tap and showed MUI's grey
  passSelected: {
    color: '#1b5e20',
    backgroundColor: '#c8e6c9',
    '&:hover, &:focus, &:active': { backgroundColor: '#c8e6c9' }
  },
  failSelected: {
    color: '#b71c1c',
    backgroundColor: '#ffcdd2',
    '&:hover, &:focus, &:active': { backgroundColor: '#ffcdd2' }
  },
  defectForm: {
    marginTop: theme.spacing(2),
    padding: theme.spacing(1.5),
    borderRadius: theme.spacing(1),
    backgroundColor: theme.palette.background.default,
    border: `1px solid ${theme.palette.divider}`
  },
  additionCard: { marginTop: theme.spacing(2), minWidth: 0 },
  additionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    '& > :first-child': { marginRight: theme.spacing(1.5), minWidth: 0 }
  },
  // each addition sits in its own soft box; child margins instead of flex gap
  additionEntry: {
    marginTop: theme.spacing(2),
    padding: theme.spacing(1.5, 1.5, 2),
    borderRadius: 10,
    border: `1px solid ${theme.palette.divider}`,
    backgroundColor: '#FAFBFC',
    minWidth: 0
  },
  additionTitle: { fontWeight: 700 },
  additionField: { marginTop: theme.spacing(2) },
  action: { minHeight: 44, flexShrink: 0 }
}));

function ChecklistItem({
  item, answer, showValidationErrors, onSetResult, onUpdateFailure,
  onAddAttachments, onRemoveAttachment, processing, attachmentError
}) {
  const classes = useStyles();
  const [confirmPass, setConfirmPass] = useState(false);
  const hasDefectData = Boolean(isMeaningfulText(answer.problemType)
    || isMeaningfulText(answer.description) || answer.attachments.length);
  const setPass = () => {
    if (answer.result === 'FAIL' && hasDefectData) setConfirmPass(true);
    else onSetResult(item.id, 'PASS', true);
  };

  return (
    <Box className={classes.item} data-checklist-item={item.id}>
      <Box className={classes.itemHeader}>
        <Typography className={classes.itemNumber} variant="caption">{item.id}</Typography>
        <Box className={classes.itemLabel}>
          <Typography variant="body1">{item.label}</Typography>
          {item.criteria && <Typography className={classes.criteria} variant="caption">{item.criteria}</Typography>}
        </Box>
      </Box>
      <Box className={classes.resultButtons} role="group" aria-label={`ผลตรวจข้อ ${item.id}`}>
        <Button
          className={`${classes.resultButton} ${answer.result === 'PASS' ? classes.passSelected : ''}`}
          variant={answer.result === 'PASS' ? 'contained' : 'outlined'}
          aria-pressed={answer.result === 'PASS'}
          onClick={setPass}
          disableRipple
          disableElevation
          startIcon={<CheckIcon />}
        >
          ผ่าน
        </Button>
        <Button
          className={`${classes.resultButton} ${answer.result === 'FAIL' ? classes.failSelected : ''}`}
          variant={answer.result === 'FAIL' ? 'contained' : 'outlined'}
          aria-pressed={answer.result === 'FAIL'}
          onClick={() => onSetResult(item.id, 'FAIL', false)}
          disableRipple
          disableElevation
          startIcon={<CloseIcon />}
        >
          ไม่ผ่าน
        </Button>
      </Box>
      {answer.result === 'FAIL' && (
        <Box className={classes.defectForm}>
          <Typography variant="subtitle2" gutterBottom>รายละเอียดข้อที่ไม่ผ่าน</Typography>
          <Autocomplete
            freeSolo
            options={problemTypeSuggestions}
            value={answer.problemType}
            onChange={(event, value) => onUpdateFailure(item.id, { problemType: value || '' })}
            onInputChange={(event, value, reason) => {
              if (reason === 'input' || reason === 'clear') onUpdateFailure(item.id, { problemType: value });
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                fullWidth
                size="small"
                variant="outlined"
                label="ประเภทปัญหา"
                margin="dense"
                error={showValidationErrors && !isMeaningfulText(answer.problemType)}
                helperText={showValidationErrors && !isMeaningfulText(answer.problemType)
                  ? 'กรุณาระบุประเภทปัญหา' : 'เลือกจากรายการหรือพิมพ์ประเภทปัญหา'}
              />
            )}
          />
          <TextField
            fullWidth
            multiline
            rows={2}
            size="small"
            variant="outlined"
            margin="dense"
            label="รายละเอียดปัญหา"
            value={answer.description}
            onChange={(event) => onUpdateFailure(item.id, { description: event.target.value })}
            error={showValidationErrors && !isMeaningfulText(answer.description)}
            helperText={showValidationErrors && !isMeaningfulText(answer.description)
              ? 'กรุณาระบุรายละเอียดปัญหา' : ''}
          />
          {onAddAttachments && (
            <Box mt={1.5}>
              <ImageAttachments
                attachments={answer.attachments}
                onAddFiles={(files) => onAddAttachments('checklist', item.id, files)}
                onRemove={(attachmentId) => onRemoveAttachment('checklist', item.id, attachmentId)}
                processing={processing}
                error={attachmentError}
              />
            </Box>
          )}
        </Box>
      )}
      <Dialog open={confirmPass} onClose={() => setConfirmPass(false)}>
        <DialogTitle>เปลี่ยนผลตรวจเป็นผ่าน?</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">
            รายละเอียดปัญหาและรูปภาพของข้อนี้จะถูกล้าง เพื่อไม่ให้ข้อมูลข้อบกพร่อง
            ที่ซ่อนอยู่ถูกส่งในผลตรวจ
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmPass(false)}>ยกเลิก</Button>
          <Button color="primary" onClick={() => { onSetResult(item.id, 'PASS', true); setConfirmPass(false); }}>
            เปลี่ยนเป็นผ่านและล้างข้อมูลปัญหา
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

ChecklistItem.propTypes = {
  item: PropTypes.object.isRequired,
  answer: PropTypes.object.isRequired,
  showValidationErrors: PropTypes.bool.isRequired,
  onSetResult: PropTypes.func.isRequired,
  onUpdateFailure: PropTypes.func.isRequired,
  // without these the item has no photo section (new subcontract registration)
  onAddAttachments: PropTypes.func,
  onRemoveAttachment: PropTypes.func,
  processing: PropTypes.bool.isRequired,
  attachmentError: PropTypes.string
};
ChecklistItem.defaultProps = { attachmentError: '', onAddAttachments: null, onRemoveAttachment: null };

export function ChecklistGroup({
  group, results, expanded, onToggle, showValidationErrors, onSetResult,
  onUpdateFailure, onAddAttachments, onRemoveAttachment, processingKeys, attachmentErrors
}) {
  const classes = useStyles();
  const progress = getChecklistGroupProgress(group, results);
  const GroupIcon = checklistGroupIcons[group.id] || FormatListBulletedOutlinedIcon;
  return (
    <Accordion className={classes.group} expanded={expanded} onChange={onToggle}>
      <AccordionSummary className={classes.groupSummary} expandIcon={<ExpandMoreIcon />}>
        <Box className={classes.groupHeading}>
          <GroupIcon className={classes.groupIcon} fontSize="small" />
          <Typography className={classes.groupTitle} variant="subtitle1">{group.title}</Typography>
        </Box>
        <Typography className={classes.groupCount} variant="caption">
          {progress.answered}
          /
          {progress.total}
        </Typography>
        {progress.complete && <CheckCircleOutlineIcon className={classes.completedIcon} fontSize="small" aria-label="ตรวจครบแล้ว" />}
      </AccordionSummary>
      <AccordionDetails className={classes.groupDetails}>
        {group.items.map((item, index) => (
          <React.Fragment key={item.id}>
            {index > 0 && <Divider />}
            <ChecklistItem
              item={item}
              answer={results[item.id]}
              showValidationErrors={showValidationErrors}
              onSetResult={onSetResult}
              onUpdateFailure={onUpdateFailure}
              onAddAttachments={onAddAttachments}
              onRemoveAttachment={onRemoveAttachment}
              processing={processingKeys.has(`checklist-${item.id}`)}
              attachmentError={attachmentErrors[`checklist-${item.id}`] || ''}
            />
          </React.Fragment>
        ))}
        <Box className={classes.collapseAction}>
          <Button
            className={classes.collapseButton}
            color="primary"
            onClick={() => onToggle(null, false)}
            startIcon={<ExpandLessIcon />}
            aria-label={`ย่อรายการตรวจ ${group.title}`}
          >
            ย่อรายการ
          </Button>
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}

ChecklistGroup.propTypes = {
  group: PropTypes.object.isRequired,
  results: PropTypes.object.isRequired,
  expanded: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
  showValidationErrors: PropTypes.bool.isRequired,
  onSetResult: PropTypes.func.isRequired,
  onUpdateFailure: PropTypes.func.isRequired,
  onAddAttachments: PropTypes.func,
  onRemoveAttachment: PropTypes.func,
  processingKeys: PropTypes.instanceOf(Set).isRequired,
  attachmentErrors: PropTypes.object.isRequired
};
ChecklistGroup.defaultProps = { onAddAttachments: null, onRemoveAttachment: null };

export function AdditionSection({
  additions, onAdd, onUpdate, onRemove, onAddAttachments,
  onRemoveAttachment, showValidationErrors, processingKeys, attachmentErrors
}) {
  const classes = useStyles();
  return (
    <Card className={classes.additionCard}>
      <CardContent>
        <Box className={classes.additionHeader}>
          <Box>
            <Typography variant="h6">Addition</Typography>
            <Typography variant="body2" color="textSecondary">รายการตรวจเพิ่มเติม (ถ้ามี)</Typography>
          </Box>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<AddIcon />}
            onClick={onAdd}
            className={classes.action}
          >
            เพิ่มรายการ
          </Button>
        </Box>
        {additions.map((addition, index) => {
          const key = `addition-${addition.id}`;
          const incomplete = showValidationErrors
            && (!isMeaningfulText(addition.name) || !isMeaningfulText(addition.description));
          return (
            <Box className={classes.additionEntry} key={addition.id}>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Typography variant="subtitle2" className={classes.additionTitle}>
                  {`รายการเพิ่มเติม ${index + 1}`}
                </Typography>
                <Button
                  className={classes.action}
                  color="secondary"
                  startIcon={<DeleteOutlineIcon />}
                  onClick={() => onRemove(addition.id)}
                  aria-label={`ลบรายการเพิ่มเติม ${index + 1}`}
                >
                  ลบรายการ
                </Button>
              </Box>
              <TextField
                className={classes.additionField}
                fullWidth
                size="small"
                variant="outlined"
                label="รายการที่ต้องแก้ไข"
                value={addition.name}
                onChange={(event) => onUpdate(addition.id, { name: event.target.value })}
                error={incomplete && !isMeaningfulText(addition.name)}
                helperText={incomplete && !isMeaningfulText(addition.name) ? 'กรุณาระบุรายการ' : ''}
              />
              <TextField
                className={classes.additionField}
                fullWidth
                multiline
                rows={2}
                size="small"
                variant="outlined"
                label="รายละเอียด"
                value={addition.description}
                onChange={(event) => onUpdate(addition.id, { description: event.target.value })}
                error={incomplete && !isMeaningfulText(addition.description)}
                helperText={incomplete && !isMeaningfulText(addition.description) ? 'กรุณาระบุรายละเอียด' : ''}
              />
              <Box mt={2}>
                <ImageAttachments
                  attachments={addition.attachments}
                  onAddFiles={(files) => onAddAttachments('addition', addition.id, files)}
                  onRemove={(attachmentId) => onRemoveAttachment('addition', addition.id, attachmentId)}
                  processing={processingKeys.has(key)}
                  error={attachmentErrors[key] || ''}
                />
              </Box>
            </Box>
          );
        })}
      </CardContent>
    </Card>
  );
}

AdditionSection.propTypes = {
  additions: PropTypes.array.isRequired,
  onAdd: PropTypes.func.isRequired,
  onUpdate: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
  onAddAttachments: PropTypes.func.isRequired,
  onRemoveAttachment: PropTypes.func.isRequired,
  showValidationErrors: PropTypes.bool.isRequired,
  processingKeys: PropTypes.instanceOf(Set).isRequired,
  attachmentErrors: PropTypes.object.isRequired
};

export default ChecklistItem;
