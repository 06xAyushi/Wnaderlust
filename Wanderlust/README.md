# Wanderlust

Wanderlust is a local demo for discovering unique stays across India. Browse six sample properties, search by destination, filter by category and guest count, save favorites in your browser, and make demo reservations stored locally in JSON.

## Run in VS Code PowerShell (Windows)

1. Install **Node.js 20 or newer** (`node -v`).
2. Open the `Wanderlust` folder in VS Code (**File → Open Folder**).
3. Open **Terminal → New Terminal** (PowerShell) and run:

   ```powershell
   npm start
   ```

   If you opened the parent repository folder instead, run:

   ```powershell
   cd Wanderlust
   npm start
   ```

4. Open **http://localhost:3000** in your browser.
5. Use `Ctrl + C` in the terminal to stop the server, or run `npm run dev` to automatically restart the server when editing `server.js`.

No `npm install`, database server, internet access, or API keys are required.

## Source Files

| Path | Purpose |
| --- | --- |
| `server.js` | Node.js HTTP server, static asset serving, `/api/stays` and `/api/bookings` endpoints, validation, and JSON persistence |
| `stays.json` | Six sample stays in Manali, Goa, Jaipur, Munnar, Alappuzha, and Udaipur with photos and highlights |
| `public/index.html` | Main page layout and property details/booking `<dialog>` |
| `public/style.css` | Warm cream & deep green visual theme and responsive desktop/tablet/mobile styles |
| `public/app.js` | Search, category/guest filters, gallery switcher, `localStorage` favorites, and booking UI |
| `public/images/` | Bundled hero and property photographs |
| `data/bookings.json` | Auto-created on your first demo reservation to store bookings locally |

## How It Works (Interview Quick Notes)

- **Server-side pricing & validation**: Even though the browser shows a live price preview (`nights × price`), `POST /api/bookings` recalculates `nights * stay.price` on the server from `stays.json` so client-side edits cannot alter the price.
- **Overlap prevention**: A new booking `[checkIn, checkOut)` overlaps an existing booking for the same `stayId` when `checkIn < existing.checkOut && checkOut > existing.checkIn`. Checking out on the same day another guest checks in is allowed.
- **Atomic file writes**: Bookings are written to `bookings.json.tmp` and renamed to `bookings.json` so partial writes do not corrupt saved data.
- **Favorites**: Stored under `wanderlust-favorites` in browser `localStorage`; there are no user accounts or real payments in this demo.
