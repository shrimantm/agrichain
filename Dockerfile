# Backend Dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY backend/package*.json ./

# Install dependencies
RUN npm install --production

# Copy application code
COPY backend/ .

# Expose port
EXPOSE 3000

# Start application
CMD ["node", "app.js"]
