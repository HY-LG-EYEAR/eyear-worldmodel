// 발표용 영상 동기 시나리오 (present.html 전용).
// 시각 = media/present.mp4 재생 시각(초). 영상은 make_present.sh가 만듦:
//   0     ~ 63.8   방1 Node 실제 화면 (room_1.mov, 끝 3초 버림)
//   63.8  ~ 86.2   거실 Node 실제 화면 (livingroom.mov 17초 ~ 39.4초, 그 뒤는 손이 들어와 버림)
// 단계 시각은 영상에서 잰 값 (Node 오버레이 글자·화면 밝기·소리 구간):
//   8 들어옴 · 16 얼굴 식별 · 18 누움 · 22 RESTING · 23.6 "효창님, 주무실 건가요?" · 26 "응" · 27.9 불 꺼짐
//   41~43 "하이 엘지, 불 켜줘" · 44.6 "네 효창님, 불을 켤게요" · 47.5 불 켜짐 · 50 얼굴 다시 · 52 앉음
//   58 일어섬 · 60 카메라 밖으로 나감 → 빈 방으로 처리 · 69.4 거실에 나타남(얼굴은 아직) · 74.8 B 옆에 앉음
//   73.4 거실 Node가 효창을 알아봄 · 거실 에어컨은 82.7부터 판단 → 84.5에 바람이 효창 쪽 (영상 끝 2초 전)
// 좌표는 방 좌표 (그 방 왼쪽 아래 모서리가 원점, x 동쪽, y 북쪽, m)
window.EY = window.EY || {};

