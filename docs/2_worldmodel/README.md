# ② World Model : 하는 일

**방마다 따로 오는 Node 메시지 + 기기 상태 + 앱 설정 → 집 전체 상태 한 장(WorldSnapshot 2.0)**

```
 Node(방1) ─┐
 Node(거실) ─┤                         ┌─ 방 5개의 재실·소리·밝기·온도
 Node(방2) ─┼─▶  World Model 엔진  ──▶ ├─ 사람 (집 전체 공통 ID)
 기기 상태  ─┤   (engine.py)            ├─ 기기 상태·할 수 있는 조작
 앱 설정   ─┘                         └─ 프로필·루틴·제한
```

판단(청소할지 말지)은 하지 않는다. **있는 그대로, 모르면 모른다고** 정리만 한다.

## 코드

| 파일 | 역할 |
|---|---|
| [`worldmodel/engine.py`](../../worldmodel/engine.py) | 본체. `ingest_node()`로 받고 `poll()`로 내보냄 |
| [`worldmodel/config.py`](../../worldmodel/config.py) + [`config/home_demo.json`](../../config/home_demo.json) | 방·Node·사람 ID 매핑·TTL |
| [`worldmodel/hub.py`](../../worldmodel/hub.py) | 여러 방 Node 메시지를 방별 줄로 받아 엔진에 하나씩 → [설명](여러_방_동시_처리.md) |
| [`worldmodel/live.py`](../../worldmodel/live.py) | MQTT로 Node·가전 상태를 받아 중앙에 HTTP로 스냅샷 전송 |
| [`worldmodel/device_sim.py`](../../worldmodel/device_sim.py) | 가전 시뮬레이터 (MQTT로 명령을 받고 상태·결과를 보냄) |
| [`sim/`](../../sim/) | 브라우저 3D 집 시뮬레이터 (저녁 시나리오) |

## 엔진 규칙

1. **모르면 null/UNKNOWN** — 0이나 다른 사람 ID로 채우지 않는다.
2. **사람 목록이 비어도 빈방이 아니다** — 재실은 Node occupancy만 따른다.
3. **track 번호 ≠ 사람 ID** — `MEMBER_A`→`person_a`, 모르는 사람은 `anon_{node}_e{재시작회차}_t{track}`.
4. **추적이 끊겨도 방이 계속 OCCUPIED면 그 방에 둔다 (HELD)** — 단, 자세 UNKNOWN·좌표 null·근거 stale.
5. **3초 동안 Node 소식이 없으면** 그 방은 UNKNOWN(stale). 새 메시지가 없어도 엔진이 알아서 바꿔 발행.
6. **중복(event_id)·역순(seq)** 메시지는 버린다. seq가 0이면 재시작 → track 연결 초기화.
7. **같은 활동이 3초 이어지면** `confirmed=true`. `stable_for_s`는 세션에서 처음 본 때부터 잰 값.
8. **보내는 주기**: 의미 변화는 즉시, 값만 변하면 최대 1초에 1번, 아무 변화 없어도 30초에 1번. 보낼 때마다 revision +1.
9. **방을 옮긴 사람 이어 붙이기 (기본 꺼짐)**: `config/home_demo.json`에 `"handoff_s": 10`을 넣으면 켜진다. 구성원의 추적이 끊기고 그 방이 EMPTY가 된 뒤 `handoff_s`초 안에, `room_links`로 붙어 있는 방에 얼굴 없는 새 track이 1명뿐이면 같은 person_id로 잇는다 (`TRACK_CARRIED`). 새 사람이나 나간 구성원이 2명 이상이면 잇지 않는다. 얼굴이 다른 구성원으로 나오면 되돌린다.

## 테스트

`python -m pytest` — 128개 (2026-12-03). 계약 인수 테스트 항목 전부 포함.
