# Wanderlust

Wanderlust is a local vacation rental marketplace. Hosts can publish properties and manage reservations. Guests can search by location, dates, capacity and category, save favorites, and reserve hosted stays. Select **Show sample stays** to try the reservation flow with sample properties.

## Run in VS Code

1. Install Node.js 20 or newer.
2. Open the repository root or the inner `Wanderlust` app folder in VS Code.
3. Open **Terminal → New Terminal**, then run `npm.cmd start` in Windows PowerShell or:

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

Create an account or sign in to reserve stays and manage your trips. Open **Hosting** to create a listing with location, price, capacity, description, amenities, and an optional HTTPS photo URL. Enable **Show in search and accept reservations** when the listing is ready. Unpublishing hides it from guests and keeps existing reservations visible to both parties.

Hosts and guests can exchange private messages from an active reservation. Guests can post one public review after checkout. The server calculates the total, rejects overlapping dates, and checks the price shown to the guest before confirming. Cancelling a reservation reopens its dates. Dates use Indian Standard Time.

The server stores salted password hashes, listings and reservations in `data/users.json`, `data/listings.json` and `data/bookings.json`. Restarting the server ends active sign-in sessions. Favorites are stored per account in the current browser. Sample reservations made before accounts were added continue to block their dates and have no account owner.

This version runs on localhost with file-based storage and does not charge guests or pay hosts.

## Deploy the Node app

Use a Node.js 20+ hosting service with the repository root as the working directory and `npm start` as the start command. Set `APP_ORIGIN` to the public HTTPS origin and `DATA_DIR` to a mounted persistent directory. The server uses the platform's `PORT` and listens on all interfaces when `APP_ORIGIN` is set. Run one instance with this file-based store.
