# Opens File Explorer selecting the extension folder and opens Chrome/Edge extensions pages
$extPath = "C:\Users\RAFAELFERREIRABONFIM\Desktop\burla-futuro\extension"
if (Test-Path $extPath) {
    # Open Explorer and select folder
    Start-Process -FilePath "explorer.exe" -ArgumentList ("/select,`"$extPath`"")
} else {
    Write-Host "Extension folder not found: $extPath"
}

# Try to open Chrome and Edge extensions pages (works if browsers are installed and on PATH)
try { Start-Process -FilePath "chrome.exe" -ArgumentList "chrome://extensions/" -ErrorAction SilentlyContinue } catch {}
try { Start-Process -FilePath "msedge.exe" -ArgumentList "edge://extensions/" -ErrorAction SilentlyContinue } catch {}

Write-Host "Explorer opened. If browser didn't open, launch it and navigate to chrome://extensions or edge://extensions to Load unpacked extension."