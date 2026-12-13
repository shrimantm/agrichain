/**
 * Authentication Controller
 * Handles user registration and login using PostgreSQL
 */

const bcrypt = require('bcryptjs');
const db = require('../config/postgres');
const { generateToken, VALID_ROLES } = require('../utils/auth');

/**
 * Register new user
 * POST /api/auth/signup
 */
const signup = async (req, res) => {
  try {
    const { email, password, name, role, phone, address } = req.body;

    // Validate required fields
    if (!email || !password || !name || !role) {
      return res.status(400).json({
        success: false,
        message: 'Email, password, name, and role are required.'
      });
    }

    // Validate role
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Role must be one of: ${VALID_ROLES.join(', ')}.`
      });
    }

    // Optional secret gate for admin registration if configured in environment
    if (
      role === 'admin' &&
      process.env.ADMIN_SIGNUP_SECRET &&
      req.body.admin_secret !== process.env.ADMIN_SIGNUP_SECRET
    ) {
      return res.status(403).json({
        success: false,
        message: 'Invalid admin registration secret.'
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email format.'
      });
    }

    // Validate password strength
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    // Check if user already exists
    const existingResult = await db.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (existingResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists.'
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const insertResult = await db.query(
      `INSERT INTO users (email, password, name, role, phone, address)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, email, name, role, phone, address, is_verified, created_at`,
      [email, hashedPassword, name, role, phone || null, address || null]
    );

    const newUser = insertResult.rows[0];
    const token = generateToken(newUser);

    res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      data: {
        user: newUser,
        token
      }
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during registration.',
      error: error.message
    });
  }
};

/**
 * Login user
 * POST /api/auth/login
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    // Find user by email
    const { rows } = await db.query(
      'SELECT id, email, password, name, role, phone, address, is_verified FROM users WHERE email = $1',
      [email]
    );

    const user = rows[0];
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // Remove password from user object
    delete user.password;

    // Generate token
    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        user,
        token
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login.',
      error: error.message
    });
  }
};

/**
 * Get current user profile
 * GET /api/auth/me
 */
const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const { rows } = await db.query(
      'SELECT id, email, name, role, phone, address, is_verified, verified_at, created_at FROM users WHERE id = $1',
      [userId]
    );

    const user = rows[0];
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching profile.',
      error: error.message
    });
  }
};

/**
 * Update user profile
 * PUT /api/auth/profile
 */
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, phone, address } = req.body;

    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (name !== undefined && name !== '') {
      fields.push(`name = $${paramIndex++}`);
      values.push(name);
    }
    if (phone !== undefined && phone !== '') {
      fields.push(`phone = $${paramIndex++}`);
      values.push(phone);
    }
    if (address !== undefined && address !== '') {
      fields.push(`address = $${paramIndex++}`);
      values.push(address);
    }

    if (fields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update.'
      });
    }

    values.push(userId);
    const { rows } = await db.query(
      `UPDATE users
       SET ${fields.join(', ')}, updated_at = NOW()
       WHERE id = $${paramIndex}
       RETURNING id, email, name, role, phone, address, is_verified`,
      values
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: rows[0]
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating profile.',
      error: error.message
    });
  }
};

module.exports = {
  signup,
  login,
  getProfile,
  updateProfile
};
