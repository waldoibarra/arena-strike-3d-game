# List available recipes
default:
    @just --list

# Install dev tooling (the game itself has no dependencies — Three.js loads from CDN);
# postinstall fetches Playwright's bundled Chromium (no system browser needed)
install:
    npm install

# Serve the game at http://localhost:8642
run:
    python3 -m http.server 8642

# Play the game in headless Chromium, screenshot it, fail on console errors
test:
    #!/usr/bin/env bash
    set -euo pipefail
    python3 -m http.server 8642 >/dev/null 2>&1 &
    SERVER_PID=$!
    trap 'kill $SERVER_PID' EXIT
    sleep 1
    node test/smoke.js

# Regenerate the README screenshots in docs/
screenshots:
    #!/usr/bin/env bash
    set -euo pipefail
    python3 -m http.server 8642 >/dev/null 2>&1 &
    SERVER_PID=$!
    trap 'kill $SERVER_PID' EXIT
    sleep 1
    node scripts/screenshots.js
