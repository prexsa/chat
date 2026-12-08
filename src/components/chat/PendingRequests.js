/* eslint-disable */
import React, { useState, useEffect, useContext } from 'react';
import { Box, Button, Typography } from '@mui/material';
// import { SocketContext, FriendContext } from './Main';
// import CustomSnackbar from './CustomSnackbar';
import { useChat } from '../../context/SocketContext';

const PendingRequests = () => {
  // const { pendingRequests, setPendingRequests } = useContext(FriendContext);
  // const { socket } = useContext(SocketContext);
  const { pendingRequests } = useChat();
  // console.log({ pendingRequests });

  const [currentPendingRequestCount, setPendingRequestCount] = useState(0);

  const acceptRequestHandler = (requesterId) => {
    socket.connect();
    socket.emit('accept_request', requesterId);
    // setPendingRequests();
  };

  const denyRequestHandler = (requesterId) => {
    socket.connect();
    socket.emit('deny_request', requesterId, () => {
      setPendingRequests((prevState) => {
        return prevState.filter((prev) => prev.userId !== requesterId);
      });
    });
  };

  /*
  useEffect(() => {
    if (
      pendingRequests.length > 0
      // pendingRequests.length === currentPendingRequestCount
    ) {
      if (pendingRequests.length === currentPendingRequestCount) return;
      if (pendingRequests.length > currentPendingRequestCount) {
        // displayPendingBtn();
        // setPendingRequestCount(pendingRequests.length);
      }
    }
    if (pendingRequests.length === 0) {
      setPendingRequestCount(0);
    }
  }, [pendingRequests]);
*/

  // const handleCloseSnackbar = () => setOpenSnackbar(false);

  // console.log('pending: ', pendingRequests);

  // Don't load component if there's nothing pending
  if (pendingRequests.length <= 0) return;

  return (
    <Box sx={{ borderTop: '1px solid #E8E9EB', pt: 2 }}>
      <Typography variant="h6" color="text.primary" gutterBottom>
        Pending Request
      </Typography>
      <Box
        sx={{
          // width: '550px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: 1,
        }}
      >
        {pendingRequests.map((pending, index) => {
          // console.log('pending: ', pending);
          return (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'row',
                columnGap: '10px',
                justifyContent: 'space-between',
                alignItems: 'center',
                width: '100%',
                margin: '10px',
                // backgroundColor: '#F5F5F5',
                borderBottom: '1px solid #E8E9EB',
                // borderRadius: '5px',
                p: '15px 10px',
              }}
              key={index}
            >
              <Typography variant="subtitle1" sx={{ display: 'flex' }}>
                <Box component="span" sx={{ color: 'blue', fontWeight: 500 }}>
                  {pending.fullname}&nbsp;
                </Box>
              </Typography>
              <Box sx={{ display: 'flex', columnGap: '10px' }}>
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => acceptRequestHandler(pending.userId)}
                >
                  Accept
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  //color="error"
                  sx={{ backgroundColor: 'white' }}
                  onClick={() => denyRequestHandler(pending.userId)}
                >
                  Reject
                </Button>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};

export default PendingRequests;
