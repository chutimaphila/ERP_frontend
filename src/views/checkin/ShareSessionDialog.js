import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField,
  Typography
} from '@material-ui/core';
import { Alert, Autocomplete } from '@material-ui/lab';
import { checkinErrorMessage, listShareCandidates, shareSession } from 'src/services/checkinService';

/**
 * Picks, by full name, the users who may scan and tick this round on their own machines.
 * They cannot close, delete or share the round; that stays with whoever may edit it.
 */
function ShareSessionDialog({
  session, csrfToken, onClose, onShared
}) {
  const [candidates, setCandidates] = useState(null);
  const [chosen, setChosen] = useState(session.sharedWith || []);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    listShareCandidates()
      .then((users) => { if (active) setCandidates(users); })
      .catch((loadError) => {
        if (!active) return;
        setCandidates([]);
        setError(checkinErrorMessage(loadError));
      });
    return () => { active = false; };
  }, []);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      onShared(await shareSession(session.id, chosen.map((user) => user.userId), csrfToken));
    } catch (saveError) {
      setError(checkinErrorMessage(saveError));
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={() => !saving && onClose()} fullWidth maxWidth="sm" aria-labelledby="share-session-title">
      <DialogTitle id="share-session-title">แชร์รอบเช็คชื่อ</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="textSecondary" gutterBottom>
          คนที่ได้รับแชร์จะสแกนบัตรและติ๊กชื่อในรอบนี้ได้จากเครื่องของตัวเอง
          แต่ปิด ลบ หรือแชร์รอบต่อไม่ได้
        </Typography>
        {error && <Box my={1}><Alert severity="error">{error}</Alert></Box>}
        <Box mt={2}>
          <Autocomplete
            multiple
            disableCloseOnSelect
            loading={candidates === null}
            loadingText="กำลังโหลดรายชื่อผู้ใช้…"
            noOptionsText="ไม่พบผู้ใช้"
            options={candidates || []}
            value={chosen}
            onChange={(event, value) => setChosen(value)}
            getOptionLabel={(user) => user.name}
            getOptionSelected={(option, value) => option.userId === value.userId}
            renderOption={(user) => (
              <Box>
                <Typography variant="body2">{user.name}</Typography>
                {user.role && <Typography variant="caption" color="textSecondary">{user.role}</Typography>}
              </Box>
            )}
            renderInput={(params) => (
              // eslint-disable-next-line react/jsx-props-no-spreading
              <TextField {...params} variant="outlined" label="ค้นหาผู้ใช้ตามชื่อ" placeholder="พิมพ์ชื่อ" />
            )}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>ยกเลิก</Button>
        <Button
          variant="contained"
          color="primary"
          onClick={save}
          disabled={saving || candidates === null}
          startIcon={saving ? <CircularProgress size={16} /> : null}
        >
          บันทึกการแชร์
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ShareSessionDialog.propTypes = {
  session: PropTypes.shape({
    id: PropTypes.number.isRequired,
    sharedWith: PropTypes.arrayOf(PropTypes.shape({
      userId: PropTypes.number, name: PropTypes.string
    }))
  }).isRequired,
  csrfToken: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onShared: PropTypes.func.isRequired
};

ShareSessionDialog.defaultProps = { csrfToken: '' };

export default ShareSessionDialog;
