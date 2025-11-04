/**
 * API Test - Test signup and login endpoints
 * Run this after starting the server to test auth endpoints
 */

const axios = require('axios'); // You might need to install axios: npm install axios

const API_BASE = 'http://localhost:5000/api';

const testAuth = async () => {
  console.log('🧪 Testing Authentication API...\n');

  try {
    // Test 1: Health check
    console.log('1. Testing server health...');
    try {
      const healthResponse = await axios.get(`${API_BASE.replace('/api', '')}/health`);
      console.log('   ✅ Server is running:', healthResponse.data);
    } catch (error) {
      console.log('   ❌ Server health check failed:', error.message);
      return;
    }

    // Test 2: Signup
    console.log('2. Testing signup...');
    const signupData = {
      email: `test${Date.now()}@example.com`,
      password: 'testpassword123',
      name: 'Test User',
      role: 'farmer',
      phone: '+1234567890',
      address: '123 Test Street'
    };

    try {
      const signupResponse = await axios.post(`${API_BASE}/auth/signup`, signupData);
      console.log('   ✅ Signup successful:', signupResponse.data);
      
      // Test 3: Login with the same credentials
      console.log('3. Testing login...');
      const loginData = {
        email: signupData.email,
        password: signupData.password
      };

      try {
        const loginResponse = await axios.post(`${API_BASE}/auth/login`, loginData);
        console.log('   ✅ Login successful:', loginResponse.data);
      } catch (loginError) {
        console.log('   ❌ Login failed:');
        console.log('   Response:', loginError.response?.data || loginError.message);
        console.log('   Status:', loginError.response?.status);
      }

    } catch (signupError) {
      console.log('   ❌ Signup failed:');
      console.log('   Response:', signupError.response?.data || signupError.message);
      console.log('   Status:', signupError.response?.status);
    }

    // Test 4: Try login with invalid credentials
    console.log('4. Testing login with invalid credentials...');
    try {
      const invalidLogin = await axios.post(`${API_BASE}/auth/login`, {
        email: 'nonexistent@example.com',
        password: 'wrongpassword'
      });
      console.log('   ⚠️  This should have failed but didn\'t');
    } catch (error) {
      console.log('   ✅ Correctly rejected invalid login:', error.response?.data?.message);
    }

  } catch (error) {
    console.error('❌ Test setup error:', error.message);
  }

  console.log('\n📋 Instructions:');
  console.log('1. Make sure your server is running: npm run dev');
  console.log('2. Check the server logs for any errors');
  console.log('3. Verify Supabase connection with: npm run test-supabase');
};

// Manual test data for copy-paste testing
console.log('📋 Manual Test Data (copy-paste into Postman/browser):');
console.log('\n🔗 Signup POST http://localhost:5000/api/auth/signup');
console.log('Headers: Content-Type: application/json');
console.log('Body:');
console.log(JSON.stringify({
  email: "farmer@test.com",
  password: "password123",
  name: "John Farmer",
  role: "farmer",
  phone: "+1234567890",
  address: "123 Farm Road"
}, null, 2));

console.log('\n🔗 Login POST http://localhost:5000/api/auth/login');
console.log('Headers: Content-Type: application/json');
console.log('Body:');
console.log(JSON.stringify({
  email: "farmer@test.com",
  password: "password123"
}, null, 2));

// Uncomment the line below to run automated tests
// testAuth();

console.log('\n🚀 To run automated tests, install axios and uncomment the last line in this file');
console.log('npm install axios');