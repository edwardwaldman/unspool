#!/usr/bin/env bash
# Encode 1080x1920 frames + mix.wav like tools/encode.sh: brand/social/full-frame/unspool-ad-<name>.mp4 (full frame) and
# brand/social/unspool-ad-<name>.mp4 (the frame at 86%, a little above centre, over a blurred copy: the safe zone, rule 3).
#   bash brand/ads/bite-force-prehistoric/encode-hd.sh <frames dir> <name>
set -euo pipefail
frames=$1; name=$2; here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../../.." && pwd)
SAFE="[0:v]split[a][b];[a]scale=135:240,boxblur=6:2,scale=1080:1920,eq=brightness=-0.13:saturation=0.85[bg];[b]scale=928:1650[fg];[bg][fg]overlay=76:87,format=yuv420p"
mkdir -p "$root/brand/social/full-frame"
ffmpeg -v error -y -framerate 30 -i "$frames/f%05d.jpg" -i "$here/mix.wav" -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "$root/brand/social/full-frame/unspool-ad-$name.mp4"
ffmpeg -v error -y -i "$root/brand/social/full-frame/unspool-ad-$name.mp4" -filter_complex "$SAFE" -c:v libx264 -preset medium -crf 19 -c:a copy -movflags +faststart "$root/brand/social/unspool-ad-$name.mp4"
echo "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$root/brand/social/unspool-ad-$name.mp4")s  brand/social/unspool-ad-$name.mp4"
