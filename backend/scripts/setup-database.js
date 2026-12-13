/**
 * Database Setup & Seed Script
 * Ensures PostgreSQL schema/functions exist and seeds sample farmers, retailers,
 * an admin user, products, bids, orders, escrow ledger entries, and MongoDB logs/reviews.
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { createDirectPool } = require('../config/postgres');
const { connectMongo, getDB, closeMongo } = require('../config/mongo');

const setupDatabase = async () => {
  const directPool = createDirectPool();
  const query = (text, params = []) => directPool.query(text, params);
  try {
    console.log('🔗 Connecting to PostgreSQL (direct) and MongoDB...');
    await directPool.query('SELECT 1');
    await connectMongo();
    const mongodb = getDB();

    // Ensure schema & functions are applied
    const schemaPath = path.join(__dirname, '../sql/supabase_schema.sql');
    const functionsPath = path.join(__dirname, '../sql/supabase_functions.sql');
    if (fs.existsSync(schemaPath)) {
      await directPool.query(fs.readFileSync(schemaPath, 'utf8'));
    }
    if (fs.existsSync(functionsPath)) {
      await directPool.query(fs.readFileSync(functionsPath, 'utf8'));
    }
    console.log('✅ PostgreSQL schema and PL/pgSQL functions verified');

    // Hash sample password ("password123")
    const passwordHash = await bcrypt.hash('password123', 10);

    // Seed Users (farmers, retailers, admin)
    const sampleUsers = [
      {
        email: 'john.farmer@agrichain.com',
        name: 'John Anderson',
        role: 'farmer',
        phone: '+1234567890',
        address: '123 Farm Road, Rural County',
        is_verified: true
      },
      {
        email: 'mary.green@agrichain.com',
        name: 'Mary Green',
        role: 'farmer',
        phone: '+1234567891',
        address: '456 Green Valley, Farmville',
        is_verified: true
      },
      {
        email: 'sarah.retail@agrichain.com',
        name: 'Sarah Retail',
        role: 'retailer',
        phone: '+1234567893',
        address: '101 Market Street, City Center',
        is_verified: true
      },
      {
        email: 'michael.store@agrichain.com',
        name: 'Michael Store',
        role: 'retailer',
        phone: '+1234567894',
        address: '202 Commerce Ave, Downtown',
        is_verified: false
      },
      {
        email: 'admin@agrichain.com',
        name: 'Agrichain Admin',
        role: 'admin',
        phone: '+1234567899',
        address: '1 Agrichain HQ',
        is_verified: true
      }
    ];

    const userIds = {};
    for (const u of sampleUsers) {
      const res = await query(
        `INSERT INTO users (email, password, name, role, phone, address, is_verified)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, email`,
        [u.email, passwordHash, u.name, u.role, u.phone, u.address, u.is_verified]
      );
      userIds[u.email] = res.rows[0].id;
    }
    console.log('✅ Sample users seeded (password: password123)');

    // Seed Products (supports --reseed flag to refresh INR sample values)
    const shouldReseed = process.argv.includes('--reseed');
    if (shouldReseed) {
      await mongodb.collection('delivery_logs').deleteMany({});
      await mongodb.collection('reviews').deleteMany({});
      await query('TRUNCATE TABLE escrow_transactions, orders, bids, products RESTART IDENTITY CASCADE');
      console.log('🔄 Cleared existing sample products/orders for INR reseed');
    }

    const existingProducts = await query('SELECT COUNT(*)::int AS cnt FROM products');
    if (existingProducts.rows[0].cnt === 0) {
      const p1 = await query(
        `INSERT INTO products (farmer_id, name, description, category, quantity, unit, base_price, currency, status)
         VALUES ($1, 'Organic Tomatoes', 'Fresh vine-ripened Nashik organic tomatoes', 'Vegetables', 500, 'kg', 45.00, 'INR', 'available')
         RETURNING id`,
        [userIds['john.farmer@agrichain.com']]
      );
      const p2 = await query(
        `INSERT INTO products (farmer_id, name, description, category, quantity, unit, base_price, currency, status)
         VALUES ($1, 'Red Apples', 'Crisp orchard red apples', 'Fruits', 400, 'kg', 140.00, 'INR', 'available')
         RETURNING id`,
        [userIds['john.farmer@agrichain.com']]
      );
      const p3 = await query(
        `INSERT INTO products (farmer_id, name, description, category, quantity, unit, base_price, currency, status)
         VALUES ($1, 'Fresh Strawberries', 'Sweet hand-picked Mahabaleshwar strawberries', 'Fruits', 150, 'kg', 220.00, 'INR', 'available')
         RETURNING id`,
        [userIds['mary.green@agrichain.com']]
      );
      const p4 = await query(
        `INSERT INTO products (farmer_id, name, description, category, quantity, unit, base_price, currency, status)
         VALUES ($1, 'Sharbati Wheat', 'High-protein Sharbati wheat lot', 'Grains', 40, 'quintal', 2500.00, 'INR', 'available')
         RETURNING id`,
        [userIds['mary.green@agrichain.com']]
      );

      // Seed active bids on Organic Tomatoes & Sharbati Wheat (INR)
      await query(
        `INSERT INTO bids (product_id, retailer_id, bid_amount, quantity, currency, message, status)
         VALUES
           ($1, $2, 48.00, 100, 'INR', 'Interested in weekly supply', 'pending'),
           ($1, $3, 52.00, 150, 'INR', 'Storefront bulk order', 'pending'),
           ($4, $2, 2650.00, 15, 'INR', 'Wholesale grain procurement', 'pending')`,
        [p1.rows[0].id, userIds['sarah.retail@agrichain.com'], userIds['michael.store@agrichain.com'], p4.rows[0].id]
      );

      // Seed an accepted bid + order via PL/pgSQL function + MongoDB delivery logs & review
      const acceptedBid = await query(
        `INSERT INTO bids (product_id, retailer_id, bid_amount, quantity, currency, message, status)
         VALUES ($1, $2, 240.00, 150, 'INR', 'Special event strawberry order', 'pending')
         RETURNING id`,
        [p3.rows[0].id, userIds['sarah.retail@agrichain.com']]
      );

      const acceptRes = await query(
        'SELECT * FROM accept_bid_and_create_order($1, $2)',
        [acceptedBid.rows[0].id, '101 Market Street, City Center']
      );
      const orderId = acceptRes.rows[0]?.accept_bid_and_create_order?.data?.order_id;

      if (orderId) {
        await query(
          "UPDATE orders SET payment_status = 'HELD' WHERE id = $1",
          [orderId]
        );
        await query(
          `INSERT INTO escrow_transactions (order_id, actor_id, action, amount, currency, previous_status, new_status, notes)
           VALUES ($1, $2, 'HELD', 36000, 'INR', 'ESCROW_PENDING', 'HELD', 'Seeded escrow deposit')`,
          [orderId, userIds['sarah.retail@agrichain.com']]
        );
        await query('SELECT * FROM update_order_status($1, $2)', [orderId, 'DELIVERED']);
        await query(
          'SELECT * FROM release_escrow_payment($1, $2, $3)',
          [orderId, userIds['sarah.retail@agrichain.com'], 'Seeded completed delivery']
        );

        await mongodb.collection('delivery_logs').insertMany([
          {
            orderId,
            status: 'In Transit',
            location: 'Regional Cold-Chain Hub',
            notes: 'Loaded in refrigerated van',
            orderStatus: 'in_transit',
            timestamp: new Date(Date.now() - 3600 * 1000),
            updatedBy: userIds['mary.green@agrichain.com']
          },
          {
            orderId,
            status: 'Delivered',
            location: '101 Market Street, City Center',
            notes: 'Delivered on schedule',
            orderStatus: 'delivered',
            timestamp: new Date(),
            updatedBy: userIds['mary.green@agrichain.com'],
            isComplete: true
          }
        ]);

        await mongodb.collection('reviews').insertOne({
          orderId,
          farmerId: userIds['mary.green@agrichain.com'],
          productId: p3.rows[0].id,
          userId: userIds['sarah.retail@agrichain.com'],
          rating: 5,
          comment: 'Fresh berries and punctual cold-chain delivery!',
          created_at: new Date()
        });
      }

      // Seed an open in-transit order on Red Apples (INR)
      const bidApples = await query(
        `INSERT INTO bids (product_id, retailer_id, bid_amount, quantity, currency, message, status)
         VALUES ($1, $2, 150.00, 100, 'INR', 'Produce aisle restock', 'pending')
         RETURNING id`,
        [p2.rows[0].id, userIds['michael.store@agrichain.com']]
      );
      const appleOrderRes = await query(
        'SELECT * FROM accept_bid_and_create_order($1, $2)',
        [bidApples.rows[0].id, '202 Commerce Ave, Downtown']
      );
      const appleOrderId = appleOrderRes.rows[0]?.accept_bid_and_create_order?.data?.order_id;
      if (appleOrderId) {
        await query("UPDATE orders SET payment_status = 'HELD' WHERE id = $1", [appleOrderId]);
        await query(
          `INSERT INTO escrow_transactions (order_id, actor_id, action, amount, currency, previous_status, new_status, notes)
           VALUES ($1, $2, 'HELD', 15000, 'INR', 'ESCROW_PENDING', 'HELD', 'Seeded escrow deposit')`,
          [appleOrderId, userIds['michael.store@agrichain.com']]
        );
        await query('SELECT * FROM update_order_status($1, $2)', [appleOrderId, 'IN_TRANSIT']);
        await mongodb.collection('delivery_logs').insertOne({
          orderId: appleOrderId,
          status: 'In Transit',
          location: 'Highway 101 Checkpoint',
          notes: 'En route to downtown store',
          orderStatus: 'IN_TRANSIT',
          timestamp: new Date(),
          updatedBy: userIds['john.farmer@agrichain.com']
        });
      }

      console.log('✅ Sample products, bids, orders, escrow ledger, delivery logs, and review seeded');
    } else {
      console.log('ℹ️  Products already exist; skipped sample product/order seeding');
    }

    console.log('🎉 Database setup and seeding completed!');
  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
    process.exitCode = 1;
  } finally {
    await Promise.allSettled([directPool.end(), closeMongo()]);
  }
};

if (require.main === module) {
  setupDatabase();
}

module.exports = { setupDatabase };
