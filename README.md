# LG EYEAR World Model

Home-wide state and simulation for [EYEAR](https://github.com/HY-LG-EYEAR).

**Maintainer:** Hyochang Lee

The World Model combines what each room's Node reports, the state of every appliance, and the family settings into one versioned home state, **WorldSnapshot 2.0**, and sends it to the Orchestrator. It only describes the home; it never decides what an appliance should do. When something is not known, it says so (`UNKNOWN`, `null`, stale evidence) instead of filling in a value.

The repository also contains the appliance simulator used in place of real appliances, and a browser-based 3D home simulator used for the presentation.

**Status:** runs on AWS EC2 as two systemd services (`worldmodel.live` and `worldmodel.device_sim`) in the end-to-end demo with the physical Node and the Orchestrator.

## Example

Home simulator view (`sim/`): each room's occupancy and light, resident identity, posture and activity, and appliance states that the World Model tracks.

| Whole home | Room 1 close-up |
|---|---|
| ![Whole home: B sitting in the living room, vacuum moving to room 1, washer in normal mode](docs/images/sim_overview.png) | ![Room 1: A standing, AC at 24°C with airflow toward A, washer in quiet mode](docs/images/sim_room1_ac.png) |

## How it works

```
Node ──MQTT──▶ World Model (worldmodel.live) ──HTTP──▶ Orchestrator :8765 ──MQTT command──▶ appliance simulator (worldmodel.device_sim)
                    ▲                                                                              │
                    └──────────────────── eyear/v0/device/{id}/state · result ◀───────────────────┘
```

- **In:** Node room state `eyear/v0/{room_id}/state` (schema 0.1 and 0.2) and Node online/offline `eyear/v0/{room_id}/status`; appliance state and command results `eyear/v0/device/{device_id}/state`, `.../result`; family profiles and routines from `config/app_demo.json`.
- **Out:** `POST /v2/world/sessions`, `POST /v2/world/snapshots`, `POST /v2/world/device-results` to the Orchestrator.
- **Engine rules** (`worldmodel/engine.py`): an empty person list does not mean an empty room; a person whose track is lost while the room stays occupied is kept there as `HELD`; a room with no Node message for 3 s becomes `UNKNOWN`; duplicate or out-of-order messages are dropped and `boot_id` detects Node restarts; an activity held for 3 s is `confirmed`. Snapshots are sent at once on a meaningful change, at most once per second for value changes, and every 30 s otherwise. Full list (Korean): [docs/2_worldmodel](docs/2_worldmodel/README.md).

## Interface

| Contract | Where |
| --- | --- |
| WorldSnapshot 2.0 (World Model → Orchestrator) | [`worldmodel/contract/`](worldmodel/contract/): Pydantic models, semantic checks, reference receiver, [JSON Schema](worldmodel/contract/json/WorldSnapshot_2_0.schema.json), [example](worldmodel/contract/examples/world_snapshot_2_0_example.json) |
| Node messages (Node → World Model) | [eyear-node message specification](https://github.com/HY-LG-EYEAR/eyear-node/blob/main/docs/schema_v0.md), parsed by [`worldmodel/node_input.py`](worldmodel/node_input.py) |

The Orchestrator keeps its own copy of the 2.0 contract (`orchestrator/contract.py`). This repository's JSON Schema is regenerated with `python -m worldmodel.contract.export`, and `tests/test_contract.py` fails if the committed schema is out of date.

## Run

Python 3.11+.

```bash
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

export EYEAR_MQTT_USER=...  EYEAR_MQTT_PASSWORD=...          # broker credentials (anonymous if unset)
python -m worldmodel.live --mqtt <broker> --orchestrator http://<orchestrator>:8765   # or set EYEAR_ORCHESTRATOR
python -m worldmodel.live --mqtt <broker> --no-http          # receive and print only
python -m worldmodel.device_sim --mqtt <broker>              # appliance simulator (run the Orchestrator with DEVICE_TRANSPORT=mqtt)
pytest                                                       # 128 tests
```

- Without a physical Node, replay a recording from eyear-node: `python -m recorder.replay recorder/samples/2026-11-19_room1_rest_passerby.jsonl --mqtt <broker>`.
- Simulated appliances match the Orchestrator's fixtures: `vacuum_01` (kitchen dock), `washer_01` (laundry), `ac_room1`, `ac_living`, `light_room1`, `curtain_room1`. The vacuum cleans each room for `--room-s` seconds (default 20), then returns to the dock and reports `completed`.
- Rooms, Node IDs, person ID mapping, room influence, and TTLs are in `config/home_demo.json`. Linking a person who moves between rooms is off by default; set `"handoff_s": 10` to turn it on.

### Browser simulator (`sim/`)

Open `sim/index.html`, `sim/demo3d.html` (3D, step by step), or `sim/present.html` (3D synchronized with the recorded Node video) by double-clicking; no server or installation is needed. It runs the whole scenario inside the page with an earlier 0.1 snapshot format and a mock Orchestrator. Details (Korean): [sim/README.md](sim/README.md). Three.js r147 (MIT) is vendored in `sim/vendor/` so the pages work offline.

## Structure

| Path | Purpose |
| --- | --- |
| `worldmodel/engine.py`, `config.py` | Engine: Node messages, devices, and app data → WorldSnapshot 2.0 |
| `worldmodel/hub.py` | Receives several rooms concurrently, one queue per room |
| `worldmodel/live.py` | MQTT subscription and HTTP delivery to the Orchestrator |
| `worldmodel/device_sim.py` | Appliance simulator over MQTT |
| `worldmodel/node_input.py` | Node message model (0.1 and 0.2) |
| `worldmodel/contract/` | WorldSnapshot 2.0 contract |
| `config/` | Home and app demo settings |
| `sim/` | Browser 2D/3D home simulator and presentation page |
| `docs/` | Design notes and radar data reference (Korean) |
| `tests/` | Unit and contract tests |
