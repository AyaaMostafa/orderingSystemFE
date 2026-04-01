# Ordering System - Frontend

Simple static frontend (HTML/CSS/JS) that integrates with the provided .NET 6 API.

Files:
- index.html — main UI
- styles.css — basic styles
- app.js — application logic

Usage:
1. Ensure your backend (API) is running at `https://localhost:7024` (or update `baseUrl` in `app.js`).
2. Serve the frontend files from a static server (recommended). Examples:

  - VS Code: use Live Server extension and open `index.html`.
  - Python (quick):

    ```bash
    python -m http.server 5500
    ```

    then open http://localhost:5500/index.html

3. Register or Login using the Auth endpoints. After login you can create orders, view all orders and view/delete your own orders.

Notes:
- The frontend stores the JWT in `localStorage` and attaches it to requests.
- Deletion-monitoring: the frontend tracks deletions that happened on the same day the orders were created. If a customer deletes 3 or more such orders it sets a 6-hour client-side ban preventing order creation. For server-side enforcement update the API to validate this rule.
