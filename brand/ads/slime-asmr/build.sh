#!/usr/bin/env bash
# Assemble "Slime ASMR study" (AI student, satisfying slime + whisper). Inputs: clips/shotA.mp4 (Veo 3.1, 8 s, with its
# own slime sounds), clips/shotC.mp4 (used for its slime sounds only, see README), audio/vo.mp3 (one ElevenLabs whisper
# take), audio/sfx-shutter-v2.mp3, and the snap-a-page ad for the insert and end card. Run: bash build.sh
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p work; cd work; for f in ../clips/*.mp4 ../audio/*; do ln -sf "$f" .; done
FONT=/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf
ROOT=$(git rev-parse --show-toplevel)
SNAP=$ROOT/brand/social/unspool-ad-snap-a-page.mp4
V="scale=1080:1920:flags=lanczos,fps=30,setsar=1,format=yuv420p"
ENC="-an -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -r 30"
cap() { # "line one|line two[|line three]" id start end: short centred lines, x 270-810, y 1080 down
  local IFS='|' n=0 f=""; for l in $1; do n=$((n + 1)); printf '%s' "$l" > "cap-$2-$n.txt"
    f="$f${f:+,}drawtext=fontfile=$FONT:textfile=cap-$2-$n.txt:fontsize=62:fontcolor=white:borderw=8:bordercolor=black:x=(w-tw)/2:y=$((1080 + (n-1)*80)):enable='between(t,$3,$4)'"; done; echo "$f"; }
calc() { echo "$1" | bc -l; }
ms() { printf "%.0f" "$(calc "($1) * 1000")"; }
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$1"; }

# The voice is one take (vo.mp3, 15.65 s), cut only in the silences between sentences (word times from ElevenLabs):
#   P1 0-6.30      "Okay... the chapter you've been avoiding. Don't reread it. Just snap a picture of the page."
#   P2 6.30-11.40  "Unspool turns it into short reels... with a voice, captions, and a quiz at the end."
#   P3 11.40-13.85 "So you can learn it... while you relax."      P4 13.85-end "unspool dot c c."
O=${O:-0.5}          # slime sounds alone before her first word (the hook is the sound)
GAP2=${GAP2:-0.4}    # extra pause before P2, so "short reels" lands on the reels and "a quiz" on the quiz line
A_LEN=$(calc "$O + 4.53")    # shot A until "Just snap..."; the insert's shutter (1.67 s in) then lands after "page."
I_LEN=${I_LEN:-7.27}         # snap-a-page insert from 0.6 s: phone, shutter 1.67, reels 3.6, "Narrated, captioned..." 5.85
B_IN=${B_IN:-5.3}            # back to shot A after the insert: she lifts and folds the slime and smiles (5.3-8.0)
E_LEN=3.7

ffmpeg -v error -y -i shotA.mp4 -t "$A_LEN" -vf "$V,$(cap 'okay...' a1 0.55 1.45),$(cap 'the chapter|you'"'"'ve been|avoiding.' a2 1.45 3.55),$(cap "don't|reread it." a3 3.65 "$A_LEN")" $ENC v1.mp4
ffmpeg -v error -y -ss 0.6 -i "$SNAP" -t "$I_LEN" -vf "$V" $ENC v2.mp4
ffmpeg -v error -y -ss "$B_IN" -i shotA.mp4 -vf "$V,$(cap 'so you can|learn it...' b1 0.1 1.2),$(cap 'while you|relax.' b2 1.2 9)" $ENC v3.mp4
ffmpeg -v error -y -ss 9.25 -i "$SNAP" -t "$E_LEN" -vf "$V,fade=t=out:st=$(calc "$E_LEN - 0.25"):d=0.25" $ENC v4.mp4
printf "file 'v%s.mp4'\n" 1 2 3 4 > list.txt
ffmpeg -v error -y -f concat -safe 0 -i list.txt -c copy video.mp4

# place each part where the previous video segment actually ended (frame-rounded), so nothing drifts
tI=$(dur v1.mp4); tB=$(calc "$tI + $(dur v2.mp4)"); B_LEN=$(dur v3.mp4); tE=$(calc "$tB + $B_LEN"); TOT=$(dur video.mp4)
tP2=$(calc "$O + 6.30 + $GAP2")      # where each voice piece starts in the ad
tP3=$(calc "$tB + 0.15 - 0.187")     # her first word 0.15 s after the cut back to her (P3 opens on 0.187 s of silence)
tP4=$(calc "$tE + 0.2 - 0.152")      # "unspool dot c c" 0.2 s into the end card
printf "cuts: insert %.2f  back to her %.2f  end card %.2f  total %.2f\n" "$tI" "$tB" "$tE" "$TOT"

# Sound: the voice +11 dB (the take is a quiet whisper, -27 LUFS). The slime bed is shot A's own audio in sync with its
# picture, full for the first half second, then about 10 LU under the voice. Under the insert: shot C's slime sounds,
# quieter, plus the shutter on the flash. Under the end card: shot A's squishes again, fading out.
ffmpeg -v error -y \
  -i vo.mp3 -i shotA.mp4 -i shotC.mp4 -i sfx-shutter-v2.mp3 \
  -filter_complex "
  [0]aresample=44100,volume=11dB,asplit=4[v1][v2][v3][v4];
  [v1]atrim=0:6.30,asetpts=PTS-STARTPTS,adelay=$(ms "$O")|$(ms "$O")[p1];
  [v2]atrim=6.30:11.40,asetpts=PTS-STARTPTS,adelay=$(ms "$tP2")|$(ms "$tP2")[p2];
  [v3]atrim=11.40:13.85,asetpts=PTS-STARTPTS,adelay=$(ms "$tP3")|$(ms "$tP3")[p3];
  [v4]atrim=13.85,asetpts=PTS-STARTPTS,adelay=$(ms "$tP4")|$(ms "$tP4")[p4];
  [1:a]aresample=44100,pan=mono|c0=0.5*c0+0.5*c1,asplit=3[a1][a2][a3];
  [a1]atrim=0:$tI,asetpts=PTS-STARTPTS,volume=eval=frame:volume='1-0.6*min(1,max(0,(t-$O+0.05)/0.25))'[b1];
  [a2]atrim=$B_IN:$(calc "$B_IN + $B_LEN"),asetpts=PTS-STARTPTS,volume=0.4,adelay=$(ms "$tB")|$(ms "$tB")[b3];
  [a3]atrim=0.4:$(calc "0.4 + $E_LEN"),asetpts=PTS-STARTPTS,volume=0.2,afade=t=in:d=0.2,afade=t=out:st=$(calc "$E_LEN - 1.5"):d=1.5,adelay=$(ms "$tE")|$(ms "$tE")[b4];
  [2:a]aresample=44100,pan=mono|c0=0.5*c0+0.5*c1,atrim=0:$(calc "$tB - $tI"),asetpts=PTS-STARTPTS,volume=0.55,afade=t=in:d=0.3,afade=t=out:st=$(calc "$tB - $tI - 0.3"):d=0.3,adelay=$(ms "$tI")|$(ms "$tI")[b2];
  [3]aresample=44100,pan=mono|c0=0.5*c0+0.5*c1,atrim=0:0.15,volume=16dB,adelay=$(ms "$tI + 1.62")|$(ms "$tI + 1.62")[s1];
  [p1][p2][p3][p4][b1][b2][b3][b4][s1]amix=inputs=9:normalize=0:duration=longest,atrim=0:$TOT,loudnorm=I=-14:TP=-2:LRA=11[out]" \
  -map "[out]" -ac 2 -ar 44100 mix.wav

OUT=$ROOT/brand/social/unspool-ad-slime-asmr.mp4
ffmpeg -v error -y -i video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -af "volume=1.7dB,alimiter=limit=0.84:level=disabled" -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT"
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height -of csv=p=0 "$OUT"
