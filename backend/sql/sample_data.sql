-- =============================================
-- Agrichain Sample Data (Indian Agricultural Market - INR / ₹)
-- =============================================

USE agrichain;

-- Sample password for all users: "password123"
-- Farmers
INSERT INTO users (email, password, name, role, phone, address) VALUES
('john.farmer@agrichain.com', '$2a$10$8JKW8YvKxZxH7r5eZ0YBfOqJZ7hF7pKj0ZxR7QZxH7r5eZ0YBfOqJ', 'Rajesh Patil', 'farmer', '+91-9820011223', 'Nashik District, Maharashtra'),
('mary.green@agrichain.com', '$2a$10$8JKW8YvKxZxH7r5eZ0YBfOqJZ7hF7pKj0ZxR7QZxH7r5eZ0YBfOqJ', 'Sunita Deshmukh', 'farmer', '+91-9820022334', 'Pune District, Maharashtra'),
('robert.fields@agrichain.com', '$2a$10$8JKW8YvKxZxH7r5eZ0YBfOqJZ7hF7pKj0ZxR7QZxH7r5eZ0YBfOqJ', 'Harpreet Singh', 'farmer', '+91-9814033445', 'Ludhiana, Punjab');

-- Retailers
INSERT INTO users (email, password, name, role, phone, address) VALUES
('sarah.retail@agrichain.com', '$2a$10$8JKW8YvKxZxH7r5eZ0YBfOqJZ7hF7pKj0ZxR7QZxH7r5eZ0YBfOqJ', 'Ananya Fresh Mart', 'retailer', '+91-9820044556', 'Andheri West, Mumbai, Maharashtra'),
('michael.store@agrichain.com', '$2a$10$8JKW8YvKxZxH7r5eZ0YBfOqJZ7hF7pKj0ZxR7QZxH7r5eZ0YBfOqJ', 'Kisan Bazaar Stores', 'retailer', '+91-9811055667', 'Connaught Place, New Delhi'),
('emma.mart@agrichain.com', '$2a$10$8JKW8YvKxZxH7r5eZ0YBfOqJZ7hF7pKj0ZxR7QZxH7r5eZ0YBfOqJ', 'Metro Mandi Retail', 'retailer', '+91-9845066778', 'Indiranagar, Bengaluru, Karnataka');

-- Sample Products (INR)
INSERT INTO products (farmer_id, name, description, category, quantity, unit, base_price, currency, status) VALUES
(1, 'Organic Tomatoes', 'Fresh vine-ripened Nashik organic tomatoes', 'Vegetables', 500.00, 'kg', 45.00, 'INR', 'available'),
(1, 'Sweet Corn', 'Premium sweet corn harvested daily', 'Vegetables', 300.00, 'kg', 38.00, 'INR', 'available'),
(1, 'Red Apples', 'Crisp orchard red apples', 'Fruits', 400.00, 'kg', 140.00, 'INR', 'available'),
(2, 'Fresh Potatoes', 'Farm-fresh potatoes for wholesale supply', 'Vegetables', 1000.00, 'kg', 28.00, 'INR', 'available'),
(2, 'Green Beans', 'Tender hand-picked green beans', 'Vegetables', 200.00, 'kg', 65.00, 'INR', 'available'),
(2, 'Mahabaleshwar Strawberries', 'Sweet juicy strawberries, Grade A', 'Fruits', 150.00, 'kg', 220.00, 'INR', 'available'),
(3, 'Aged Basmati Rice', 'Premium long-grain Basmati rice', 'Grains', 25.00, 'quintal', 7200.00, 'INR', 'available'),
(3, 'Whole Wheat Sharbati', 'Stone-mill grade Sharbati wheat', 'Grains', 40.00, 'quintal', 2500.00, 'INR', 'available'),
(3, 'Fresh Carrots', 'Crunchy winter red carrots', 'Vegetables', 350.00, 'kg', 40.00, 'INR', 'available'),
(3, 'Nashik Red Onions', 'Export-quality cured red onions', 'Vegetables', 450.00, 'kg', 35.00, 'INR', 'available');

-- Sample Bids (INR)
INSERT INTO bids (product_id, retailer_id, bid_amount, quantity_requested, currency, message, status) VALUES
(1, 4, 48.00, 100.00, 'INR', 'Interested in regular weekly supply', 'pending'),
(1, 5, 46.50, 150.00, 'INR', 'Fresh produce for retail outlets', 'pending'),
(1, 6, 52.00, 80.00, 'INR', 'Premium grade required for store', 'pending'),
(4, 4, 30.00, 500.00, 'INR', 'Bulk mandi order', 'pending'),
(4, 5, 29.00, 300.00, 'INR', 'Monthly supply contract', 'pending'),
(7, 6, 7500.00, 10.00, 'INR', 'Basmati bulk order', 'pending'),
(6, 4, 240.00, 100.00, 'INR', 'Festival season strawberry supply', 'accepted');

INSERT INTO orders (product_id, farmer_id, retailer_id, bid_id, amount, quantity, currency, escrow_status, order_status, delivery_address) VALUES
(6, 2, 4, 7, 24000.00, 100.00, 'INR', 'held', 'in_transit', 'Andheri West, Mumbai, Maharashtra');

UPDATE products SET status = 'sold' WHERE id = 6;
