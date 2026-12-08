const socketAuth = require('../middlewares/socketAuth');
const registerChatHandlers = require('./chatHandler');
// const { mapNameToUserId } = require('./helperFunc');
const { mapNameToUserId } = require('./helperFunc');

const {
  authorizeUser,
  sendRequestByName,
  sendRequestByEmail,
  createGroupName,
  initializeUser,
  dm,
  // removeRoomId,
  clearUnreadCount,
  handleRoomSelected,
  uploadFile,
  deleteFile,
  updateGroupName,
  getGroupAdminInfo,
  getGroupMembers,
  addToGroup,
  leaveChatRoom,
  searchUsersDb,
  acceptRequest,
  denyRequest,
  // removeUserFromGroup,
  leaveGroup,
  deleteGroup,
  // disconnectUserRelationship,
  // getRoomMessages,
  getUserConnections,
  onDisconnect,
} = require('../controller/socketController');

const User = require('../model/user.model');

// Map socket connections
const users = new Map();

function handleConnection(userId) {
  const count = users.get(userId) || 0;
  users.set(userId, count + 1);
  return count === 0;
}

function handleDisconnection(userId) {
  const count = users.get(userId) - 1;
  if (count == 0) {
    users.delete(userId);
  } else {
    users.set(userId, count);
  }
  return count === 0;
}

function isUserConnected(userId) {
  return users.has(userId);
}

const initSockets = (io) => {
  // Enforce JWT check on every single handshake connection
  io.use(socketAuth);

  io.on('connection', async (socket) => {
    // console.log('socket connect', socket.user);
    const { userId } = socket.user;

    const hasConnected = handleConnection(userId);
    if (hasConnected) {
      console.log(`User ${socket.user.fname} connected successfully.`);
      // emit to everyone user has connected
      // io.emit(`${socket.user.fname} is connected`, userId)
    }

    // See connections
    console.log('USERS: ', users);

    // initializeUser(socket);

    socket.on('get_channels', async () => {
      const user = await User.find({ userId: socket.user.userId });
      // console.log('user: ', user);
      const { rooms, pendingRequests } = user[0];
      // console.log({ rooms, pendingRequests });
      const nameToUserId = await mapNameToUserId(pendingRequests);

      // console.log('nameToUserId: ', nameToUserId);
      // Emit back
      socket.emit('channel_list', { rooms, pendingRequests: nameToUserId });
    });

    // Register feature modules
    // registerChatHandlers(io, socket);

    // Search user database for matching query
    socket.on('search_users', async (query) => {
      // console.log({ query})
      if (query.trim().length < 0) return;
      const users = await User.find(
        {
          $or: [
            { firstname: { $regex: `^${query}`, $options: 'i' } },
            { lastname: { $regex: `^${query}`, $options: 'i' } },
            { email: { $regex: `^${query}`, $options: 'i' } },
          ],
        },
        { userId: 1, email: 1, firstname: 1, lastname: 1 }, // keys returned
      );

      // console.log({ users });

      // filter out requester's
      const requesterUserId = socket.user.userId;
      const filterOutRequester = users.filter(
        (user) => user.userId != requesterUserId,
      );

      socket.emit('search_users_results', filterOutRequester);
    });

    /**
     * 'request_to_connect' for a private chat
     *  check if request already exists in sender's 'requested' and receiver's 'pendingRequest'
     *  User schema
     */
    socket.on('request_to_connect', async (members, cb) => {
      const userId = socket.user.userId;
      // console.log('send_request');
      // console.log({ member });
      const memberUserId = members[0].userId;

      // Check requester's pendingRequest for existing receipents userId
      const senderCheck = await User.findOne({
        userId: userId,
        'pendingRequest.userId': memberUserId,
      });
      // const sender = await User.find({ userId: userId }, { pendingRequest: 1 });
      const receiverCheck = await User.findOne({
        userId: memberUserId,
        'requested.userId': userId,
      });

      // console.log({ senderCheck, receiverCheck });

      // If request does not exist
      if (senderCheck === null || receiverCheck === null) {
        // Add receiver's userId to sender's 'pendingRequest' array
        const sender = await User.findOneAndUpdate(
          { userId: userId },
          { $push: { requested: { $each: [{ userId: userId }] } } },
        );

        // Add sender's userId to receiver's 'requested' array
        const receiver = await User.findOneAndUpdate(
          { userId: memberUserId },
          { $push: { pendingRequest: { $each: [{ userId: memberUserId }] } } },
        );
      }

      // If 'receiver' is online, send a request notification pop up
      if (isUserConnected(memberUserId)) {
        // emit to specific user
        io.to(memberUserId).emit('Sender sent you a request');
      }

      socket.emit('send_request_feedback', { message: 'request sent' });
      const memberFullname = members[0].firstname + ' ' + members[0].lastname;
      // Use callback to notify sender that request has been sent
      cb({ message: `Request sent to ${memberFullname}` });
    });

    // Creates a private channel
    socket.on('add_member', async (members) => {});

    // You can easily scale by registering more handlers here:
    // registerNotificationHandlers(io, socket);

    socket.on('disconnect', () => {
      const hasDisconnected = handleDisconnection(userId);

      if (hasDisconnected) {
        console.log(`User ${socket.user.fname} disconnected.`);
      }
    });
  });
};

