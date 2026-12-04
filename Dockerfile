FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY requirements.txt ./
RUN python3 -m venv /opt/venv && /opt/venv/bin/pip install --no-cache-dir -r requirements.txt
COPY server.js supabase_client.js predict_with_xgboost.py model.json feature_order.json resources.json ./
COPY services ./services
COPY routes ./routes
ENV NODE_ENV=production PYTHON_PATH=/opt/venv/bin/python PORT=3005
USER node
EXPOSE 3005
CMD ["node", "server.js"]
