const User = require('../model/user.model');
// import User from '../model/user.model';

const mapNameToUserId = async (arrayOfUserObj) => {
  // console.log('arrayOfUserObj: ', arrayOfUserObj);
  const mapped = await Promise.all(
    arrayOfUserObj.map(async (obj) => {
      // console.log({ obj });
      const user = await User.findOne(
        { userId: obj.userId },
        { userId: 1, firstname: 1, lastname: 1 },
      );
      // console.log({ user });
      return {
        userId: user.userId,
        fullname: `${user.firstname} ${user.lastname}`,
      };
    }),
  );

  return Promise.resolve(mapped);
};

module.exports = { mapNameToUserId };
