# Use standard official lightweight Node image
FROM node:20-alpine

# Set the working directory directly in the container
WORKDIR /usr/src/app

# Copy the package.json and package-lock.json if available
COPY package*.json ./

# Install production dependencies only to keep the image small
RUN npm install --production

# Copy the entire backend and public frontend codebase into the container
COPY . .

# Expose the API port
EXPOSE 3000

# Start the node server
CMD ["npm", "start"]
