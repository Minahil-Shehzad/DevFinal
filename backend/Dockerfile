# Use Node.js 18
FROM node:18

# Set working directory
WORKDIR /app

# Copy package.json and package-lock.json first
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy backend code
COPY . .

# Expose the port
EXPOSE 3000

# Start the app
CMD ["node", "server.js"]
