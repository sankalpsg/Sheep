Write-Host "Starting local server..." -ForegroundColor Green
Write-Host ""
Write-Host "Open your browser and go to: http://localhost:8000" -ForegroundColor Yellow
Write-Host ""
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Cyan
Write-Host ""

# Try Python first
try {
    python -m http.server 8000
} catch {
    # If Python fails, try Node.js http-server
    try {
        npx http-server -p 8000
    } catch {
        Write-Host "Error: Neither Python nor Node.js found." -ForegroundColor Red
        Write-Host "Please install Python or Node.js, or just open index.html directly in your browser." -ForegroundColor Yellow
    }
}

