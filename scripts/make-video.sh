#!/usr/bin/env bash
# Build the demo video from REAL screenshots of the running app.
# Usage: ./scripts/make-video.sh
# Inputs (all must be real captures of the live app):
#   screenshots/01-top.png  02-sectors.png  03-trending.png
#   screenshots/04-launches.png  05-sources.png
# Output: demo.mp4 (1280x720, 150s; no audio — captions carry the story).
# The script never invents frames: if a required screenshot is missing
# it stops and says which one, instead of substituting a mockup.
# Captions below name the numbers visible in the 2026-12-05 21:18 UTC
# capture set; if you re-shoot, re-check them against the new frames.
set -euo pipefail
cd "$(dirname "$0")/.."
for f in screenshots/01-top.png screenshots/02-sectors.png screenshots/03-trending.png screenshots/04-launches.png screenshots/05-sources.png; do
  if [ ! -f "$f" ]; then echo "MISSING: $f — capture it first"; exit 1; fi
done
command -v ffmpeg >/dev/null || { echo "ffmpeg not found"; exit 1; }
FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
printf '%s' "1. Which Solana narratives are gaining market share right now - live from CoinGecko" > "$TMP/c1.txt"
printf '%s' "2. Strongest in 24h: Tokenized Treasuries, up 1.13 percent. Weakest: Meme, down 13.44 percent" > "$TMP/c2.txt"
printf '%s' "3. Top Solana pool by 24h volume: ZEC / SOL, 26.84 million dollars" > "$TMP/c3.txt"
printf '%s' "4. Latest 40 Solana pools: pump-fun on top, median 24h volume 337 dollars" > "$TMP/c4.txt"
printf '%s' "5. Sources: CoinGecko categories plus GeckoTerminal, no key needed. Unknown is shown as unknown, never zero" > "$TMP/c5.txt"
cap() { echo "drawtext=fontfile=$FONT:textfile=$TMP/c$1.txt:fontcolor=white:fontsize=26:box=1:boxcolor=black@0.6:x=(w-text_w)/2:y=h-64"; }
CAP1=$(cap 1); CAP2=$(cap 2); CAP3=$(cap 3); CAP4=$(cap 4); CAP5=$(cap 5)
# 5 shots x 30s = 150s (2:30) — under the 3-minute limit.
ffmpeg -y -loglevel error \
  -loop 1 -t 30 -i screenshots/01-top.png \
  -loop 1 -t 30 -i screenshots/02-sectors.png \
  -loop 1 -t 30 -i screenshots/03-trending.png \
  -loop 1 -t 30 -i screenshots/04-launches.png \
  -loop 1 -t 30 -i screenshots/05-sources.png \
  -filter_complex "\
[0:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,$CAP1[v0]; \
[1:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,$CAP2[v1]; \
[2:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,$CAP3[v2]; \
[3:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,$CAP4[v3]; \
[4:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,$CAP5[v4]; \
[v0][v1][v2][v3][v4]concat=n=5:v=1:a=0[out]" \
  -map "[out]" -c:v libx264 -pix_fmt yuv420p -r 25 demo.mp4
echo "Wrote demo.mp4"
ffprobe -v error -show_entries format=duration -of csv=p=0 demo.mp4
