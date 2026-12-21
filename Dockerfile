FROM node:26-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv
COPY worker/requirements.txt worker/requirements.txt
RUN python3 -m venv /opt/parser && /opt/parser/bin/pip install --no-cache-dir -r worker/requirements.txt
ENV PATH="/opt/parser/bin:$PATH"
COPY package*.json ./
RUN npm ci
COPY --chown=node:node . .
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_CONTACT_EMAIL
ARG NEXT_PUBLIC_SOCIAL_URL
RUN npm run build && chown -R node:node .next
USER node
CMD ["npm","start"]
