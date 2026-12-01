# Wanderlust

Wanderlust is a local demo for discovering unique stays across India. Browse six sample properties, filter by location, guest capacity and category, save favorites, and make demo reservations.

## Run in VS Code

1. Install Node.js 20 or newer and extract the ZIP.
2. Open the extracted `Wanderlust` folder using **File → Open Folder** in VS Code.
3. Open **Terminal → New Terminal**, then run:

   ```bash
   npm start
   ```

4. Open http://localhost:3000. Use Ctrl+C in the terminal to stop the server. Use `npm run dev` for automatic server restarts while editing the backend.

The project uses standard Node.js, HTML, CSS, and JavaScript. No dependency installation, API keys, internet connection, or database setup is required once you have the project and Node.js.

## Source files

| Path | Purpose |
| --- | --- |
| `server.js` | HTTP server, listing endpoint, reservation validation and persistence |
| `stays.json` | Six sample properties with prices and descriptions |
| `public/index.html` | Main page and reservation dialog |
| `public/style.css` | Responsive layout and visual styling |
| `public/app.js` | Search, category filters, favorites and reservation interface |
| `public/images/` | Bundled demo property images |

Favorites are stored in the current browser. Demo reservations are saved to `data/bookings.json`, created on first reservation. The server calculates the total and rejects overlapping dates for a property. Dates use Indian Standard Time. This local demo includes sample properties and simulated reservations. There are no accounts or payment integrations.
