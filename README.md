# Koolp Medical Data Backend Website

## Setup & Run
1. Extract this ZIP file.
2. Open terminal inside `koolp-backend-website` and run:
   ```bash
   npm install
   npm start
   ```
3. Open `http://localhost:3000` in your browser.

## Where Data Is Saved
Whenever any user anywhere in the world submits or updates their form, the Node.js/Express backend saves and deduplicates their record by verified phone number inside the server's **`koolp/`** folder:
- `koolp/users_data.json` (Master database keyed by phone number — zero redundancy)
- `koolp/user_<phone>.json` (Individual JSON file per verified user)
