-- =============================================
-- PostgreSQL Stored Functions
-- Post-Bid-Acceptance Order, Escrow & Delivery Lifecycle
-- =============================================

-- =============================================
-- FUNCTION: Accept Bid and Create Order (Step 1: ORDER_CREATED / ESCROW_PENDING)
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
    v_tracking_id TEXT;
    v_result JSON;
BEGIN
    SELECT b.*, p.farmer_id, p.name AS product_name, p.base_price
    INTO v_bid_record
    FROM bids b
    JOIN products p ON b.product_id = p.id
    WHERE b.id = p_bid_id AND b.status = 'pending'
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Bid not found or already processed'
        );
    END IF;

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

    IF v_bid_record.quantity > v_product_record.quantity THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Bid quantity exceeds available quantity'
        );
    END IF;

    v_escrow_amount := v_bid_record.bid_amount * v_bid_record.quantity;
    v_tracking_id := 'TRK-' || EXTRACT(epoch FROM NOW())::bigint || '-' || p_bid_id;

    UPDATE bids
    SET status = 'accepted', updated_at = NOW()
    WHERE id = p_bid_id;

    UPDATE bids
    SET status = 'rejected', updated_at = NOW()
    WHERE product_id = v_bid_record.product_id
      AND id != p_bid_id
      AND status = 'pending';

    -- Step 1: Create order awaiting retailer escrow deposit
    INSERT INTO orders (
        bid_id,
        farmer_id,
        retailer_id,
        product_id,
        quantity,
        total_amount,
        escrow_amount,
        currency,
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
        'INR',
        'ORDER_CREATED',
        'ESCROW_PENDING',
        COALESCE(p_delivery_address, 'To be provided'),
        v_tracking_id
    ) RETURNING id INTO v_new_order_id;

    UPDATE products
    SET
        quantity = quantity - v_bid_record.quantity,
        status = CASE
            WHEN (quantity - v_bid_record.quantity) <= 0 THEN 'sold'::text
            ELSE status
        END,
        updated_at = NOW()
    WHERE id = v_bid_record.product_id;

    v_result := json_build_object(
        'success', true,
        'message', 'Bid accepted! Order created and awaiting escrow funding.',
        'data', json_build_object(
            'order_id', v_new_order_id,
            'bid_id', p_bid_id,
            'escrow_amount', v_escrow_amount,
            'order_status', 'ORDER_CREATED',
            'escrow_status', 'ESCROW_PENDING',
            'tracking_id', v_tracking_id
        )
    );

    RETURN v_result;

EXCEPTION
    WHEN OTHERS THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Error processing bid: ' || SQLERRM
        );
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- FUNCTION: Release Escrow Payment (Step 4: HELD/DISPUTED -> RELEASED, COMPLETED)
-- =============================================
DROP FUNCTION IF EXISTS release_escrow_payment(INTEGER);
DROP FUNCTION IF EXISTS release_escrow_payment(INTEGER, INTEGER, TEXT);
DROP FUNCTION IF EXISTS release_escrow_payment(INTEGER, INTEGER, TEXT, BOOLEAN);

CREATE OR REPLACE FUNCTION release_escrow_payment(
    p_order_id INTEGER,
    p_actor_id INTEGER DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_force BOOLEAN DEFAULT FALSE
)
RETURNS JSON AS $$
DECLARE
    v_order_record RECORD;
    v_result JSON;
