#!/usr/bin/env bash
# Assemble "Highlight the important parts" (AI student ad). Inputs: clips/shotA.mp4 shotB.mp4 shotD.mp4,
# audio/segA-mark.mp3 segB-mark.mp3 (his on-camera lines in the Mark voice, same timing as the clips), vo-take.mp3,
# sfx-*.mp3, music-bed.mp3, and the snap-a-page ad for the insert and end card. Run: bash build.sh
# Every cut point has a default below for the clips in clips/ (version 2, the blue-eyed character, 2026-12-07).
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p work; cd work; for f in ../clips/*.mp4 ../audio/*; do ln -sf "$f" .; done; ffmpeg -v error -y -i shotA.mp4 -vn -ac 1 -ar 44100 shotA.wav
FONT=/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf
ROOT=$(git rev-parse --show-toplevel)
SNAP=$ROOT/brand/social/unspool-ad-snap-a-page.mp4
V="scale=1080:1920:flags=lanczos,fps=30,setsar=1,format=yuv420p"
ENC="-an -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -r 30"
cap() { # "line one|line two" id start end: two short centred lines, clear of the side buttons
  local l1="${1%%|*}" l2="${1#*|}" f=""; printf '%s' "$l1" > "cap-$2-1.txt"; printf '%s' "$l2" > "cap-$2-2.txt"
  for n in 1 2; do f="$f${f:+,}drawtext=fontfile=$FONT:textfile=cap-$2-$n.txt:fontsize=62:fontcolor=white:borderw=8:bordercolor=black:x=(w-tw)/2:y=$((1080 + (n-1)*80)):enable='between(t,$3,$4)'"; done; echo "$f"; }
calc() { echo "$1" | bc -l; }
ms() { printf "%.0f" "$(calc "($1) * 1000")"; }

# Shot A (the owner, 2026-12-07: "make it get to the painting quicker"): it starts on his first word, the pause after
# "you," is cut, and the spoken part plays at 1.15x with the pitch kept (the most a voice may be sped up). Pieces of
# shotA.mp4: A1 = A1_IN..A1_OUT ("Exam tip nobody tells you,") and A2 = A2_IN..A3_IN ("highlight the important", the
# roller swinging in), both at A_SPEED; A3 = A3_IN..A_END ("parts", the painting, his stare) at normal speed. Every
# cut is in a silence between words, and picture and voice are cut at the same points, so the lip sync holds.
A1_IN=${A1_IN:-0}; A1_OUT=${A1_OUT:-1.56}; A2_IN=${A2_IN:-1.82}; A3_IN=${A3_IN:-2.97}; A_END=${A_END:-6.95}
A_SPEED=${A_SPEED:-1.15}; A_ROLL=${A_ROLL:-2.5}; A_SFX_IN=${A_SFX_IN:-3.5}   # roller on the book; his voice ends
# Shot B: B1 = "Okay." and B2 = "So it's all important.", with the camera drift between them cut out.
B1_IN=${B1_IN:-1.30}; B1_OUT=${B1_OUT:-1.95}; B2_IN=${B2_IN:-2.45}; B_END=${B_END:-3.60}
D_IN=${D_IN:-0.2}; D_END=${D_END:-3.1}; C_LEN=4.8; E_LEN=3.7

L1=$(calc "($A1_OUT - $A1_IN) / $A_SPEED"); L2=$(calc "($A3_IN - $A2_IN) / $A_SPEED")
tA3=$(calc "$L1 + $L2")                                  # where A3 starts in the ad
A_LEN=$(calc "$tA3 + $A_END - $A3_IN")
tAsfx=$(calc "$tA3 + $A_SFX_IN - $A3_IN")                # where shot A's own sound (the roller) comes in
LB1=$(calc "$B1_OUT - $B1_IN"); B_LEN=$(calc "$LB1 + $B_END - $B2_IN"); D_LEN=$(calc "$D_END - $D_IN")

ffmpeg -v error -y -i shotA.mp4 -filter_complex "
  [0:v]trim=$A1_IN:$A1_OUT,setpts=(PTS-STARTPTS)/$A_SPEED[p1];
  [0:v]trim=$A2_IN:$A3_IN,setpts=(PTS-STARTPTS)/$A_SPEED[p2];
  [0:v]trim=$A3_IN:$A_END,setpts=PTS-STARTPTS[p3];
  [p1][p2][p3]concat=n=3:v=1:a=0,$V,$(cap 'exam tip|nobody tells you:' a1 0 "$L1"),$(cap 'highlight the|important parts' a2 "$L1" "$tAsfx")[v]" -map "[v]" $ENC v1.mp4
ffmpeg -v error -y -i segA-mark.mp3 -filter_complex "
  [0]aresample=44100,asplit=3[s1][s2][s3];
  [s1]atrim=$A1_IN:$A1_OUT,asetpts=PTS-STARTPTS,rubberband=tempo=$A_SPEED[x1];
  [s2]atrim=$A2_IN:$A3_IN,asetpts=PTS-STARTPTS,rubberband=tempo=$A_SPEED[x2];
  [s3]atrim=$A3_IN,asetpts=PTS-STARTPTS[x3];
  [x1][x2][x3]concat=n=3:v=0:a=1[out]" -map "[out]" segA-tight.wav
ffmpeg -v error -y -i shotB.mp4 -filter_complex "
  [0:v]trim=$B1_IN:$B1_OUT,setpts=PTS-STARTPTS[p1];
  [0:v]trim=$B2_IN:$B_END,setpts=PTS-STARTPTS[p2];
  [p1][p2]concat=n=2:v=1:a=0,$V,$(cap "okay. so it's|all important." b1 0.1 "$B_LEN")[v]" -map "[v]" $ENC v2.mp4
ffmpeg -v error -y -i segB-mark.mp3 -filter_complex "
  [0]aresample=44100,asplit=2[s1][s2];
  [s1]atrim=$B1_IN:$B1_OUT,asetpts=PTS-STARTPTS[x1];
  [s2]atrim=$B2_IN:$B_END,asetpts=PTS-STARTPTS[x2];
  [x1][x2]concat=n=2:v=0:a=1[out]" -map "[out]" segB-tight.wav
ffmpeg -v error -y -ss 0.6 -i "$SNAP" -t "$C_LEN" -vf "$V" $ENC v3.mp4
ffmpeg -v error -y -ss "$D_IN" -i shotD.mp4 -t "$D_LEN" -vf "$V,$(cap 'now I actually|get it.' d1 0.25 "$D_LEN")" $ENC v4.mp4
ffmpeg -v error -y -ss 9.25 -i "$SNAP" -t "$E_LEN" -vf "$V,fade=t=out:st=$(calc "$E_LEN - 0.25"):d=0.25" $ENC v5.mp4
printf "file 'v%s.mp4'\n" 1 2 3 4 5 > list.txt
ffmpeg -v error -y -f concat -safe 0 -i list.txt -c copy video.mp4

# place each part where the previous video segment actually ended (frame-rounded), so nothing drifts
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }
tB=$(dur v1.mp4); tC=$(calc "$tB + $(dur v2.mp4)"); tD=$(calc "$tC + $(dur v3.mp4)"); tE=$(calc "$tD + $(dur v4.mp4)")
TOT=$(calc "$tE + $(dur v5.mp4)")
printf "roller lands at about %.2f s; cuts: B %.2f  C %.2f  D %.2f  E %.2f  total %.2f\n" "$(calc "$L1 + ($A_ROLL - $A2_IN) / $A_SPEED")" "$tB" "$tC" "$tD" "$tE" "$TOT"

# One ElevenLabs take (vo-take.mp3), cut only in the silences between its sentences.
ffmpeg -v error -y -i vo-take.mp3 -ss 0 -t 4.9 voC.wav
ffmpeg -v error -y -i vo-take.mp3 -ss 5.3 -t 2.3 voD.wav
ffmpeg -v error -y -i vo-take.mp3 -ss 7.9 -t 3.55 voE.wav

ffmpeg -v error -y \
  -i segA-tight.wav -i shotA.wav -i segB-tight.wav -i voC.wav -i voD.wav -i voE.wav \
  -i sfx-shutter.mp3 -i sfx-whoosh.mp3 -i music-bed.mp3 \
  -f lavfi -t "$TOT" -i "anoisesrc=color=brown:amplitude=0.012:sample_rate=44100" \
  -filter_complex "
  [0]aresample=44100,adelay=0|0[a0];
  [1]aresample=44100,atrim=$A_SFX_IN:$A_END,asetpts=PTS-STARTPTS,afade=t=in:d=0.08,adelay=$(ms "$tAsfx")|$(ms "$tAsfx")[a1];
  [2]aresample=44100,adelay=$(ms "$tB")|$(ms "$tB")[a2];
  [3]aresample=44100,adelay=$(ms "$tC + 0.15")|$(ms "$tC + 0.15")[a3];
  [4]aresample=44100,adelay=$(ms "$tD")|$(ms "$tD")[a4];
  [5]aresample=44100,adelay=$(ms "$tE")|$(ms "$tE")[a5];
  [6]aresample=44100,volume=0.9,adelay=$(ms "$tC + 1.62")|$(ms "$tC + 1.62")[a6];
  [7]aresample=44100,volume=0.6,adelay=$(ms "$tC + 2.3")|$(ms "$tC + 2.3")[a7];
  [8]aresample=44100,atrim=0:$(calc "$TOT - $tC"),afade=t=in:d=0.4,afade=t=out:st=$(calc "$TOT - $tC - 0.8"):d=0.8,volume=0.16,adelay=$(ms "$tC")|$(ms "$tC")[a8];
  [9]atrim=0:$tC,afade=t=out:st=$(calc "$tC - 0.3"):d=0.3[a9];
  [a0][a1][a2][a3][a4][a5][a6][a7][a8][a9]amix=inputs=10:normalize=0:duration=longest,atrim=0:$TOT,loudnorm=I=-14:TP=-1.5:LRA=11[out]" \
  -map "[out]" -ac 2 -ar 44100 mix.wav

OUT=$ROOT/brand/social/unspool-ad-highlight-the-important-parts.mp4
ffmpeg -v error -y -i video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -af "volume=2.2dB,alimiter=limit=0.89" -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height -of csv=p=0 "$OUT"
