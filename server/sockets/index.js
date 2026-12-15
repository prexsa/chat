const crypto = require('crypto');
const socketAuth = require('../middlewares/socketAuth');
const registerChatHandlers = require('./chatHandler');
// const { mapNameToUserId } = require('./helperFunc');
const {
  mapNameToUserId,
  userModelFindOneAndUpdate,
  parseUserInfoForUIUsage,
} = require('./helperFunc');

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
const Channel = require('../model/channel.model');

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

      // Join the newly connected socket user by userId
      socket.join(socket.user.userId);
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

      console.log('socket.user: ', socket.user);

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
        const sender = await userModelFindOneAndUpdate(userId, {
          $push: { requested: { $each: [{ userId: memberUserId }] } },
        });
        // Add sender's userId to receiver's 'requested' array
        const receiver = await userModelFindOneAndUpdate(memberUserId, {
          $push: { pendingRequests: { $each: [{ userId: userId }] } },
        });

        /*
        const sender = await User.findOneAndUpdate(
          { userId: userId },
          { $push: { requested: { $each: [{ userId: memberUserId }] } } },
        );
        const receiver = await User.findOneAndUpdate(
          { userId: memberUserId },
          { $push: { pendingRequests: { $each: [{ userId: userId }] } } },
        );
        */
        // If 'receiver' is online, send a request notification pop up
        if (isUserConnected(memberUserId)) {
          // emit to specific user
          const senderInfo = parseUserInfoForUIUsage(sender);
          const receiverInfo = parseUserInfoForUIUsage(receiver);
          console.log('Online: ', { senderInfo, memberUserId });
          // Add
          io.to(memberUserId).emit('add_to_pending_request', senderInfo);
        }
      }

      socket.emit('send_request_feedback', { message: 'request sent' });
      const memberFullname = members[0].firstname + ' ' + members[0].lastname;
      // Use callback to notify sender that request has been sent
      cb({ message: `Request sent to ${memberFullname}` });
    });

    // Creates a private channel
    socket.on('add_member', async (members) => {});

    // Generate a roomId
    async function generateRoomId() {
      let roomId = '';

      while (true) {
        // Generate a randomId for a room
        let randomId = crypto.randomUUID();
        // Check database if randomId exists
        const isFound = await Channel.findOne({ roomId: randomId });
        if (isFound == null) {
          roomId = randomId;
          break;
        }
      }
      return roomId;
    }

    // console.log(generateRoomId());

    // Checks if these two userIds already has a private room
    // returns Bool
    async function privateRoomExist(requesterUserId, receiverUserId) {}

    /*
    async function userModelFindOneAndUpdate(userId, actions) {
      return await User.findOneAndUpdate(
        { userId: userId },
        actions,
        { returnNewDocument: true }, // FOR DEVELOPMENT PURPOSES
      );
    }

    function parseUserInfoForUIUsage(user) {
      return {
        firstname: user.firstname,
        lastname: user.lastname,
        userId: user.userId,
      };
    }
    */

    // Create a private channel
    socket.on('accept_request', async (userId, cb) => {
      const roomId = await generateRoomId();

      // Check if users already has a private room
      console.log({ socket: socket.user.userId, userId: userId });
      // Create room with and update user's rooms list with roomId
      // Remove userId from user's collection: pendingRequest and requested
      try {
        const newRoom = new Channel({
          type: 'private',
          roomId: roomId,
          memberIds: [{ userId: socket.user.userId }, { userId: userId }],
        });

        const savedRoom = await newRoom.save();
        console.log('Saved room successfully: ', savedRoom);

        const requester = await userModelFindOneAndUpdate(userId, {
          $push: { rooms: roomId }, // push roomId to rooms
          $pull: { requested: { userId: socket.user.userId } }, // remove userId from requested
        });
        console.log('Saved requester successfully: ', requester);

        const receiver = await userModelFindOneAndUpdate(socket.user.userId, {
          $push: { rooms: roomId }, // push roomId to rooms
          $pull: { pendingRequests: { userId: userId } }, // remove userId from pendingRequest
        });
        console.log('Saved receiver successfully: ', receiver);

        const receiverInfo = parseUserInfoForUIUsage(receiver);
        // Notify requester of the accepted request
        socket.to(userId).emit('accepted_request', receiverInfo);

        const requesterInfo = parseUserInfoForUIUsage(requester);
        // Callback to receiver after accepting with requester's info
        cb(requesterInfo);
      } catch (err) {
        console.error(
          'Failed writing to Channel/User collections for new room',
          err,
        );
      }
    });

    socket.on('deny_request', async (userId, cb) => {
      // Remove from sender's requested and receiver's pendingRequest
      const requester = await userModelFindOneAndUpdate(userId, {
        $pull: { requested: { userId: socket.user.userId } }, // remove userId from requested
      });

      const receiver = await userModelFindOneAndUpdate(socket.user.userId, {
        $pull: { pendingRequests: { userId: userId } }, // remove userId from requested
      });

      // If requester is online, notify of denial
      if (isUserConnected(userId)) {
        // emit to specific user
        console.log('Online');
        const receiverInfo = parseUserInfoForUIUsage(receiver);
        socket.to(userId).emit('deny_request_notification', receiverInfo);
      }
    });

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
