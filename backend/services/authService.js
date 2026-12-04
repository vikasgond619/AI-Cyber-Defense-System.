/**
 * authService.js — JWT-based authentication
 * Handles user registration, login, and token verification
 */
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const logger = require('../config/logger');

const JWT_SECRET = process.env.JWT_SECRET || 'cyber-defense-secret-change-in-production';
const JWT_EXPIRES = process.env.JWT_EXPIRES || '7d';

/**
 * Register a new user
 */
const register = async ({ username, email, password }) => {
  const existing = await User.findOne({ $or: [{ email }, { username }] });
  if (existing) {
    throw new Error(existing.email === email ? 'Email already registered' : 'Username already taken');
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(password, salt);

  const user = await User.create({ username, email, password: hashedPassword });
  logger.info(`New user registered: ${email}`);

  const token = generateToken(user);
  return { token, user: sanitizeUser(user) };
};

/**
 * Login existing user
 */
const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+password');
  if (!user) throw new Error('Invalid email or password');

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw new Error('Invalid email or password');

  // Update last login
  user.lastLogin = new Date();
  await user.save();

  logger.info(`User logged in: ${email}`);
  const token = generateToken(user);
  return { token, user: sanitizeUser(user) };
};

/**
 * Verify JWT token
 */
const verifyToken = (token) => {
  return jwt.verify(token, JWT_SECRET);
};

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, email: user.email, username: user.username },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
};

const sanitizeUser = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  createdAt: user.createdAt,
});

module.exports = { register, login, verifyToken };