BEGIN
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

    IF NOT p_force AND v_order_record.payment_status != 'HELD' THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Escrow funds must be in HELD status to release'
        );
    END IF;

    IF p_force AND NOT (v_order_record.payment_status = ANY(ARRAY['HELD', 'DISPUTED'])) THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Order escrow cannot be released from current status: ' || v_order_record.payment_status
        );
    END IF;

    IF NOT p_force AND v_order_record.status != 'DELIVERED' THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Order must be DELIVERED before releasing escrow'
        );
    END IF;

    UPDATE orders
    SET
        payment_status = 'RELEASED',
        status = 'COMPLETED',
        dispute_status = CASE
            WHEN dispute_status = 'open' THEN 'resolved_release'
            ELSE dispute_status
        END,
        updated_at = NOW()
    WHERE id = p_order_id;

    INSERT INTO escrow_transactions (
        order_id,
        actor_id,
        action,
        amount,
        currency,
        previous_status,
        new_status,
        notes
    ) VALUES (
        p_order_id,
        COALESCE(p_actor_id, v_order_record.retailer_id),
        'RELEASED',
        v_order_record.escrow_amount,
        COALESCE(v_order_record.currency, 'INR'),
        v_order_record.payment_status,
        'RELEASED',
        COALESCE(p_notes, 'Escrow released to farmer upon delivery confirmation')
    );

    v_result := json_build_object(
        'success', true,
        'message', 'Escrow payment released successfully',
        'data', json_build_object(
            'order_id', p_order_id,
            'amount_released', v_order_record.escrow_amount,
            'farmer_id', v_order_record.farmer_id,
            'order_status', 'COMPLETED',
            'escrow_status', 'RELEASED'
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
-- FUNCTION: Refund Escrow Payment (HELD/DISPUTED -> REFUNDED, CANCELLED)
-- =============================================
DROP FUNCTION IF EXISTS refund_escrow_payment(INTEGER);
DROP FUNCTION IF EXISTS refund_escrow_payment(INTEGER, INTEGER, TEXT);

CREATE OR REPLACE FUNCTION refund_escrow_payment(
    p_order_id INTEGER,
    p_actor_id INTEGER DEFAULT NULL,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_order_record RECORD;
BEGIN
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

    IF NOT (v_order_record.payment_status = ANY(ARRAY['HELD', 'DISPUTED'])) THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Only HELD or DISPUTED escrow funds can be refunded'
        );
    END IF;

    UPDATE orders
    SET
        payment_status = 'REFUNDED',
        status = 'CANCELLED',
        dispute_status = CASE
            WHEN dispute_status = 'open' THEN 'resolved_refund'
            ELSE dispute_status
        END,
        updated_at = NOW()
    WHERE id = p_order_id;

    UPDATE products
    SET
        quantity = quantity + v_order_record.quantity,
        status = 'available',
        updated_at = NOW()
    WHERE id = v_order_record.product_id;

    INSERT INTO escrow_transactions (
        order_id,
        actor_id,
        action,
        amount,
        currency,
        previous_status,
        new_status,
        notes
    ) VALUES (
        p_order_id,
        p_actor_id,
        'REFUNDED',
        v_order_record.escrow_amount,
        COALESCE(v_order_record.currency, 'INR'),
        v_order_record.payment_status,
        'REFUNDED',
        COALESCE(p_reason, 'Escrow refunded to retailer on order cancellation/dispute')
    );

    RETURN json_build_object(
        'success', true,
        'message', 'Escrow refunded successfully. Amount returned to retailer.',
        'data', json_build_object(
            'order_id', p_order_id,
            'retailer_id', v_order_record.retailer_id,
            'amount_refunded', v_order_record.escrow_amount,
            'escrow_status', 'REFUNDED',
            'order_status', 'CANCELLED'
        )
    );

EXCEPTION
    WHEN OTHERS THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Error refunding escrow: ' || SQLERRM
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
    v_valid_statuses TEXT[] := ARRAY[
        'ORDER_CREATED',
        'DISPATCHED',
        'IN_TRANSIT',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'COMPLETED',
        'CANCELLED'
    ];
BEGIN
    IF NOT (p_new_status = ANY(v_valid_statuses)) THEN
        RETURN json_build_object(
            'success', false,
            'message', 'Invalid status. Must be one of: ' || array_to_string(v_valid_statuses, ', ')
        );
    END IF;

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
