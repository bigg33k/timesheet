FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY client/package*.json ./client/
RUN npm --prefix client install

COPY . .

EXPOSE 3001
EXPOSE 5173

ENV DB_PATH=/data/timesheet.db

VOLUME ["/data"]

CMD ["npm", "run", "dev"]
