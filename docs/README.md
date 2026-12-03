# docs — World Model이 중간에서 보는 세 갈래 (Korean)

World Model 입장에서 Node(입력)와 Orchestrator(출력)를 설명하는 문서 모음이다.

```
 ① Node                  ② World Model                    ③ Orchestrator
 방마다 1초에 1번   ──▶  방 메시지 + 기기 + 앱 설정   ──▶   집 전체 1장을 받아
 "이 방에서 본 것"        → 집 전체 "아는 것/모르는 것"        청소·에어컨·질문 판단
```

| 문서 | 내용 |
|---|---|
| [1_from_node/](1_from_node/README.md) | Node 메시지를 어떻게 받는지 |
| [2_worldmodel/](2_worldmodel/README.md) | 엔진이 지키는 규칙, 여러 방 동시 처리 |
| [3_to_orchestrator/](3_to_orchestrator/README.md) | 넘기는 WorldSnapshot 2.0과 받는 쪽 규칙 |
| [radar_data_spec.md](radar_data_spec.md) | 레이더 두 모듈(LD2450, LD2410C)에서 받을 수 있는 원시 데이터 (참고 자료) |

## 실제 파일 위치

| 무엇 | 위치 |
|---|---|
| Node 입력 형식 | `worldmodel/node_input.py` |
| 엔진 · 설정 | `worldmodel/engine.py`, `worldmodel/config.py`, `config/home_demo.json` |
| 여러 Node 동시 수신 | `worldmodel/hub.py` |
| MQTT 구독 · 중앙으로 HTTP 전송 | `worldmodel/live.py` |
| 가전 시뮬레이터 | `worldmodel/device_sim.py` |
| 2.0 계약 코드 · Schema · 예제 | `worldmodel/contract/` |
