# 🌾 Agrichain - Agricultural Produce Trading Platform

**Agrichain** is a full-stack bidding platform connecting farmers and retailers for buying/selling agricultural produce. Built with modern web technologies and dual database architecture.

## 🚀 Tech Stack

### Backend
- **Node.js + Express** - REST API server
- **MySQL** - Structured data (users, products, bids, orders)
- **MongoDB** - Unstructured data (images, logs, reviews)
- **JWT** - Authentication & authorization
- **Bcrypt** - Password hashing

### Frontend
- **React 18** - UI library
- **Vite** - Build tool & dev server
- **Tailwind CSS** - Utility-first styling
- **Axios** - HTTP client
- **React Router** - Client-side routing

### Additional Tools
- **Docker & Docker Compose** - Containerization
- **Postman** - API testing
- **Multer** - File uploads

---

## 📋 Features

### Farmer Features
- ✅ Register/Login with JWT authentication
- ✅ Upload products (name, description, quantity, price, image)
- ✅ View all bids on their products
- ✅ Accept bids (triggers MySQL stored procedure)
- ✅ Track delivery status
- ✅ Release escrow after delivery completion

### Retailer Features
- ✅ Register/Login with JWT authentication
- ✅ Browse all available products
- ✅ Place bids on products
- ✅ View bid history
- ✅ Track orders and deliveries

### System Features
- ✅ MySQL stored procedures for bid acceptance and escrow management
- ✅ MongoDB-based delivery tracking
- ✅ Image storage in MongoDB GridFS
- ✅ Real-time bid updates
- ✅ Escrow payment simulation

---

## 📁 Project Structure

```
dbms_project/
├── backend/
│   ├── app.js
│   ├── package.json
│   ├── .env.example
│   ├── config/
│   │   ├── mysql.js
│   │   └── mongo.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── products.js
│   │   ├── bids.js
│   │   ├── orders.js
│   │   └── delivery.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── productController.js
│   │   ├── bidController.js
│   │   ├── orderController.js
│   │   └── deliveryController.js
│   ├── utils/
│   │   └── auth.js
│   └── sql/
│       ├── schema.sql
│       ├── sample_data.sql
│       └── stored_procedures.sql
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── index.html
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── components/
│       │   ├── Navbar.jsx
│       │   ├── ProductCard.jsx
│       │   ├── BidModal.jsx
│       │   └── DeliveryTracker.jsx
│       ├── pages/
│       │   ├── Home.jsx
│       │   ├── FarmerDashboard.jsx
│       │   ├── RetailerDashboard.jsx
│       │   ├── ProductDetails.jsx
│       │   └── DeliveryPage.jsx
│       └── services/
│           └── api.js
├── docker-compose.yml
├── Dockerfile
├── postman_collection.json
└── README.md
```

---

## 🔧 Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- Supabase account (PostgreSQL cloud database)
- MongoDB Atlas account (cloud database)
- npm or yarn

### 1️⃣ Clone the Repository
```bash
cd c:\dbms_project
```

### 2️⃣ Setup Supabase Database

