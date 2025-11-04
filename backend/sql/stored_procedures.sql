-- =============================================
-- Agrichain Stored Procedures
-- MySQL 8.0+
-- =============================================

DELIMITER $$

-- =============================================
-- Stored Procedure: accept_bid
-- Description: Accepts a bid and creates an order
-- Parameters:
--   - p_bid_id: ID of the bid to accept
-- Actions:
--   1. Validates bid exists and is pending
--   2. Creates order with escrow held
--   3. Updates product status to sold
--   4. Updates bid status to accepted
--   5. Rejects all other pending bids for the product
-- =============================================
DROP PROCEDURE IF EXISTS accept_bid$$

CREATE PROCEDURE accept_bid(IN p_bid_id INT)
BEGIN
    DECLARE v_product_id INT;
    DECLARE v_retailer_id INT;
    DECLARE v_farmer_id INT;
    DECLARE v_bid_amount DECIMAL(10, 2);
    DECLARE v_quantity DECIMAL(10, 2);
    DECLARE v_bid_status VARCHAR(20);
    DECLARE v_product_status VARCHAR(20);
    DECLARE v_order_id INT;
    
    -- Error handler
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Error accepting bid. Transaction rolled back.';
    END;
    
    -- Start transaction
    START TRANSACTION;
    
    -- Get bid details and validate
    SELECT 
        b.product_id, 
        b.retailer_id, 
        b.bid_amount, 
        b.quantity_requested,
        b.status,
        p.farmer_id,
        p.status
    INTO 
        v_product_id, 
        v_retailer_id, 
        v_bid_amount, 
        v_quantity,
        v_bid_status,
        v_farmer_id,
        v_product_status
    FROM bids b
    JOIN products p ON b.product_id = p.id
    WHERE b.id = p_bid_id
    FOR UPDATE;
    
    -- Validate bid exists
    IF v_product_id IS NULL THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Bid not found';
    END IF;
    
    -- Validate bid is pending
    IF v_bid_status != 'pending' THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Bid is not in pending status';
    END IF;
    
    -- Validate product is available
    IF v_product_status != 'available' THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Product is no longer available';
    END IF;
    
    -- Create order with escrow held
    INSERT INTO orders (
        product_id,
        farmer_id,
        retailer_id,
        bid_id,
        amount,
        quantity,
        escrow_status,
        order_status
    ) VALUES (
        v_product_id,
        v_farmer_id,
        v_retailer_id,
        p_bid_id,
        v_bid_amount,
        v_quantity,
        'held',
        'pending'
    );
    
    SET v_order_id = LAST_INSERT_ID();
    
    -- Update product status to sold
    UPDATE products 
    SET status = 'sold',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = v_product_id;
    
    -- Update accepted bid status
    UPDATE bids 
    SET status = 'accepted',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_bid_id;
    
    -- Reject all other pending bids for this product
    UPDATE bids 
    SET status = 'rejected',
        updated_at = CURRENT_TIMESTAMP
    WHERE product_id = v_product_id 
        AND id != p_bid_id 
        AND status = 'pending';
    
    -- Commit transaction
    COMMIT;
    
    -- Return order details
    SELECT 
        v_order_id AS order_id,
        v_product_id AS product_id,
        v_farmer_id AS farmer_id,
        v_retailer_id AS retailer_id,
        v_bid_amount AS amount,
        v_quantity AS quantity,
        'held' AS escrow_status,
        'Bid accepted successfully. Order created with escrow held.' AS message;
        
END$$

-- =============================================
-- Stored Procedure: release_escrow
-- Description: Releases escrow payment to farmer
-- Parameters:
--   - p_order_id: ID of the order
-- Actions:
--   1. Validates order exists
--   2. Validates escrow is held
--   3. Updates escrow status to released
--   4. Updates order status to delivered
--   5. Records completion timestamp
-- =============================================
DROP PROCEDURE IF EXISTS release_escrow$$

CREATE PROCEDURE release_escrow(IN p_order_id INT)
BEGIN
    DECLARE v_escrow_status VARCHAR(20);
    DECLARE v_order_status VARCHAR(20);
    DECLARE v_farmer_id INT;
    DECLARE v_amount DECIMAL(10, 2);
    
    -- Error handler
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Error releasing escrow. Transaction rolled back.';
    END;
    
    -- Start transaction
    START TRANSACTION;
    
    -- Get order details and validate
    SELECT 
        escrow_status,
        order_status,
        farmer_id,
        amount
    INTO 
        v_escrow_status,
        v_order_status,
        v_farmer_id,
        v_amount
    FROM orders
    WHERE id = p_order_id
    FOR UPDATE;
    
    -- Validate order exists
    IF v_escrow_status IS NULL THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Order not found';
    END IF;
    
    -- Validate escrow is held
    IF v_escrow_status != 'held' THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Escrow is not in held status';
    END IF;
    
    -- Update escrow status to released
    UPDATE orders 
    SET escrow_status = 'released',
        order_status = 'delivered',
        completed_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_order_id;
    
    -- Commit transaction
    COMMIT;
    
    -- Return success message
    SELECT 
        p_order_id AS order_id,
        v_farmer_id AS farmer_id,
        v_amount AS amount,
        'released' AS escrow_status,
        'Escrow released successfully. Payment transferred to farmer.' AS message;
        
END$$

-- =============================================
-- Stored Procedure: refund_escrow
-- Description: Refunds escrow to retailer (in case of cancellation)
-- Parameters:
--   - p_order_id: ID of the order
-- Actions:
--   1. Validates order exists
--   2. Validates escrow is held
--   3. Updates escrow status to refunded
--   4. Updates order status to cancelled
--   5. Returns product to available status
-- =============================================
DROP PROCEDURE IF EXISTS refund_escrow$$

CREATE PROCEDURE refund_escrow(IN p_order_id INT)
BEGIN
    DECLARE v_escrow_status VARCHAR(20);
    DECLARE v_product_id INT;
    DECLARE v_retailer_id INT;
    DECLARE v_amount DECIMAL(10, 2);
    
    -- Error handler
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Error refunding escrow. Transaction rolled back.';
    END;
    
    -- Start transaction
    START TRANSACTION;
    
    -- Get order details
    SELECT 
        escrow_status,
        product_id,
        retailer_id,
        amount
    INTO 
        v_escrow_status,
        v_product_id,
        v_retailer_id,
        v_amount
    FROM orders
    WHERE id = p_order_id
    FOR UPDATE;
    
    -- Validate order exists
    IF v_escrow_status IS NULL THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Order not found';
    END IF;
    
    -- Validate escrow is held
    IF v_escrow_status != 'held' THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Escrow is not in held status';
    END IF;
    
    -- Update escrow to refunded
    UPDATE orders 
    SET escrow_status = 'refunded',
        order_status = 'cancelled',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_order_id;
    
    -- Return product to available
    UPDATE products 
    SET status = 'available',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = v_product_id;
    
    -- Commit transaction
    COMMIT;
    
    -- Return success message
    SELECT 
        p_order_id AS order_id,
        v_retailer_id AS retailer_id,
        v_amount AS amount,
        'refunded' AS escrow_status,
        'Escrow refunded successfully. Amount returned to retailer.' AS message;
        
END$$

DELIMITER ;

-- =============================================
-- Test stored procedures existence
-- =============================================
SELECT 'Stored procedures created successfully!' AS Status;
SELECT ROUTINE_NAME, ROUTINE_TYPE 
FROM information_schema.ROUTINES 
WHERE ROUTINE_SCHEMA = 'agrichain';
