#!/usr/bin/env bash
# Assemble "Highlight the important parts" (AI student ad). Inputs in this folder:
#   shotA.mp4 segA-mark.mp3 shotA.wav   shotB.mp4 segB-mark.mp3   shotD.mp4   vo-take.mp3   sfx-*.mp3 music-bed.mp3
# Env (seconds): A_END=7.9 B_IN=1.0 B_END=4.0 B_VO_AT=0.3 B_CAP_IN=0.5 D_IN=0 D_END=2.9
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p work; cd work; for f in ../clips/*.mp4 ../audio/*; do ln -sf "$f" .; done; for s in A B; do ffmpeg -v error -y -i shot$s.mp4 -vn -ac 1 -ar 44100 shot$s.wav; done
FONT=/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf
ROOT=$(git rev-parse --show-toplevel)
SNAP=$ROOT/brand/social/unspool-ad-snap-a-page.mp4
V="scale=1080:1920:flags=lanczos,fps=30,setsar=1,format=yuv420p"
ENC="-an -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -r 30"
cap() { # "line one|line two" id start end: two short centred lines, clear of the side buttons
  local l1="${1%%|*}" l2="${1#*|}" f=""; printf '%s' "$l1" > "cap-$2-1.txt"; printf '%s' "$l2" > "cap-$2-2.txt"
  for n in 1 2; do f="$f${f:+,}drawtext=fontfile=$FONT:textfile=cap-$2-$n.txt:fontsize=62:fontcolor=white:borderw=8:bordercolor=black:x=(w-tw)/2:y=$((1080 + (n-1)*80)):enable='between(t,$3,$4)'"; done; echo "$f"; }

A_END=${A_END:-7.9}; C_LEN=4.8; E_LEN=3.7
B_LEN=$(echo "$B_END - $B_IN" | bc -l); D_LEN=$(echo "$D_END - $D_IN" | bc -l)

ffmpeg -v error -y -i shotA.mp4 -t "$A_END" -vf "$V,$(cap 'exam tip|nobody tells you:' a1 0.3 1.95),$(cap 'highlight the|important parts' a2 2.15 3.9)" $ENC v1.mp4
ffmpeg -v error -y -ss "$B_IN" -i shotB.mp4 -t "$B_LEN" -vf "$V,$(cap "okay. so it's|all important." b1 "$B_CAP_IN" "$B_LEN")" $ENC v2.mp4
ffmpeg -v error -y -ss 0.6 -i "$SNAP" -t "$C_LEN" -vf "$V" $ENC v3.mp4
ffmpeg -v error -y -ss "$D_IN" -i shotD.mp4 -t "$D_LEN" -vf "$V,$(cap 'now I actually|get it.' d1 0.25 "$D_LEN")" $ENC v4.mp4
ffmpeg -v error -y -ss 9.25 -i "$SNAP" -t "$E_LEN" -vf "$V,fade=t=out:st=$(echo "$E_LEN - 0.25" | bc -l):d=0.25" $ENC v5.mp4
printf "file 'v%s.mp4'\n" 1 2 3 4 5 > list.txt
ffmpeg -v error -y -f concat -safe 0 -i list.txt -c copy video.mp4

tB=$A_END
tC=$(echo "$tB + $B_LEN" | bc -l)
tD=$(echo "$tC + $C_LEN" | bc -l)
tE=$(echo "$tD + $D_LEN" | bc -l)
TOT=$(echo "$tE + $E_LEN" | bc -l)
ms() { printf "%.0f" "$(echo "($1) * 1000" | bc -l)"; }
echo "cuts: B $tB  C $tC  D $tD  E $tE  total $TOT"

# One ElevenLabs take (vo-take.mp3), cut only in the silences between its sentences.
ffmpeg -v error -y -i vo-take.mp3 -ss 0 -t 4.9 voC.wav
ffmpeg -v error -y -i vo-take.mp3 -ss 5.3 -t 2.3 voD.wav
ffmpeg -v error -y -i vo-take.mp3 -ss 7.9 -t 3.55 voE.wav

ffmpeg -v error -y \
  -i segA-mark.mp3 -i shotA.wav -i segB-mark.mp3 -i voC.wav -i voD.wav -i voE.wav \
  -i sfx-shutter.mp3 -i sfx-whoosh.mp3 -i music-bed.mp3 \
  -f lavfi -t "$TOT" -i "anoisesrc=color=brown:amplitude=0.012:sample_rate=44100" \
  -filter_complex "
  [0]aresample=44100,adelay=0|0[a0];
  [1]aresample=44100,atrim=3.9:$A_END,asetpts=PTS-STARTPTS,afade=t=in:d=0.08,adelay=3900|3900[a1];
  [2]aresample=44100,adelay=$(ms "$tB + $B_VO_AT")|$(ms "$tB + $B_VO_AT")[a2];
  [3]aresample=44100,adelay=$(ms "$tC + 0.15")|$(ms "$tC + 0.15")[a3];
  [4]aresample=44100,adelay=$(ms "$tD")|$(ms "$tD")[a4];
  [5]aresample=44100,adelay=$(ms "$tE")|$(ms "$tE")[a5];
  [6]aresample=44100,volume=0.9,adelay=$(ms "$tC + 1.62")|$(ms "$tC + 1.62")[a6];
  [7]aresample=44100,volume=0.6,adelay=$(ms "$tC + 2.3")|$(ms "$tC + 2.3")[a7];
  [8]aresample=44100,atrim=0:$(echo "$TOT - $tC" | bc -l),afade=t=in:d=0.4,afade=t=out:st=$(echo "$TOT - $tC - 0.8" | bc -l):d=0.8,volume=0.16,adelay=$(ms "$tC")|$(ms "$tC")[a8];
  [9]atrim=0:$tC,afade=t=out:st=$(echo "$tC - 0.3" | bc -l):d=0.3[a9];
  [a0][a1][a2][a3][a4][a5][a6][a7][a8][a9]amix=inputs=10:normalize=0:duration=longest,atrim=0:$TOT,loudnorm=I=-14:TP=-1.5:LRA=11[out]" \
  -map "[out]" -ac 2 -ar 44100 mix.wav

OUT=$ROOT/brand/social/unspool-ad-highlight-the-important-parts.mp4
ffmpeg -v error -y -i video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -af "volume=2.2dB,alimiter=limit=0.89" -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height -of csv=p=0 "$OUT"
