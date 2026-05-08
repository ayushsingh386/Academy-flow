FROM node:20-alpine

# Install build dependencies for some packages if needed
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (including devDependencies for build)
RUN npm install

# Copy source code
COPY . .

# Build TypeScript to JavaScript
RUN npm run build

# Expose backend port
EXPOSE 5000

# Start the production server
CMD ["npm", "start"]
