#!/bin/bash
set -e

echo "Pulling latest changes..."
git pull

echo "Installing backend dependencies..."
npm --prefix backend install

echo "Installing frontend dependencies..."
npm --prefix frontend install

echo "Building Building project..."
npm run build

echo "Restarting portfolio service..."
sudo systemctl restart portfolio

echo "Update complete!"