module.exports = initSockets;

/*

io.use(authorizeUser);

io.on('connection', async (socket) => {
  // console.log('connection')
  initializeUser(socket);
  socket.on('dm', (message) => dm(socket, message));
  socket.on('send_request_by_name', ({ email, userId, username }, cb) =>
    sendRequestByName(socket, userId, cb),
  );

  socket.on('send_request_by_email', ({ email, senderDetails }, cb) =>
    sendRequestByEmail(socket, email, senderDetails, cb),
  );

  socket.on('accept_request', (requesterId) =>
    acceptRequest(socket, requesterId),
  );
  socket.on('deny_request', (requesterId, cb) =>
    denyRequest(socket, requesterId, cb),
  );
  socket.on('clear_unread_count', ({ roomId }) =>
    clearUnreadCount(socket, roomId),
  );
  socket.on('handle_room_selected', ({ channelId, isGroup }) =>
    handleRoomSelected(socket, channelId, isGroup),
  );
  socket.on('upload_file', (fileObj, cb) => uploadFile(socket, fileObj, cb));
  socket.on('delete_file', ({ fileId, roomId }, cb) =>
    deleteFile(socket, fileId, roomId, cb),
  );
  socket.on('create_group_name', (data, cb) =>
    createGroupName(socket, data, cb),
  );
  socket.on('update_group_name', ({ roomId, name }, cb) =>
    updateGroupName(socket, roomId, name, cb),
  );
  socket.on('get_group_admin_info', ({ ownerId }, cb) =>
    getGroupAdminInfo(ownerId, cb),
  );
  socket.on('get_group_members', ({ roomId }, cb) =>
    getGroupMembers(roomId, cb),
  );
  socket.on('search_users_db', (name, cb) => searchUsersDb(socket, name, cb));

  // socket.on('room_msgs', (roomId, cb) => getRoomMessages(socket, roomId, cb))
  // socket.on('remove_channel', ({ user, channel, isGroup }) => disconnectUserRelationship(socket, user, channel, isGroup))
  // socket.on('remove_member_from_group', ({ roomId, userId }, cb) => removeUserFromGroup(socket, roomId, userId, cb))

  socket.on('leave_chat', ({ hostUserId, userIdToRemove, roomId }, cb) =>
    leaveChatRoom(socket, hostUserId, userIdToRemove, roomId, cb),
  );
  socket.on('leave_group', ({ userId, roomId }, cb) =>
    leaveGroup(socket, roomId, userId, cb),
  );
  socket.on('delete_group', ({ roomId }, cb) =>
    deleteGroup(socket, roomId, cb),
  );

  socket.on('add_to_group', ({ roomId, userId }, cb) =>
    addToGroup(socket, roomId, userId, cb),
  );
  socket.on('feedback_typing', ({ userId, showFeedback }) => {
    console.log('userId: ', userId);
    socket.to(userId).emit('typing_feedback', showFeedback);
    // io.to(to).emit('typingResp', {toggleState, to})
    // socket.broadcast.emit('typingResp', toggleState);
  });
  socket.on('test', (cb) => getUserConnections(socket, cb));
  socket.on('logoff', () => onDisconnect(socket));
  socket.on('disconnect', () => onDisconnect(socket));
});

io.on('connection_error', (err) => {
  console.log('err obj: ', err.req);
  console.log('err code: ', err.code);
  console.log('err msg: ', err.message);
  console.log('err context: ', err.context);
});
*/
