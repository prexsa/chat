import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import Portal from '@mui/material/Portal';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';

import { useChat } from '../../context/SocketContext';

export default function CustomSnackbar() {
  const [snackOpen, setSnackOpen] = useState(false);
  const { feedbackText, setFeedbackText } = useChat();

  // Listens for feedbacktext to pop up snackbar
  useEffect(() => {
    // console.log({ feedbackText });
    if (feedbackText == '') setSnackOpen(false);
    if (feedbackText != '') setSnackOpen(true);
  }, [feedbackText]);

  const handleClose = (event, reason) => {
    // console.log('closing');
    if (reason === 'clickaway') {
      return;
    }
    setFeedbackText('');
    setSnackOpen(false);
  };

  return (
    <ChildSnackbar
      open={snackOpen}
      handleClose={handleClose}
      message={feedbackText}
    />
  );
}

/*
CustomSnackbar.propTypes = {
  open: PropTypes.bool,
  handleClose: PropTypes.func,
  handleReopen: PropTypes.func,
  message: PropTypes.string,
  severity: PropTypes.string,
  variant: PropTypes.string,
};
*/

const ChildSnackbar = ({ open, handleClose, message }) => {
  const action = (
    <React.Fragment>
      <Button color="secondary" size="small" onClick={handleClose}>
        UNDO
      </Button>
      <IconButton
        size="small"
        aria-label="close"
        color="inherit"
        onClick={handleClose}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </React.Fragment>
  );

  /*
   * Inorder for snackbar to pop up while dialog is also active,
   * wrap component in a portal and set zIndex above 1300, dialog zIndex is 1300
   */
  return (
    <Portal>
      <Snackbar
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }} // pop-up position
        open={open}
        autoHideDuration={3000}
        message={message}
        onClose={handleClose}
        action={action}
        sx={{ zIndex: 2000 }}
        slotProps={{
          content: {
            // styling for snackbar
            sx: {
              backgroundColor: 'white',
              color: 'black',
            },
          },
        }}
      />
    </Portal>
  );
};

ChildSnackbar.propTypes = {
  open: PropTypes.bool,
  handleClose: PropTypes.func,
  message: PropTypes.string,
};
