git pull
concurrently \"npm --prefix backend i\" \"npm --prefix frontend i\""
npm run build
systemctl restart portfolio