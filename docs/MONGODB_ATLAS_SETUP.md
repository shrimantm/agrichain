# MongoDB Atlas Setup Guide

This guide will help you set up MongoDB Atlas for the Agrichain project.

## Step 1: Create MongoDB Atlas Account

1. Go to [MongoDB Atlas](https://cloud.mongodb.com/)
2. Click "Try Free" and create an account
3. Verify your email address

## Step 2: Create a Cluster

1. After login, click "Create a Deployment"
2. Choose "M0 Sandbox" (Free tier)
3. Select a cloud provider and region (preferably close to your location)
4. Name your cluster (e.g., "Cluster0")
5. Click "Create Deployment"

## Step 3: Create Database User

1. In the "Security" tab, click "Database Access"
2. Click "Add New Database User"
3. Choose "Password" authentication
4. Create a username and strong password
5. Set privileges to "Read and write to any database"
6. Click "Add User"

## Step 4: Configure Network Access

1. In the "Security" tab, click "Network Access"
2. Click "Add IP Address"
3. For development, click "Allow Access from Anywhere" (0.0.0.0/0)
4. For production, add only your specific IP addresses
5. Click "Confirm"

## Step 5: Get Connection String

1. Go to "Deployment" → "Database"
2. Click "Connect" on your cluster
3. Choose "Connect your application"
4. Select "Node.js" and version "4.1 or later"
5. Copy the connection string

The connection string will look like:
```
mongodb+srv://<username>:<password>@cluster0.fwkn4.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
```

## Step 6: Update Your Project

1. Replace `<username>` and `<password>` in the connection string with your actual credentials
2. Update the `MONGO_URI` in your `.env` file:
   ```
   MONGO_URI=mongodb+srv://yourusername:yourpassword@cluster0.fwkn4.mongodb.net/?appName=Cluster0
   ```

## Important Notes

- ⚠️ **Never commit your actual credentials to version control**
- 🔐 Use environment variables for sensitive data
- 🌐 The collections (`products`, `delivery_logs`, `reviews`) will be created automatically
- 📁 GridFS will be used for storing product images
- 🔄 Connection pooling is handled automatically by the MongoDB driver

## Troubleshooting

### Connection Issues
- Ensure your IP is whitelisted in Network Access
- Verify username and password are correct
- Check if the cluster is running

### Authentication Errors
- Make sure the database user has proper permissions
- Verify the password doesn't contain special characters that need URL encoding

### Network Timeouts
- Try a different region for your cluster
- Check your firewall settings

## Security Best Practices

1. **Use Strong Passwords**: Generate complex passwords for database users
2. **Restrict Network Access**: Only allow IPs that need access
3. **Regular Rotation**: Change passwords periodically
4. **Environment Variables**: Never hardcode credentials in your code
5. **Backup**: Enable automatic backups in Atlas

---

For more detailed information, visit the [MongoDB Atlas Documentation](https://docs.atlas.mongodb.com/).