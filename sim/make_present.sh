#!/bin/sh
# 발표용 영상 만들기: 방1·거실 Node 화면 녹화를 잘라 붙여 present.mp4 하나로.
#   sh make_present.sh        (sim/ 에서)  또는  sh sim/make_present.sh   → media/present.mp4
# 원본(3456x2234, 120fps, 약 800MB)은 브라우저에서 무거워서 1920폭·30fps로 줄임.
#
# 시각 약속 (js/scenario_present.js의 clip_split·end_at과 같은 값이어야 함):
#   0      ~ 63.77  방1   room_1.mov     0 ~ 63.77      (끝 3초는 버림)
#   63.77  ~ 86.17  거실  livingroom.mov 17.0 ~ 39.4    (앞 17초: VSCode 화면 + B 혼자 / 39.5초부터 손이 들어와 버림)
# 잘라내는 곳: 위쪽 흰 여백(y < 516). 오른쪽 레이더 화면은 위 150px가 아직 흰색이라 배경색으로 칠함.
# 소리 (방1): 효창 목소리("응" 26.0~26.6, "하이 엘지, 불 켜줘" 42.1~43.6)는 +22dB,
#            스피커 음성(23.5~25.7, 44.4~46.7)은 -5dB → 둘이 비슷하게 들리게. 마지막에 리미터로 찢어짐 방지
set -e
cd "$(dirname "$0")/media"
ROOM1_TO=63.77
LIVING_FROM=17.0
LIVING_TO=39.4
CROP="fps=30,crop=3456:1718:0:516,drawbox=x=1740:y=0:w=1716:h=150:color=0x1e1e1e:t=fill,scale=1920:-2,setsar=1"
VOICE="volume=enable='between(t,25.95,26.65)+between(t,42.05,43.65)':volume=22dB,volume=enable='between(t,23.5,25.7)+between(t,44.4,46.7)':volume=-5dB,alimiter=limit=0.9"

ffmpeg -y -v warning -stats \
  -t "$ROOM1_TO" -i room_1.mov -ss "$LIVING_FROM" -to "$LIVING_TO" -i livingroom.mov \
  -filter_complex "\
[0:v]$CROP[v0];\
[1:v]$CROP[v1];\
[0:a]aresample=48000,aformat=channel_layouts=stereo,$VOICE[a0];\
[1:a]aresample=48000,aformat=channel_layouts=stereo[a1];\
[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]" \
  -map "[v]" -map "[a]" \
  -c:v libx264 -preset medium -crf 22 -pix_fmt yuv420p -g 30 \
  -c:a aac -b:a 128k -movflags +faststart \
  present.mp4

ffprobe -v error -show_entries format=duration -of default=nw=1 present.mp4
