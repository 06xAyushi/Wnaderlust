# Wanderlust

Wanderlust is a demo Airbnb-style vacation rental marketplace for unique stays across India. It uses Node.js (built-in `http`, `fs`, `path`, and `crypto` modules) and plain HTML, CSS, and JavaScript — no external npm packages, API keys, or database setup required.

## Run in VS Code PowerShell (Windows)

1. Make sure **Node.js 20 or newer** is installed (`node -v`).
2. Open this project folder in VS Code (**File → Open Folder**).
3. Open **Terminal → New Terminal** (PowerShell) and run:

   ```powershell
   cd Wanderlust
   npm start
   ```

   *(Or run `npm start` directly from the outer folder — both work.)*

4. Open **http://localhost:3000** in your browser.
5. Press `Ctrl + C` in the PowerShell terminal to stop the server. For auto-restart while editing `server.js`, run `npm run dev`.

## Features

- **Responsive Home Page**: Six curated Indian stays (Manali, Assagao/Goa, Jaipur, Munnar, Alappuzha, Udaipur) showing photos, location, rating, guest capacity, and nightly price in `₹`.
- **Search & Filters**: Filter by destination keyword, stay category, and guest count, with a helpful empty state and reset button when nothing matches.
- **Property Details Gallery**: Modal view with multiple photos (thumbnail strip and next/prev controls), description, highlights, guest capacity, and booked-date visibility.
- **Demo Booking Engine**: Check-in, check-out, guest count, and live price preview. The server recalculates the final price, validates dates (IST) and capacity, rejects overlapping bookings (`409 Conflict`), and saves reservations to `Wanderlust/data/bookings.json`.
- **Favorites & Saved Stays**: Heart button saves stays in browser `localStorage` with a dedicated **Saved stays** view.

## Project Structure

See [Wanderlust/README.md](Wanderlust/README.md) for detailed file descriptions and API notes.
