# ① Node → World Model : 받는 것

방마다 있는 Node(카메라·레이더·마이크)가 **1초마다** 자기 방 상태를 보낸다.

- MQTT 토픽: `eyear/v0/{room_id}/state`
- 형식: Node schema **0.2** ([eyear-node docs/schema_v0.md](https://github.com/HY-LG-EYEAR/eyear-node/blob/main/docs/schema_v0.md)). 0.1도 받는다
- 받는 코드: [`worldmodel/node_input.py`](../../worldmodel/node_input.py)

## 한 메시지에 들어 있는 것

| 칸 | 예시 | 뜻 |
|---|---|---|
| `node_id` / `room_id` | `node_room1` / `room1` | 누가, 어느 방 |
| `boot_id` / `event_id` / `seq` / `timestamp` | UUID / UUID / 42 / 시각 | 재시작·중복·순서 판단용 |
| `occupancy` | `OCCUPIED` 0.95 | 방에 사람 있음/없음/모름 + 신뢰도 |
| `persons[]` | track 1, `MEMBER_A`, `LYING`, `RESTING`, (x,y) | 보이는 사람마다 한 줄 |
| `audio` | `SILENT` | 소리 상황 |
| `light` | `DARK` | 밝기 (신뢰도 없음) |

## 알아둘 점

- **레이더 융합**: LD2410C 혼자서는 입장을 확정하지 않는다. 카메라·LD2450과 함께 판단.
- **카메라만 있을 때**: 밝은 방에서 못 보면 `EMPTY(0.5)`, 어두운 방에서 못 보면 `UNKNOWN`.
- **어두우면 자세 `UNKNOWN`**: 레이더만으로 LYING을 유지하지 않는다.
- **좌표**: 방 왼쪽 아래가 원점, x 오른쪽·y 위쪽(미터). 설치 보정 전에는 `null`.
- **track_id는 Node 안에서만 의미**: 두 방에 track 1이 동시에 있을 수 있다.
- **재시작 판별 (0.2)**: `boot_id`가 바뀌면 Node 재시작(seq도 0부터). 같은 boot에서 seq가 줄면 늦게 온 메시지, 지난 boot의 메시지는 버린다. `boot_id`가 없는 0.1은 seq로 추정한다.
- **켜짐/꺼짐**: `eyear/v0/{room_id}/status` (보관 메시지 + LWT).

## 관련 문서

- [radar_data_spec.md](../radar_data_spec.md) — 레이더 두 모듈에서 받을 수 있는 원시 데이터
