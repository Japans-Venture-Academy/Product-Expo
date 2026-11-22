# Development image for the Next.js app (D11). Production runs on Vercel;
# the self-hosted production image will be Dockerfile.prod (build step 11).
FROM node:22-alpine

WORKDIR /app

# Install dependencies inside the image (Linux/musl binaries). Copying only the
# manifests first lets Docker cache this layer until dependencies change.
COPY package.json package-lock.json ./
RUN npm ci

# docker-compose.yml bind-mounts the source over /app, so this copy only matters
# when the image is run without compose.
COPY . .

EXPOSE 3000

# Listen on all interfaces so the port published by Docker reaches the server.
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]
