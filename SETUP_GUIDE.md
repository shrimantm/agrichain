# 🚀 Quick Setup Guide - Agrichain

## Prerequisites Checklist
- [ ] Node.js (v16+) installed
- [ ] MySQL (v8.0+) installed and running
- [ ] MongoDB (v5.0+) installed and running
- [ ] Git (optional, for version control)

---

## 🔥 Quick Start (5 minutes)

### Step 1: Setup Databases

**MySQL:**
```cmd
REM Start MySQL
mysql -u root -p

REM Create database and run scripts
CREATE DATABASE agrichain;
USE agrichain;
source backend\sql\schema.sql
source backend\sql\stored_procedures.sql
source backend\sql\sample_data.sql
exit
```

**MongoDB:**
```cmd
REM Start MongoDB service
net start MongoDB
```

### Step 2: Backend Setup
```cmd
cd backend
npm install
copy .env.example .env
REM Edit .env with your database credentials
npm run dev
```

Backend will run on: http://localhost:3000

### Step 3: Frontend Setup
```cmd
cd frontend
npm install
npm run dev
```

Frontend will run on: http://localhost:5173

---

## 🧪 Test the Application

### Sample Credentials (from sample_data.sql)
**Farmer:**
- Email: john.farmer@agrichain.com
- Password: password123

**Retailer:**
- Email: sarah.retail@agrichain.com
- Password: password123

### Test Flow:
1. Login as Retailer → Browse products → Place bid
2. Login as Farmer → View bids → Accept bid (creates order with escrow)
3. Farmer → Add delivery updates → Mark complete → Release escrow
4. Retailer → Track delivery → View order status

---

## 🐳 Docker Quick Start (Alternative)

```cmd
REM Start all services with one command
docker-compose up -d

REM View logs
docker-compose logs -f

REM Stop all services
docker-compose down
```

Services will be available at:
- Frontend: http://localhost:5173
- Backend: http://localhost:3000
- MySQL: localhost:3306
- MongoDB: localhost:27017

---

## 📡 API Testing with Postman

1. Open Postman
2. Import `postman_collection.json`
3. Set environment variable `token` after login
4. Test all endpoints

---

## 🔧 Troubleshooting

### MySQL Connection Error
```cmd
REM Check MySQL is running
mysql -u root -p

REM Verify credentials in .env file
```

### MongoDB Connection Error
```cmd
REM Check MongoDB service
net start MongoDB

REM Or start manually
mongod --dbpath C:\data\db
```

### Port Already in Use
```cmd
REM Find process using port 3000
netstat -ano | findstr :3000

REM Kill process (replace PID)
taskkill /PID <PID> /F
```

### Node Modules Error
```cmd
REM Clean install
rmdir /s /q node_modules
del package-lock.json
npm install
```

---

## 📊 Database Schema Quick Reference

**Tables:**
- `users` - Farmers and retailers
- `products` - Product listings
- `bids` - Bidding history
- `orders` - Accepted bids with escrow

**Stored Procedures:**
- `accept_bid(bid_id)` - Accept bid, create order, hold escrow
- `release_escrow(order_id)` - Release payment to farmer
- `refund_escrow(order_id)` - Refund to retailer (cancellation)

**MongoDB Collections:**
- `product_images` - GridFS image storage
- `delivery_logs` - Delivery tracking
- `reviews` - Order reviews

---

## 🎯 Key Features to Test

✅ **Authentication**
- Signup as farmer/retailer
- JWT token authentication

✅ **Product Management**
- Create product with image upload
- Browse products with filters
- View product details

✅ **Bidding System**
- Place competitive bids
- Accept/reject bids
- Automatic order creation

✅ **Escrow Management**
- Payment held on bid acceptance
- Release after delivery
- Refund on cancellation

✅ **Delivery Tracking**
- Real-time updates in MongoDB
- Timeline visualization
- Completion marking

---

## 📚 Project Structure

```
agrichain/
├── backend/              # Node.js + Express API
│   ├── config/          # Database configs
│   ├── controllers/     # Business logic
│   ├── routes/          # API routes
│   ├── utils/           # JWT auth helpers
│   └── sql/             # Database scripts
├── frontend/            # React + Vite + Tailwind
│   └── src/
│       ├── components/  # Reusable UI
│       ├── pages/       # Route pages
│       └── services/    # API client
├── docker-compose.yml   # Multi-container setup
└── README.md           # Full documentation
```

---

## 🚀 Deployment Checklist

### Backend (Render.com)
- [ ] Push code to GitHub
- [ ] Create Web Service on Render
- [ ] Add environment variables
- [ ] Connect MySQL database
- [ ] Deploy

### Frontend (Netlify)
- [ ] Build production bundle: `npm run build`
- [ ] Deploy `dist/` folder
- [ ] Set `VITE_API_URL` environment variable
- [ ] Configure redirects for React Router

---

## 💡 Next Steps

1. **Add features:**
   - Email notifications
   - Payment gateway integration
   - Analytics dashboard
   - Mobile app

2. **Optimize:**
   - Add caching (Redis)
   - Implement pagination
   - Add search indexes
   - Enable HTTPS

3. **Scale:**
   - Load balancing
   - Database replication
   - CDN for images
   - Monitoring tools

---

## 📞 Support

- Documentation: See main README.md
- Issues: Check troubleshooting section
- Demo: Run with sample data

**Ready to revolutionize agriculture! 🌾**
