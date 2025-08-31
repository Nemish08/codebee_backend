const User = require("../models/user.model");

exports.createUser = async (userData) => {
  const user = await User.create(userData);
  return user;
};

exports.findByEmail = async (email) => {
  return await User.findOne({ email });
};

exports.findById = async (id) => {
  return await User.findById(id);
};
