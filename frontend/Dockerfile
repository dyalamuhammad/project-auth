FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY package.json package-lock.json ./
RUN npm ci
ARG BACKEND_URL=http://backend:8080
ENV BACKEND_URL=$BACKEND_URL
EXPOSE 3000
CMD ["npm", "start"]