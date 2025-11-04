-- =============================================
-- Supabase Stored Functions (PostgreSQL)
-- Replaces MySQL stored procedures
-- =============================================

-- =============================================
-- FUNCTION: Accept Bid and Create Order
-- =============================================
CREATE OR REPLACE FUNCTION accept_bid_and_create_order(
    p_bid_id INTEGER,
    p_delivery_address TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_bid_record RECORD;
    v_product_record RECORD;
    v_new_order_id INTEGER;
    v_escrow_amount DECIMAL(10,2);
    v_result JSON;
BEGIN
    -- Start transaction (implicit in function)
    
    -- Get bid details with lock
    SELECT b.*, p.farmer_id, p.name as product_name, p.base_price
    INTO v_bid_record
    FROM bids b
    JOIN products p ON b.product_id = p.id
    WHERE b.id = p_bid_id AND b.status = 'pending'
    FOR UPDATE;
    
    -- Check if bid exists and is pending
    IF NOT FOUND THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Bid not found or already processed'
        );
    END IF;
    
    -- Check if product is still available
    SELECT * INTO v_product_record
    FROM products 
    WHERE id = v_bid_record.product_id AND status = 'available'
    FOR UPDATE;
    
    IF NOT FOUND THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Product is no longer available'
        );
    END IF;
    
    -- Check if bid quantity doesn't exceed available quantity
    IF v_bid_record.quantity > v_product_record.quantity THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Bid quantity exceeds available quantity'
        );
    END IF;
    
    -- Calculate escrow amount (bid amount)
    v_escrow_amount := v_bid_record.bid_amount * v_bid_record.quantity;
    
    -- Accept the bid
    UPDATE bids 
    SET status = 'accepted', updated_at = NOW()
    WHERE id = p_bid_id;
    
    -- Reject all other pending bids for this product
    UPDATE bids 
    SET status = 'rejected', updated_at = NOW()
    WHERE product_id = v_bid_record.product_id 
    AND id != p_bid_id 
    AND status = 'pending';
    
    -- Create order
    INSERT INTO orders (
        bid_id,
        farmer_id,
        retailer_id,
        product_id,
        quantity,
        total_amount,
        escrow_amount,
        status,
        payment_status,
        delivery_address,
        tracking_id
    ) VALUES (
        p_bid_id,
        v_bid_record.farmer_id,
        v_bid_record.retailer_id,
        v_bid_record.product_id,
        v_bid_record.quantity,
        v_escrow_amount,
        v_escrow_amount,
        'confirmed',
        'escrowed',
        COALESCE(p_delivery_address, 'To be provided'),
        'TRK-' || EXTRACT(epoch FROM NOW())::bigint || '-' || p_bid_id
    ) RETURNING id INTO v_new_order_id;
    
    -- Update product quantity
    UPDATE products 
    SET 
        quantity = quantity - v_bid_record.quantity,
        status = CASE 
            WHEN (quantity - v_bid_record.quantity) <= 0 THEN 'sold'::text
            ELSE status 
        END,
        updated_at = NOW()
    WHERE id = v_bid_record.product_id;
    
    -- Return success result
    v_result := json_build_object(
        'success', true,
        'message', 'Bid accepted and order created successfully',
        'data', json_build_object(
            'order_id', v_new_order_id,
            'bid_id', p_bid_id,
            'escrow_amount', v_escrow_amount,
            'tracking_id', 'TRK-' || EXTRACT(epoch FROM NOW())::bigint || '-' || p_bid_id
        )
    );
    
    RETURN v_result;
    
EXCEPTION
    WHEN OTHERS THEN
        -- Return error
        RETURN json_build_object(
            'success', false,
            'message', 'Error processing bid: ' || SQLERRM
        );
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- FUNCTION: Release Escrow Payment
-- =============================================
CREATE OR REPLACE FUNCTION release_escrow_payment(
    p_order_id INTEGER
)
RETURNS JSON AS $$
DECLARE
    v_order_record RECORD;
    v_result JSON;
BEGIN
    -- Get order details with lock
    SELECT * INTO v_order_record
    FROM orders 
    WHERE id = p_order_id 
    AND status = 'delivered' 
    AND payment_status = 'escrowed'
    FOR UPDATE;
    
    -- Check if order exists and is eligible for escrow release
    IF NOT FOUND THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Order not found or not eligible for escrow release'
        );
    END IF;
    
    -- Release escrow payment
    UPDATE orders 
    SET 
        payment_status = 'released',
        status = 'completed',
        updated_at = NOW()
    WHERE id = p_order_id;
    
    -- Return success result
    v_result := json_build_object(
        'success', true,
        'message', 'Escrow payment released successfully',
        'data', json_build_object(
            'order_id', p_order_id,
            'amount_released', v_order_record.escrow_amount,
            'farmer_id', v_order_record.farmer_id
        )
    );
    
    RETURN v_result;
    
EXCEPTION
    WHEN OTHERS THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Error releasing escrow: ' || SQLERRM
        );
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- FUNCTION: Update Order Status
-- =============================================
CREATE OR REPLACE FUNCTION update_order_status(
    p_order_id INTEGER,
    p_new_status TEXT
)
RETURNS JSON AS $$
DECLARE
    v_order_record RECORD;
    v_valid_statuses TEXT[] := ARRAY['pending', 'confirmed', 'in_transit', 'delivered', 'completed', 'cancelled'];
BEGIN
    -- Validate status
    IF p_new_status != ANY(v_valid_statuses) THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Invalid status. Must be one of: ' || array_to_string(v_valid_statuses, ', ')
        );
    END IF;
    
    -- Get current order
    SELECT * INTO v_order_record
    FROM orders 
    WHERE id = p_order_id
    FOR UPDATE;
    
    IF NOT FOUND THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Order not found'
        );
    END IF;
    
    -- Update order status
    UPDATE orders 
    SET status = p_new_status, updated_at = NOW()
    WHERE id = p_order_id;
    
    RETURN json_build_object(
        'success', true,
        'message', 'Order status updated successfully',
        'data', json_build_object(
            'order_id', p_order_id,
            'old_status', v_order_record.status,
            'new_status', p_new_status
        )
    );
    
EXCEPTION
    WHEN OTHERS THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Error updating order status: ' || SQLERRM
        );
END;
$$ LANGUAGE plpgsql;