**Create your Supabase project:**
1. Go to [Supabase](https://supabase.com/) and create account
2. Create a new project 
3. Go to SQL Editor in your dashboard
4. Run the schema from `backend/sql/supabase_schema.sql`
5. Run the functions from `backend/sql/supabase_functions.sql`
6. Get your Project URL and anon key from Settings → API

### 3️⃣ Setup MongoDB Atlas

**Create MongoDB Atlas cluster:**
1. Go to [MongoDB Atlas](https://cloud.mongodb.com/)
2. Create a free account and new cluster
3. Create a database user with read/write permissions
4. Whitelist your IP address or use 0.0.0.0/0 for development
5. Get your connection string (should look like: `mongodb+srv://<username>:<password>@cluster0.fwkn4.mongodb.net/`)

MongoDB collections will be created automatically by the application.

### 4️⃣ Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create .env file from example
copy .env.example .env

# Edit .env with your database credentials
# SUPABASE_URL=https://your-project.supabase.co
# SUPABASE_ANON_KEY=your_supabase_anon_key
# MONGO_URI=mongodb+srv://<your_username>:<your_password>@cluster0.fwkn4.mongodb.net/?appName=Cluster0
# MONGO_DB=agrichain
# JWT_SECRET=your_super_secret_jwt_key_replace_this_in_production
# PORT=5000

# Setup database (first time only)
npm run setup-db

# Start backend server
npm run dev
```

Backend will run on `http://localhost:5000`

### 5️⃣ Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create .env file (optional)
# VITE_API_URL=http://localhost:5000

# Start development server
npm run dev
```

Frontend will run on `http://localhost:5173`

---

## 🐳 Docker Setup (Alternative)

### Run everything with Docker Compose:

```bash
# Build and start all services
docker-compose up --build

# Run in detached mode
docker-compose up -d

# Stop all services
docker-compose down
```

**Services:**
- MySQL: `localhost:3306`
- MongoDB: `localhost:27017`
- Backend: `http://localhost:3000`
- Frontend: `http://localhost:5173`

---

## 🧪 API Testing with Postman

### Import Collection
1. Open Postman
2. Click **Import**
3. Select `postman_collection.json`
4. Collection will be imported with all endpoints

### Available Endpoints

**Authentication:**
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/login` - Login user

**Products:**
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get product details
- `POST /api/products` - Create product (Farmer only)
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product

**Bids:**
- `GET /api/bids/product/:productId` - Get bids for product
- `POST /api/bids` - Place a bid (Retailer only)
- `POST /api/bids/accept/:bidId` - Accept bid (calls stored procedure)

**Orders:**
- `GET /api/orders` - Get user orders
- `GET /api/orders/:id` - Get order details
- `POST /api/orders/release-escrow/:orderId` - Release escrow (calls stored procedure)

**Delivery:**
- `GET /api/delivery/:orderId` - Get delivery logs
- `POST /api/delivery` - Add delivery update
- `PUT /api/delivery/:orderId/complete` - Mark delivery complete

---

## 🗃️ Database Schema

### MySQL Tables

**users**
- id, email, password, name, role (farmer/retailer), created_at

**products**
- id, farmer_id, name, description, quantity, price, status, created_at

**bids**
- id, product_id, retailer_id, bid_amount, status, created_at

**orders**
- id, product_id, farmer_id, retailer_id, bid_id, amount, escrow_status, created_at

### MySQL Stored Procedures

**`accept_bid(bid_id INT)`**
- Creates order entry
- Updates product status to "sold"
- Sets escrow_status to "held"
- Updates bid status to "accepted"

**`release_escrow(order_id INT)`**
- Updates escrow_status to "released"
- Completes payment flow

### MongoDB Collections

**product_images**
- productId, imageData (Binary), contentType, uploadDate

**delivery_logs**
- orderId, status, location, notes, timestamp

**reviews**
- orderId, userId, rating, comment, created_at

---

## 🎯 User Flow

### Farmer Journey
1. Sign up as Farmer
2. Login and navigate to dashboard
3. Add new product with image
4. View incoming bids from retailers
5. Accept best bid (triggers `accept_bid` procedure)
6. Track delivery updates
7. Release escrow after successful delivery

### Retailer Journey
1. Sign up as Retailer
2. Login and browse products
3. Place bid on desired product
4. Wait for farmer acceptance
5. Track order delivery
6. Leave review after completion

---

## 🚀 Deployment

### Backend (Render)

1. **Create account on [Render](https://render.com)**
2. **Create Web Service:**
   - Connect GitHub repository
   - Build command: `cd backend && npm install`
   - Start command: `node backend/app.js`
   - Add environment variables in Render dashboard

3. **Database Setup:**
   - Use Render managed MySQL database
   - Use MongoDB Atlas for MongoDB
   - Update environment variables with production URLs

### Frontend (Netlify)

1. **Create account on [Netlify](https://netlify.com)**
2. **Deploy site:**
   - Connect GitHub repository
   - Build command: `cd frontend && npm run build`
   - Publish directory: `frontend/dist`
   - Add environment variable: `VITE_API_URL=<your-render-backend-url>`

---

## 📊 Bonus Features

### Included Enhancements:
- ✅ Docker containerization for all services
- ✅ Postman collection for API testing
- ✅ JWT-based authentication
- ✅ MongoDB GridFS for image storage
- ✅ Delivery tracking timeline
- ✅ Escrow simulation with stored procedures

### Future Enhancements (Optional):
- 📈 Sales analytics dashboard with Chart.js
- 💳 Razorpay payment gateway integration
- 📧 Email notifications
- 🔔 Real-time WebSocket notifications
- 📱 Mobile app with React Native

---

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

---

## 📄 License

This project is created for educational purposes.

---

## 👥 Support

For issues or questions:
- Create an issue in the repository
- Contact: support@agrichain.com

---

## 🎓 Academic Context

This project demonstrates:
- Full-stack development with modern frameworks
- Dual database architecture (SQL + NoSQL)
- RESTful API design
- JWT authentication
- Stored procedures and database transactions
- File upload handling
- Docker containerization

Perfect for DBMS course projects and hackathons! 🏆