(function () {
  // 화면에서 빼는 방, 이름 (영상 음성이 "효창님"이라 A를 효창으로)
  delete EY.HOME.rooms.room2;
  EY.HOME.preferences.MEMBER_A.label = "효창";
  // 방1 화면을 주로 보므로 방1 가전은 방 이름 없이
  EY.HOME.devices.ac_room1.name = "에어컨";
  EY.HOME.devices.curtain_room1.name = "커튼";
  EY.HOME.devices.light_room1.name = "조명";
  // 거실 Node는 에어컨 쪽(동남쪽 모서리)에 달려 소파·TV가 있는 거실을 봄
  EY.HOME.rooms.living.nodeAt = [6.95, 12.85];

  const silent = { context: "SILENT", confidence: 0.85 };
  const room1 = (persons, conf, light, audio) => ({
    occupancy: { state: persons === null ? "EMPTY" : "OCCUPIED", confidence: conf },
    persons: persons || [], audio: audio || silent, light: light || "BRIGHT",
  });
  const A = (o) => Object.assign({
    track_id: 1, identity: "MEMBER_A", identity_confidence: 0.91, identity_source: "FACE",
    posture: "STANDING", posture_confidence: 0.88, motion: "ACTIVE",
    activity: "OTHER", activity_confidence: 0.85, position: null,
  }, o);
  // 얼굴을 보기 전 (Node가 UNKNOWN으로 보냄)
  const anon = (o) => A(Object.assign({ identity: "UNKNOWN", identity_confidence: 0, identity_source: "NONE" }, o));
  // 불 꺼진 뒤: 신원은 추적으로 잇고 자세는 모름
  const dark = (o) => A(Object.assign({ identity_confidence: 0.75, identity_source: "TRACK_CARRIED", posture: "UNKNOWN", posture_confidence: 0,
    motion: "STILL", activity: "RESTING", activity_confidence: 0.70, position: { x: 2.40, y: 2.67 } }, o));
  const bed = { x: 2.40, y: 2.67 };
  const B = {
    track_id: 1, identity: "MEMBER_B", identity_confidence: 0.93, identity_source: "FACE",
    posture: "SITTING", posture_confidence: 0.90, motion: "SLIGHT",
    activity: "OTHER", activity_confidence: 0.85, position: { x: 0.60, y: 4.90 },
  };
  const living = (persons) => ({ occupancy: { state: "OCCUPIED", confidence: 0.97 }, persons, audio: { context: "TV", confidence: 0.82 }, light: "BRIGHT" });
  const A_living = (o) => A(Object.assign({ track_id: 2, identity_confidence: 0.90 }, o));

  EY.SCENARIO_PRESENT = {
    name: "present_video",
    base_time: "2026-07-15T23:20:00+09:00",
    end_at: 86.2,
    clip_split: 63.8,       // 영상이 방1 → 거실로 바뀌는 시각 (make_present.sh와 같아야 함)
    nodes: { room1: "node_room1", living: "node_living", laundry: "node_laundry" },
    // 중앙·Node의 처리 시간을 영상에 맞춤 (밝기 측정: 불 꺼짐 27.9, 켜짐 47.5)
    timing: {
      question_delay: 1.5,     // RESTING(22.0) → 질문 23.6
      reply_gap: 0.2,          // 질문을 다 읽고 → "응" 약 26.0
      reply_to_action: 1.7,    // "응" → 조명 꺼짐 27.9
      voice_ack: 1.6,          // 명령(43.0) → "네 효창님, 불을 켤게요" 44.6
      ack_to_action: 0.5,      // 멘트 끝 → 조명 켜짐 47.5
    },
    // 청소기: 방1이 비어 있고 더러워서 처음부터 방1로 출발 → 8초에 사람이 들어와 문 앞에서 돌아감.
    // 처음엔 천천히(0.3 m/s) 다가가고, 효창이 나간 뒤(60초)에는 빨리 들어가 청소 (vacuumSpeed: [시각, m/s])
    // 거실 에어컨은 이 시각 전에는 바꾸지 않음 (영상 끝 2초 전에 바람이 효창 쪽으로 가게)
    hold_until: { ac_living: 82.7 },
    devices: { vacuumDocked: 80, curtainSeconds: 7, vacuumSpeed: [[0, 0.3], [50, 1.2]] },
    steps: [
      { id: "s0", at: 0, title: "방1 비어 있음, 거실에서 B가 TV 시청, 세탁기 작동 중",
        rooms: {
          room1: room1(null, 0.85),
          laundry: { occupancy: { state: "EMPTY", confidence: 0.95 }, persons: [], audio: { context: "LOUD_NOISE", confidence: 0.80 }, light: "DIM" },
          living: living([B]),
        } },
      { id: "s1", at: 8.0, title: "누군가 방1에 들어옴 (얼굴은 아직)",
        rooms: { room1: room1([anon({ position: { x: 1.5, y: 1.3 } })], 0.85) } },
      { id: "s1b", at: 11.0, title: "침대 끝에 앉음",
        rooms: { room1: room1([anon({ posture: "SITTING", posture_confidence: 0.8, motion: "SLIGHT", position: { x: 2.6, y: 2.2 } })], 0.95) } },
      { id: "s2", at: 16.0, title: "얼굴로 A 식별",
        rooms: { room1: room1([A({ posture: "SITTING", motion: "SLIGHT", position: { x: 2.6, y: 2.3 } })], 0.95) } },
      { id: "s2b", at: 18.0, title: "누움",
        rooms: { room1: room1([A({ posture: "LYING", posture_confidence: 0.84, motion: "SLIGHT", position: bed })], 0.95) } },
      { id: "s3", at: 22.0, title: "RESTING (휴식 1회차)",
        rooms: { room1: room1([A({ posture: "LYING", posture_confidence: 0.84, motion: "STILL", activity: "RESTING", activity_confidence: 0.80, position: bed })], 0.95) } },
      { id: "s4", at: 29.0, title: "어두움 → TRACK_CARRIED, 자세 모름",
        rooms: { room1: room1([dark({})], 0.85, "DARK") } },
      { id: "s5", at: 43.0, title: "음성 명령 \"불 켜줘\"",
        voice_commands: [{ room: "room1", text: "불 켜줘", confidence: 0.81 }],
        rooms: { room1: room1([dark({ motion: "SLIGHT" })], 0.9, "DARK", { context: "SPEECH", confidence: 0.78 }) } },
      { id: "s6", at: 50.0, title: "밝아짐 → 얼굴로 다시 확인",
        rooms: { room1: room1([A({ posture: "LYING", posture_confidence: 0.8, motion: "SLIGHT", activity: "RESTING", activity_confidence: 0.6, position: bed })], 0.95) } },
      { id: "s6b", at: 52.0, title: "침대에 앉음 → 휴식 끝",
        rooms: { room1: room1([A({ posture: "SITTING", posture_confidence: 0.85, motion: "SLIGHT", position: { x: 2.40, y: 2.45 } })], 0.95) } },
      { id: "s7", at: 58.0, title: "일어섬",
        rooms: { room1: room1([A({ position: { x: 1.6, y: 1.6 } })], 0.95) } },
      { id: "s7b", at: 59.0, title: "문 쪽으로 걸어감",
        rooms: { room1: room1([A({ posture: "WALKING", posture_confidence: 0.8, position: { x: 0.6, y: 1.15 } })], 0.95) } },
      { id: "s8", at: 60.0, title: "카메라 밖으로 나감 → 방1 비어 있음",
        rooms: { room1: room1(null, 0.95) } },
      { id: "s9", at: 69.4, title: "거실에 누군가 들어옴 (얼굴은 아직)",
        rooms: { living: living([B, anon({ track_id: 2, posture: "WALKING", posture_confidence: 0.82, position: { x: 1.6, y: 3.0 } })]) } },
      { id: "s10", at: 73.4, title: "거실 Node가 얼굴로 A 식별 (장면 10 끝나기 약 1초 전)",
        rooms: { living: living([B, A_living({ posture: "WALKING", posture_confidence: 0.82, position: { x: 1.0, y: 2.6 } })]) } },
      { id: "s11", at: 74.8, title: "B 옆에 앉음",
        rooms: { living: living([B, A_living({ posture: "SITTING", posture_confidence: 0.88, motion: "SLIGHT", position: { x: 0.60, y: 2.40 } })]) } },
    ],
  };
})();
