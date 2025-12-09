# How to Run the Sheep Game Admin Application

## Option 1: Open Directly in Browser (Easiest - No Server Needed)

Since this is a static HTML application, you can simply:

1. **Double-click** `index.html` in Windows Explorer, OR
2. **Right-click** `index.html` → **Open with** → Choose your browser (Chrome, Firefox, Edge, etc.)

This will open the application directly in your browser. No server needed!

**Note:** Some browsers may have security restrictions when opening files directly. If you see any issues, use Option 2.

---

## Option 2: Use a Local Server (Recommended)

### Using Python (if installed):

1. Open PowerShell or Command Prompt in this folder
2. Run:
   ```bash
   python -m http.server 8000
   ```
3. Open your browser and go to: `http://localhost:8000`

### Using Node.js (if installed):

1. Install http-server globally (one time only):
   ```bash
   npm install -g http-server
   ```
2. Run:
   ```bash
   http-server -p 8000
   ```
3. Open your browser and go to: `http://localhost:8000`

### Using the Provided Scripts:

**Windows Batch File:**
- Double-click `start-server.bat`

**PowerShell Script:**
- Right-click `start-server.ps1` → Run with PowerShell

---

## Option 3: Using VS Code

1. Install the "Live Server" extension in VS Code
2. Right-click on `index.html`
3. Select "Open with Live Server"

---

## Troubleshooting

### "localhost refused to connect"
- Make sure a server is actually running
- Check that the port (8000) is correct
- Try opening `index.html` directly instead (Option 1)

### File upload doesn't work
- This is normal when opening files directly - use a local server (Option 2)

### JavaScript errors in console
- Make sure all files (`index.html`, `styles.css`, `script.js`) are in the same folder
- Check browser console (F12) for specific error messages

---

## Quick Start

**Simplest way:** Just double-click `index.html` and it should open in your default browser!

