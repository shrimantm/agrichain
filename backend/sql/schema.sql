-- =============================================
-- Agrichain Database Schema
-- MySQL 8.0+
-- =============================================

-- Drop existing tables if they exist (for fresh setup)
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS bids;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS users;

-- =============================================
-- USERS TABLE
-- =============================================
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role ENUM('farmer', 'retailer') NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================
-- PRODUCTS TABLE
-- =============================================
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    farmer_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    quantity DECIMAL(10, 2) NOT NULL,
    unit VARCHAR(50) DEFAULT 'kg',
    base_price DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status ENUM('available', 'sold', 'removed') DEFAULT 'available',
    image_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_farmer (farmer_id),
    INDEX idx_status (status),
    INDEX idx_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================
-- BIDS TABLE
-- =============================================
CREATE TABLE bids (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    retailer_id INT NOT NULL,
    bid_amount DECIMAL(10, 2) NOT NULL,
    quantity_requested DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    message TEXT,
    status ENUM('pending', 'accepted', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (retailer_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_product (product_id),
    INDEX idx_retailer (retailer_id),
    INDEX idx_status (status),
    INDEX idx_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================
-- ORDERS TABLE
-- =============================================
CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    farmer_id INT NOT NULL,
    retailer_id INT NOT NULL,
    bid_id INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    quantity DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    escrow_status ENUM('held', 'released', 'refunded') DEFAULT 'held',
    order_status ENUM('pending', 'in_transit', 'delivered', 'cancelled') DEFAULT 'pending',
    delivery_address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
    FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (retailer_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (bid_id) REFERENCES bids(id) ON DELETE RESTRICT,
    INDEX idx_farmer (farmer_id),
    INDEX idx_retailer (retailer_id),
    INDEX idx_escrow (escrow_status),
    INDEX idx_order_status (order_status),
    INDEX idx_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================
-- VIEWS FOR EASY QUERYING
-- =============================================

-- View: Product details with farmer information
CREATE OR REPLACE VIEW product_details AS
SELECT 
    p.id,
    p.name,
    p.description,
    p.category,
    p.quantity,
    p.unit,
    p.base_price,
    p.status,
    p.image_id,
    p.created_at,
    u.id AS farmer_id,
    u.name AS farmer_name,
    u.phone AS farmer_phone,
    u.address AS farmer_address
FROM products p
JOIN users u ON p.farmer_id = u.id
WHERE p.status = 'available';

-- View: Bid details with user and product information
CREATE OR REPLACE VIEW bid_details AS
SELECT 
    b.id,
    b.bid_amount,
    b.quantity_requested,
    b.message,
    b.status,
    b.created_at,
    p.id AS product_id,
    p.name AS product_name,
    p.base_price,
    u.id AS retailer_id,
    u.name AS retailer_name,
    u.email AS retailer_email,
    f.id AS farmer_id,
    f.name AS farmer_name
FROM bids b
JOIN products p ON b.product_id = p.id
JOIN users u ON b.retailer_id = u.id
JOIN users f ON p.farmer_id = f.id;

-- View: Order details with complete information
CREATE OR REPLACE VIEW order_details AS
SELECT 
    o.id,
    o.amount,
    o.quantity,
    o.escrow_status,
    o.order_status,
    o.delivery_address,
    o.created_at,
    o.completed_at,
    p.id AS product_id,
    p.name AS product_name,
    p.image_id,
    f.id AS farmer_id,
    f.name AS farmer_name,
    f.phone AS farmer_phone,
    r.id AS retailer_id,
    r.name AS retailer_name,
    r.phone AS retailer_phone,
    r.address AS retailer_address
FROM orders o
JOIN products p ON o.product_id = p.id
JOIN users f ON o.farmer_id = f.id
JOIN users r ON o.retailer_id = r.id;

-- =============================================
-- INITIAL SYSTEM CHECK
-- =============================================
SELECT 'Database schema created successfully!' AS Status;
SELECT COUNT(*) AS table_count FROM information_schema.tables 
WHERE table_schema = 'agrichain' AND table_type = 'BASE TABLE';
