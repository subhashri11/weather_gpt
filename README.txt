SKYLINE — Live Weather Dashboard

1. Get a free key: https://home.openweathermap.org/api_keys (new keys can take up to 2 hours to activate).
2. Open script.js, line 5, and replace YOUR_API_KEY with your key.
3. Open index.html in a browser. For location access, serve it locally:
   python3 -m http.server 8000   then visit http://localhost:8000
Note: UV index uses a legacy endpoint; if your plan lacks it, the card shows N/A.
