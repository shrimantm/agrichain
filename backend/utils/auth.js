/**
 * Authentication & RBAC Utilities
 * JWT token generation, verification, role guards, and resource ownership checks
 */

const jwt = require('jsonwebtoken');
const db = require('../config/postgres');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'agrichainsecret_change_this_in_production';
const JWT_EXPIRES_IN = '7d';
const VALID_ROLES = ['farmer', 'retailer', 'admin'];

/**
 * Generate JWT token for user
 */
const generateToken = (user) => {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    is_verified: Boolean(user.is_verified)
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN
  });
};

/**
 * Verify JWT token from request
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
};

/**
 * Authentication Middleware
 * Protects routes by verifying JWT token
 */
const authenticateUser = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.'
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded || !VALID_ROLES.includes(decoded.role)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token.'
      });
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Authentication failed.',
      error: error.message
    });
  }
};

/**
 * Role-based authorization middleware
 * Accepts variadic role names or an array of role names
 */
const authorizeRole = (...allowedRoles) => {
  const roles = allowedRoles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized. Please login first.'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This action requires ${roles.join(' or ')} role.`
      });
    }

    next();
  };
};

/**
 * Check whether user owns the resource or holds the admin role
 */
const isOwnerOrAdmin = (user, ownerId, allowAdmin = true) => {
  if (!user) return false;
  if (allowAdmin && user.role === 'admin') return true;
  return Number(user.id) === Number(ownerId);
};

/**
 * Express middleware verifying that the authenticated user owns the target PostgreSQL row
 */
const authorizeOwnership = ({
  table,
  ownerColumn = 'farmer_id',
  idParam = 'id',
  resourceName = 'Resource',
  allowAdmin = true
}) => {
  return async (req, res, next) => {
    try {
      const resourceId = req.params[idParam];
      const { rows } = await db.query(
        `SELECT * FROM ${table} WHERE id = $1`,
        [resourceId]
      );

      if (rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: `${resourceName} not found.`
        });
      }

      const resource = rows[0];
      if (!isOwnerOrAdmin(req.user, resource[ownerColumn], allowAdmin)) {
        return res.status(403).json({
          success: false,
          message: `Access denied. You do not own this ${resourceName.toLowerCase()}.`
        });
      }

      req.resource = resource;
      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: `Error verifying ${resourceName.toLowerCase()} ownership.`,
        error: error.message
      });
    }
  };
};

module.exports = {
  VALID_ROLES,
  generateToken,
  verifyToken,
  authenticateUser,
  authorizeRole,
  isOwnerOrAdmin,
  authorizeOwnership
};
