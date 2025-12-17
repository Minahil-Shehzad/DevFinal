# Use official Node.js image
FROM node:18

# Set working directory
WORKDIR /app

# Copy package.json and package-lock.json if frontend uses npm
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy frontend code
COPY . .

# Expose port (optional if using Node server for frontend)
EXPOSE 3000

# Start the frontend server (adjust if using static hosting)
CMD ["npm", "start"]
