// 발표용 영상 동기 페이지: 3D World Model을 화면 전체에, 실제 Node 화면 녹화(media/present.mp4)는 말풍선으로.
// 말풍선 꼬리는 그 영상을 찍은 Node(방1 → 거실)를 가리킴.
// 영상이 기준 시계 — 시뮬레이터 시계는 매 프레임 video.currentTime을 따라감 (뒤로 가면 처음부터 다시 돌려 맞춤).
// 기본은 장면마다 자동 정지(PPT처럼): Space를 누르면 다음 장면을 재생하고 그 장면 끝에서 멈춤.
//   present.html?auto            멈추지 않고 끝까지
//   present.html?t=40            40초 지점에서 멈춘 채로 시작 (점검용)
//   present.html?novideo         영상 없이 시뮬레이터만 (점검용)
//   present.html?cov             센서 범위를 켠 채로
(function () {
  const SC = EY.SCENARIO_PRESENT, W = EY.WORDS, H = EY.HOME;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const qs = new URLSearchParams(location.search);
  const AUTO = qs.has("auto");
  const SPLIT = SC.clip_split;
  const who = (id) => W.who(id);

  // ---------- 장면 (멈추는 지점). 화면에는 번호만 나오고, 글은 발표자 메모 ----------
  const SCENES = [
    { at: 0, memo: "방1은 비어 있고 더러움 → 청소기가 방1로 천천히 출발 · 거실에서는 B가 TV · 세탁기 일반 모드" },
    { at: 7.6, memo: "누군가 방1에 들어옴(얼굴 전이라 ‘?’) → 청소기는 문 앞에서 도크로 돌아감 · 세탁기 저소음" },
    { at: 15.4, memo: "얼굴로 효창을 알아봄 → 에어컨 24°C, 바람 효창 쪽 · 침대에 누움" },
    { at: 21.6, memo: "누워서 쉼(휴식 1회차) → ‘효창님, 주무실 건가요?’ → ‘응’" },
    { at: 27.0, memo: "불 꺼지고 커튼 내려감 · 카메라는 못 보지만 레이더로 계속 감지, 신원은 추적으로 이음 · 같은 휴식이라 다시 묻지 않음" },
    { at: 40.4, memo: "‘하이 엘지, 불 켜줘’ → ‘네 효창님, 불을 켤게요’" },
    { at: 47.0, memo: "불 켜지고 커튼 올라감 · 밝아지자 얼굴로 다시 확인 → 앉음 → 휴식 끝" },
    { at: 56.5, memo: "효창이 일어나 문 쪽으로" },
    { at: 59.5, memo: "카메라 밖으로 나감 → 방1 빈 방, 효창은 이동 중 → 청소기가 들어가 청소 · 에어컨 끔 · 세탁기 일반 모드" },
    { at: SPLIT, memo: "이제 거실 Node 화면 · B 혼자 → 누군가 들어옴 ‘?’ → 끝나기 직전 얼굴로 효창을 알아봄 (방1의 효창과 같은 사람)" },
    { at: 74.4, memo: "효창이 B 옆에 앉음" },
    { at: 82.6, memo: "거실 에어컨: 효창 24°C · B 26°C → 평균 25°C, 바람 효창 쪽" },
  ];
  let END = SC.end_at;
  const segEnd = (k) => (k + 1 < SCENES.length ? SCENES[k + 1].at - 0.04 : END);
  const sceneAt = (t) => { let i = 0; SCENES.forEach((s, k) => { if (s.at <= t + 1e-6) i = k; }); return i; };

  // ---------- 자동 카메라 [시작 초, {보여 줄 영역 box: [x1, y1, x2, y2] (평면도 m, y↓), 바라보는 방향 dir}] ----------
  // 영상 말풍선이 오른쪽 위를 덮으므로, 3D는 화면의 왼쪽 영역(FREE)에 맞춰 넣음
  // focus: 밝게 남길 영역 [x1, y1, x2, y2] — 밖(옆 방들)은 어둡게 덮음. null이면 덮지 않음
  const SHOTS = [
    [0, { box: [7.2, 0, 13.3, 4.9], dir: [-6.2, 11.2, 4.0], k: 0.92, focus: [6.2, 0, 13.3, 4.9] }],      // 방1 + 문 앞 복도 (청소기가 다가왔다 돌아감)
    [15.4, { box: [9.1, 0, 13.3, 4.9], dir: [-6.2, 11.2, 4.0], k: 0.9, focus: [9.1, 0, 13.3, 4.9] }],    // 방1 + 세탁실 (서쪽 위에서 → 동쪽 창의 커튼이 정면)
    [59.5, { box: [6.0, 0, 13.3, 6.8], dir: [-3.5, 13, 7.5], k: 0.9, focus: [5.9, 0, 13.3, 7.0] }],      // 방1 + 복도 (효창이 나가고 청소기가 들어감)
    [SPLIT, { box: [0, 5.2, 7.1, 14.05], dir: [4.5, 10.5, 6.5], k: 1.0, cx: 0.3, focus: [0, 4.95, 7.1, 14.05] }], // 거실 (동남쪽, 에어컨·Node 쪽에서 소파·TV 쪽으로)
  ];
  const FREE = { cx: 0.25, cy: 0.55, fw: 0.46, fh: 0.86 };   // 화면 비율: 3D 그림의 중심과 쓸 수 있는 폭·높이 (장면마다 cx·cy로 바꿀 수 있음)
  const shotAt = (t) => SHOTS.filter((s) => s[0] <= t + 1e-6).pop();
  function fitShot(s) {
    const [x1, z1, x2, z2] = s.box, c = [(x1 + x2) / 2, 0, (z1 + z2) / 2];
    const r = Math.hypot(x2 - x1, z2 - z1) / 2;
    const tv = Math.tan(view.camera.fov * Math.PI / 360);
    const v = 2 * Math.atan(tv * FREE.fh), h = 2 * Math.atan(tv * view.camera.aspect * FREE.fw);
    const dist = r / Math.sin(Math.min(v, h) / 2) * (s.k || 0.92);
    const n = Math.hypot(...s.dir);
    return [s.dir.map((d, i) => c[i] + d / n * dist), c];
  }

  // ---------- 시계: 영상 (없으면 가짜 시계) ----------
  const vid = $("vid");
  const TL = {
    fake: qs.has("novideo"), ft: 0, fplaying: false, pendingSeek: null,
    get t() {
      if (this.fake) return this.ft;
      return this.pendingSeek !== null ? this.pendingSeek : vid.currentTime;
    },
    get paused() { return this.fake ? !this.fplaying : vid.paused; },
    play() {
      if (this.fake) { this.fplaying = true; return; }
      const p = vid.play();
      if (p && p.catch) p.catch((e) => hint("영상 재생 실패: " + e.message));
    },
    pause() { if (this.fake) this.fplaying = false; else vid.pause(); },
    seek(t) {
      t = Math.max(0, Math.min(END, t));
      if (this.fake) { this.ft = t; return; }
      this.pendingSeek = t;
      vid.currentTime = t;
    },
  };
  vid.addEventListener("seeked", () => { TL.pendingSeek = null; });
  vid.addEventListener("loadedmetadata", () => { if (isFinite(vid.duration)) END = Math.min(SC.end_at, vid.duration); });
  const useFake = () => {
    if (TL.fake && vid.dataset.gone) return;
    TL.ft = TL.fake ? TL.ft : vid.currentTime || 0;
    TL.fake = true; vid.dataset.gone = "1";
    document.body.classList.add("novideo");
  };
  vid.addEventListener("error", useFake);
  if (TL.fake) useFake();

  // ---------- 조립 (demo3d.js와 같은 구독, 시나리오·중앙 지연만 발표용) ----------
  const view = new EY.View3D($("scene"), $("overlay"));
  // 스피커 말풍선: Node(영상 말풍선 꼬리가 가리키는 곳)에 붙이면 영상에 가려지므로 방 가운데 위에 띄움
  const nodeBubbleAt = view.bubbleAnchor.bind(view);
  view.bubbleAnchor = (b) => {
    if (b.kind !== "node") return nodeBubbleAt(b);
    const r = H.rooms[b.room].rect;
    return new THREE.Vector3((r[0] + r[2]) / 2 + 0.4, 1.5, r[3] - 0.5);
  };
  // 이름표 둘째 줄은 자세만 (자세 모름·휴식 시간·회차는 뺌)
  view.subText = (p) => (p.posture.state !== "UNKNOWN" && (p.presence === "SEEN" || p.presence === "HELD") ? W.POSTURE[p.posture.state] : "");
  view.lightRate = 0.9;   // 불이 천천히 꺼지고 켜짐 (커튼과 같이)
  view.onManual = () => hint("마우스로 카메라를 움직였습니다 · C를 누르면 자동 카메라로 돌아갑니다");
  let sim = null, store = null, lastShot = null, covOn = qs.has("cov");   // 센서 범위는 기본으로 숨김 (V로 표시)
  const COV = EY.Coverage, covCfg = COV.defaults();
  const T = SC.timing;
  const ORCH_OPTS = {
    delays: { question: T.question_delay, reply_to_action: T.reply_to_action, voice_ack: T.voice_ack, ack_to_action: T.ack_to_action },
    say: { question: (w) => `${w}님, 주무실 건가요?`, ack: (w) => (w ? `네 ${w}님, 불을 켤게요` : "네, 불을 켤게요") },
    curtainWithLight: true,
    holdUntil: SC.hold_until,
  };

  function build() {
    const clock = new EY.Clock(SC.base_time);
    const bus = new EY.Bus(clock);
    const s = { clock, bus };
    s.nodes = new EY.FakeNodes(clock, bus, SC);
    s.cover = COV.attach(s.nodes, clock, () => covCfg);
    EY.createDevices(s, SC.devices);
    s.wm = new EY.WorldModel(clock, bus);
    s.orch = new EY.MockOrchestrator(clock, bus, ORCH_OPTS);
    const st = { snap: null, dev: {}, bubbles: [] };
    const bubble = (room, kind, whoText, text, extra) => st.bubbles.push(Object.assign({ id: EY.uuid(), room, kind, who: whoText, text, until: clock.t + 5 }, extra));
    const personIn = (room) => {
      const p = st.snap && st.snap.people.find((x) => x.room_id === room && (x.presence === "SEEN" || x.presence === "HELD"));
      return p ? p.person_id : null;
    };
    // 조명·커튼은 명령을 받는 순간 하나의 말풍선으로 ("불 끄기 · 커튼 내리기"), 이유 줄 없음
    const LC = { light_room1: { TURN_OFF: "불 끄기", TURN_ON: "불 켜기" }, curtain_room1: { CLOSE: "커튼 내리기", OPEN: "커튼 올리기" } };
    // 에어컨 이유: 사람마다 줄을 나눔 ("효창: 24°C" / "B: 26°C" / "→ 25°C · 바람 효창 쪽")
    const acWhy = (devId, fallback) => {
      const room = H.devices[devId].room, dv = st.dev[devId] || {};
      const ppl = st.snap ? st.snap.people.filter((x) => x.room_id === room && (x.presence === "SEEN" || x.presence === "HELD") && H.preferences[x.identity]) : [];
      if (!ppl.length || dv.power !== "ON") return fallback;
      const lines = ppl.map((x) => `${who(x.identity)}: ${H.preferences[x.identity].target_temp_c}°C`);
      lines.push(`→ ${ppl.length > 1 ? "평균 " : ""}${dv.target_c}°C · 바람 ${dv.wind_to ? who(dv.wind_to) + " 쪽" : "전체"}`);
      return lines.join("\n");
    };
    bus.subscribe(EY.T.deviceResult, (r) => {
      const d = s.orch.decisions.find((x) => x.command_id === r.command_id);
      if (LC[r.device_id]) {
        if (r.status !== "ACCEPTED") return;
        const word = LC[r.device_id][r.action] || r.action;
        const old = st.bubbles.find((b) => b.kind === "device" && b.lc && clock.t - b.at < 1.5);
        if (old) {
          if (!old.text.includes(word)) old.text = r.device_id === "light_room1" ? `${word} · ${old.text}` : `${old.text} · ${word}`;
          old.id = EY.uuid(); return;
        }
        bubble(null, "device", "조명 · 커튼", word, { device: "light_room1", lc: true, at: clock.t, why: "", until: clock.t + 7 });
        return;
      }
      const vac = r.device_id === "vacuum";
      if (vac ? r.status !== "ACCEPTED" : r.status === "ACCEPTED") return;
      const act = d ? d.act : r.action;
      const text = r.status === "COMPLETED" || vac ? act : `${act} — ${r.status}`;
      let why = d ? (d.cause || d.why) : "";
      if (H.devices[r.device_id].type === "AC") why = acWhy(r.device_id, why);
      else if (why.length > 56) why = why.slice(0, 54) + "…";
      const old = st.bubbles.find((b) => b.kind === "device" && b.device === r.device_id && clock.t - b.at < 2);
      if (old) st.bubbles.splice(st.bubbles.indexOf(old), 1);
      bubble(null, "device", W.dev(r.device_id), old ? `${old.text} · ${text}` : text, { device: r.device_id, at: clock.t, why, until: clock.t + (vac ? 7.4 : 6) });
    });
    // 스피커·사람 말풍선은 그 장면이 끝날 때까지 (다음 장면에서 지움)
    bus.subscribe("eyear/v0/+/speak", (m, topic) => bubble(EY.T.roomOf(topic), "node", "EYEAR 스피커", m.text, { at: clock.t, until: clock.t + 8 }));
    bus.subscribe("eyear/v0/+/voice/reply", (m, topic) => {
      const pid = personIn(EY.T.roomOf(topic));
      bubble(EY.T.roomOf(topic), "person", pid ? who(pid) : "?", m.no_response ? "(대답 없음)" : m.text, { at: clock.t, until: clock.t + 8 });
    });
    bus.subscribe("eyear/v0/+/voice/command", (m, topic) => {
      const pid = personIn(EY.T.roomOf(topic));
      bubble(EY.T.roomOf(topic), "person", pid ? who(pid) : "?", "하이 엘지, " + m.text, { at: clock.t, until: clock.t + 8 });
    });
    // 청소기 속도 (시나리오 devices.vacuumSpeed)
    ((SC.devices && SC.devices.vacuumSpeed) || []).forEach(([at, v]) => clock.at(at, () => { s.devices.vacuum.speed = v; }));
    // 알아보기 전에는 그냥 '?' (World Model 내부 후보 '효창일 수도'는 화면에 안 보임)
    bus.subscribe(EY.T.snapshot, (m) => { m.people.forEach((p) => { p.candidates = []; }); st.snap = m; });
    bus.subscribe("eyear/v0/device/+/state", (m) => { st.dev[m.device_id] = m.state; });
    sim = s; store = st;
    view.reset();
  }

  // ---------- 영상 말풍선 꼬리: 영상을 찍은 Node를 가리킴 ----------
  const nodeTop = (room) => { const n = H.rooms[room].nodeAt; return new THREE.Vector3(n[0], 1.33, n[1]); };
  let anchor = null;
  function drawTail(t, rdt) {
    const room = t < SPLIT ? "room1" : "living";
    const target = nodeTop(room);
    if (!anchor) anchor = target.clone(); else anchor.lerp(target, Math.min(1, rdt * 3));
    const r = $("vidBubble").querySelector(".vframe").getBoundingClientRect();
    const p = view.project(anchor);
    const poly = $("tailPoly"), dot = $("tailDot");
    const inside = p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom;
    if (!p.ok || inside) { poly.setAttribute("points", ""); dot.style.display = "none"; return; }
    // 꼬리 밑동: 앵커가 바깥으로 가장 많이 벗어난 쪽 변
    const out = { left: r.left - p.x, right: p.x - r.right, top: r.top - p.y, bottom: p.y - r.bottom };
    const side = Object.keys(out).reduce((a, b) => (out[a] >= out[b] ? a : b));
    const len = Math.hypot(p.x - (r.left + r.right) / 2, p.y - (r.top + r.bottom) / 2);
    const half = Math.max(16, Math.min(34, len * 0.05));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let b1, b2;
    if (side === "left" || side === "right") {
      const x = side === "left" ? r.left + 6 : r.right - 6, y = clamp(p.y, r.top + 40, r.bottom - 40);
      b1 = [x, y - half]; b2 = [x, y + half];
    } else {
      const y = side === "top" ? r.top + 6 : r.bottom - 6, x = clamp(p.x, r.left + 40, r.right - 40);
      b1 = [x - half, y]; b2 = [x + half, y];
    }
    poly.setAttribute("points", `${b1.join(",")} ${p.x.toFixed(1)},${p.y.toFixed(1)} ${b2.join(",")}`);
    dot.style.display = ""; dot.setAttribute("cx", p.x.toFixed(1)); dot.setAttribute("cy", p.y.toFixed(1));
  }

  // ---------- 초점 막: focus 영역(바닥~벽 높이)을 화면에 투영한 볼록 껍질만 뚫고 나머지를 어둡게 ----------
  let focusNow = null, focusK = 0, focusPoly = null;
  const inPoly = (x, y, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const hull = (pts) => {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => { const h = []; list.forEach((p) => { while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }); h.pop(); return h; };
    return half(pts).concat(half(pts.slice().reverse()));
  };
  function drawFocus(st, rdt) {
    const want = shotAt(st)[1].focus;
    const k = Math.min(1, rdt * 2.5);
    if (want) {
      if (!focusNow || focusK < 0.02) focusNow = want.slice();
      else focusNow = focusNow.map((v, i) => v + (want[i] - v) * k);
    }
    focusK += ((want ? 1 : 0) - focusK) * k;
    const path = $("focusPath");
    focusPoly = null;
    if (!focusNow || focusK < 0.01) { path.setAttribute("d", ""); return; }
    const m = 0.2, [x1, z1, x2, z2] = focusNow, pts = [];
    [x1 - m, x2 + m].forEach((x) => [z1 - m, z2 + m].forEach((z) => [0, 1.15].forEach((y) => {
      const p = view.project(new THREE.Vector3(x, y, z)); pts.push([p.x, p.y]);
    })));
    const h = hull(pts).map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" L");
    // 글자 숨김 판정용: 더 넉넉하게 (머리 위 이름표·말풍선 높이까지)
    const hp = [], mm = 0.6;
    [x1 - mm, x2 + mm].forEach((x) => [z1 - mm, z2 + mm].forEach((z) => [0, 2.3].forEach((y) => {
      const q = view.project(new THREE.Vector3(x, y, z)); hp.push([q.x, q.y]);
    })));
    focusPoly = hull(hp);
    path.setAttribute("d", `M-50,-50 H${view.w + 50} V${view.h + 50} H-50 Z M${h} Z`);
    path.style.opacity = focusK.toFixed(3);
  }

  // ---------- 3D 위 글자(말풍선·이름표·가전 표시)가 영상 말풍선 밑으로 들어가면 왼쪽이나 아래로 비킴 ----------
  function dodgeVideo() {
    const v = $("vidBubble").querySelector(".vframe").getBoundingClientRect(), pad = 14;
    const hideOut = focusPoly && focusK > 0.5;
    $("overlay").querySelectorAll(":scope > div").forEach((el) => {
      if (el.style.display === "none") return;
      const r = el.getBoundingClientRect();
      // 어둡게 덮인 곳(초점 밖)에 붙은 글자는 숨김 — 글자 아래 가운데가 그 물체의 화면 위치
      const out = hideOut && !inPoly(r.left + r.width / 2, r.bottom, focusPoly);
      el.style.visibility = out ? "hidden" : "";
      if (out) return;
      if (r.right < v.left - pad || r.left > v.right + pad || r.bottom < v.top - pad || r.top > v.bottom + pad) return;
      const left = r.right - (v.left - pad), down = (v.bottom + pad) - r.top;
      el.style.transform += left <= down * 1.6 ? ` translate(${-left.toFixed(1)}px, 0)` : ` translate(0, ${down.toFixed(1)}px)`;
    });
  }

  // ---------- 발표자 신호 (장면 번호·진행 막대) ----------
  let lastRoom = null;
  function renderHud(t, k) {
    const room = t < SPLIT ? "room1" : "living";
    if (room !== lastRoom) { lastRoom = room; $("vidRoom").textContent = W.room(room); }
    const held = !AUTO && ui.started && TL.paused && !ui.ended;
    $("cue").classList.toggle("held", held);
    $("cue").innerHTML = `장면 ${k + 1} / ${SCENES.length}` + (ui.ended ? "<b>Space ▶ 정리</b>" : held ? `<b>Space ▶ ${t >= segEnd(k) - 0.06 ? "다음 장면" : "계속"}</b>` : "");
    $("bar").style.width = Math.min(100, t / END * 100) + "%";
    document.querySelectorAll("#ticks .tk").forEach((e, i) => e.classList.toggle("done", SCENES[i].at <= t + 1e-6));
  }
  let hintTimer = null;
  function hint(text) {
    $("hint").textContent = text; $("hint").classList.add("show");
    clearTimeout(hintTimer); hintTimer = setTimeout(() => $("hint").classList.remove("show"), 2600);
  }

  // ---------- 조작 ----------
  const ui = { started: false, ended: false, stopAt: null };
  $("ticks").innerHTML = SCENES.map((s, i) => `<i class="tk" style="left:${s.at / SC.end_at * 100}%" title="장면 ${i + 1}: ${esc(s.memo)}"></i>`).join("");
  function begin() { $("intro").classList.add("gone"); ui.started = true; }
  function endOff() { ui.ended = false; $("endcard").classList.remove("show"); }
  function playScene(k) {
    endOff();
    if (Math.abs(TL.t - SCENES[k].at) > 0.05) TL.seek(SCENES[k].at);
    ui.stopAt = AUTO ? null : segEnd(k);
    TL.play();
  }
  // Space·클릭·PageDown: 멈춰 있으면 (이 장면 이어서 | 다음 장면) 재생, 재생 중이면 일시정지
  function next() {
    if (!ui.started) { begin(); playScene(sceneAt(TL.t)); return; }
    if (ui.ended) {
      if (!$("endcard").classList.contains("show")) { $("endcard").classList.add("show"); return; }
      playScene(0); return;
    }
    if (!TL.paused) { TL.pause(); return; }
    const t = TL.t, k = sceneAt(t);
    if (AUTO || t < segEnd(k) - 0.06) { ui.stopAt = AUTO ? null : segEnd(k); TL.play(); }
    else if (k + 1 < SCENES.length) playScene(k + 1);
  }
  // →: 다음 장면 처음부터 재생
  function skip() {
    begin();
    const k = sceneAt(TL.t);
    if (k + 1 < SCENES.length) playScene(k + 1);
  }
  // ←: 이 장면 처음으로 (처음에서 1초 안이면 이전 장면 처음으로), 멈춘 채
  function back() {
    begin(); endOff();
    TL.pause();
    const t = TL.t, k = sceneAt(t);
    const to = t - SCENES[k].at > 1.0 || k === 0 ? SCENES[k].at : SCENES[k - 1].at;
    TL.seek(to);
    ui.stopAt = null;
  }
  function restart() {
    TL.pause(); TL.seek(0); endOff();
    ui.started = false; ui.stopAt = null;
    $("intro").classList.remove("gone");
  }

  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (e.key === " " || e.key === "PageDown" || e.key === "Enter") { e.preventDefault(); next(); }
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); skip(); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); back(); }
    else if (k === "p") { if (TL.paused) { begin(); ui.stopAt = null; TL.play(); } else TL.pause(); }
    else if (k === "r") restart();
    else if (k === "c") { view.auto = true; hint("자동 카메라"); }
    else if (k === "v") { covOn = !covOn; hint(covOn ? "센서 범위 표시" : "센서 범위 숨김"); }
    else if (k === "h") document.body.classList.toggle("clean");
    else if (k === "f") { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); }
  });
  $("intro").addEventListener("click", next);
  $("endcard").addEventListener("click", next);
  $("vidBubble").addEventListener("click", next);
  // 진행 막대를 누르면 그 시점으로 (멈춘 채)
  $("progress").addEventListener("click", (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    begin(); endOff(); TL.pause(); ui.stopAt = null;
    TL.seek((e.clientX - r.left) / r.width * SC.end_at);
  });

  // ---------- 루프: 영상 시각을 시뮬레이터가 따라감 ----------
  let lastFrame = null;
  // 3D 그림의 중심을 말풍선이 없는 왼쪽(FREE)으로 옮기고, 그 영역에 맞춰 카메라 거리를 정함
  function placeCamera(shot, snap) {
    const key = shot[0] + "@" + view.w + "x" + view.h;
    if (key === lastShot || !view.w) return;
    lastShot = key;
    const s = shot[1], cx = s.cx || FREE.cx, cy = s.cy || FREE.cy;
    view.camera.setViewOffset(view.w, view.h, (0.5 - cx) * view.w, (0.5 - cy) * view.h, view.w, view.h);
    const [pos, target] = fitShot(s);
    if (snap) { view.camera.position.set(...pos); view.controls.target.set(...target); }
    view.setShot(pos, target);
  }
  function loop(ts) {
    const rdt = lastFrame === null ? 0 : Math.min(0.1, (ts - lastFrame) / 1000);
    lastFrame = ts;
    if (TL.fake && TL.fplaying) TL.ft = Math.min(END, TL.ft + rdt);
    let t = TL.t;
    // 장면 끝에서 멈춤
    if (!TL.paused && ui.stopAt !== null && t >= ui.stopAt - 1e-3) { TL.pause(); TL.seek(ui.stopAt); t = ui.stopAt; }
    if (TL.fake && TL.fplaying && t >= END - 1e-6) TL.fplaying = false;
    if (ui.started && !ui.ended && TL.paused && t >= END - 0.15) ui.ended = true;   // 끝: 마지막 화면에 머묾, Space를 누르면 정리 카드
    // 뒤로 갔으면 처음부터 다시 만들어 그 시각까지 돌림 (결정적이라 같은 상태가 나옴)
    if (t < sim.clock.t - 0.25) build();
    sim.clock.advanceTo(Math.min(t, END));

    const st = sim.clock.t;
    const sceneStart = SCENES[sceneAt(st)].at - 0.01;
    store.bubbles = store.bubbles.filter((b) => b.until > st && !((b.kind === "node" || b.kind === "person") && b.at < sceneStart));
    placeCamera(shotAt(st));
    view.updateCoverage(covOn, sim.cover.status);
    view.frame(st, store.snap, store.dev, store.bubbles, {}, rdt);
    drawFocus(st, rdt);
    dodgeVideo();
    drawTail(t, rdt);
    renderHud(t, sceneAt(t));
    requestAnimationFrame(loop);
  }

  build();
  view.setCoverage(covCfg, "room1");
  const t0 = Math.max(0, +qs.get("t") || 0);
  if (t0) { TL.seek(t0); sim.clock.advanceTo(t0); begin(); }
  placeCamera(shotAt(t0), true);
  if (qs.has("play")) next();
  requestAnimationFrame(loop);
  window.EY_SIM = () => sim;
})();
