#!/bin/bash
# Runs once, as root, when the server is created. Log: /var/log/cloud-init-output.log
set -euo pipefail
SITE_ADDRESS="$1"
# Spare memory on disk, so building the app cannot fail on a 4 GB server.
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
swapon -a
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y docker.io docker-compose-v2 docker-buildx git
systemctl enable --now docker
[ -d /opt/hireproof ] || git clone --depth 1 https://github.com/umangjzx/HireProof.git /opt/hireproof
cd /opt/hireproof/deploy
if [ ! -f .env ]; then
  # main.bicep leaves the Azure AI address and key in /root/ai.env.
  (umask 077; { printf 'SITE_ADDRESS=%s\nSTAFF_TOKEN=%s\n' "$SITE_ADDRESS" "$(openssl rand -hex 24)"; cat /root/ai.env; } > .env)
  rm /root/ai.env
fi
docker compose up -d --build
