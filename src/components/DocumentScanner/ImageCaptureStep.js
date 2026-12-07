/* eslint-disable max-len */
import React, { useRef } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@material-ui/core';
import { Image as ImageIcon } from 'react-feather';

function ImageCaptureStep({ disabled, onSelectFile }) {
  const imageInput = useRef(null);
  const handleChange = (event) => {
    const input = event.currentTarget;
    const [file] = input.files || [];
    input.value = '';
    if (file) onSelectFile(file);
  };
  return (
    <Box>
      <Typography variant="body1" gutterBottom>
        เลือกภาพจากคลังภาพหรือถ่ายภาพเอกสาร
      </Typography>
      <Typography variant="body2" color="textSecondary" gutterBottom>
        รองรับ PNG และ JPEG ขนาดไฟล์ต้นฉบับไม่เกิน 50 MiB เลือกภาพหรือถ่ายภาพได้ตามตัวเลือกของอุปกรณ์
      </Typography>
      <input
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
        hidden
        onChange={handleChange}
      />
      <Box display="flex" flexWrap="wrap" gridGap={8}>
        <Button
          variant="outlined"
          disabled={disabled}
          startIcon={<ImageIcon size={18} />}
          onClick={() => imageInput.current && imageInput.current.click()}
        >
          เพิ่มรูปภาพลายเซ็น
        </Button>
      </Box>
    </Box>
  );
}

ImageCaptureStep.propTypes = {
  disabled: PropTypes.bool,
  onSelectFile: PropTypes.func.isRequired
};
ImageCaptureStep.defaultProps = { disabled: false };

export default ImageCaptureStep;
