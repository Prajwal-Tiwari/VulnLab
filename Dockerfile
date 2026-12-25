# Use Node.js 20 alpine with build tools
FROM node:24-alpine

# Set working directory inside container
WORKDIR /app

# Copy package files first (for better caching)
COPY package.json package-lock.json ./

#installing runtime dependencies with temp native build tools
RUN apk add --no-cache --virtual .build-deps python3 make g++ \
    && npm ci --omit=dev \
    && apk del .build-deps

#Copying source files
COPY app.js ./
COPY routes/ ./routes/
COPY public/ ./public/
COPY db/database.js ./db/

#allow the non root user to create a SQLite database
RUN chown node:node /app/db

#Run the application as a non root user
USER node

# Expose port 3000
EXPOSE 3000

# Start the app
CMD ["node", "app.js"]