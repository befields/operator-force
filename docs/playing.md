# Playing Operator Force

Every stage, mode, kit and booth setting in detail. The README has the short version.

## Stages and tools

| Stage | Problem | You'll learn | Tools you'll choose |
| --- | --- | --- | --- |
| 1 · Edge Skies | Remote devices are hard to update and secure, and some have been hijacked. | Which tool enrolls a fleet of small devices and keeps them updated; what a lightweight edge OS is for; how one automated fix reaches many systems the same way | Red Hat Edge Manager, Red Hat Device Edge, Red Hat Ansible Automation Platform |
| 2 · Data Center Run | Unpatched servers and configuration drift across the data center. | How to patch many RHEL servers from one place; when a kernel fix can go in without a reboot; how to find which servers a new CVE affects | Red Hat Satellite, kernel live patching (kpatch), Red Hat Lightspeed |
| 3 · Cloud Storm | Clusters scattered across clouds, with no single point of control. | How to manage many clusters from one control point; what stops a hijacked process reaching files; why one app platform across clouds saves rework | Red Hat Advanced Cluster Management for Kubernetes, SELinux, Red Hat OpenShift |
| 4 · Inside the Sprawl | Legacy VM sprawl: old virtual machines tangled across separate tools and teams. | How old VMs and containers can run on one platform; what a Kubernetes Operator does, and its capability levels; what a service mesh does | Red Hat OpenShift Virtualization, Kubernetes Operators managed on OpenShift, Red Hat OpenShift Service Mesh |
| 5 · Supply Chain Gauntlet | Tampered dependencies slip into builds and look just like the real thing. | What a signature proves, and what it doesn't; where builds should run; what guards containers while they run | Red Hat Trusted Artifact Signer, Red Hat OpenShift Pipelines, Red Hat Advanced Cluster Security for Kubernetes |
| 6 · The Core | Shadow AI: models running with no oversight or lifecycle. | What shadow AI is and what brings it under control; which tool builds, serves and monitors models, and which serves them at scale | Red Hat OpenShift AI, Red Hat AI Inference |

The **Booth Run** (stages 1 and 4) asks six tool calls: edge fleet, one fix for 300 servers and 40 unpatched RHEL servers in Stage 1; old VMs, a database to install and back up, and a container breaking policy at run time in Stage 4. Its Debrief asks three questions, one of them on Red Hat AI. The wrong options are near misses from the same family, and `docs/facts.md` lists the source for every line.

Pick-ups also stand for products doing their real jobs (**P** items enroll helpers like Red Hat Edge Manager, **B** fires a Playbook Strike like Ansible Automation Platform, crystals summon an Operator Pod), and a tech tip pauses play to explain each one the first time you collect it.

## Controls

| | Player 1 | Player 2 | Gamepad | Touch |
| --- | --- | --- | --- | --- |
| Move | WASD or arrows | IJKL | Left stick or D-pad | Virtual stick |
| Fire (hold for autofire) | Space or J | Right Shift or Numpad 0 | A | FIRE |
| Charge the AI Beam (hold, release to fire) | C or L | Slash or Numpad 2 | X or right bumper/trigger | BEAM |
| B: kit special (Playbook Strike, launch the pod, buy) | Left Shift or K | Enter or Numpad 1 | B | B |
| Pause | Esc or P | | Start | II |
| Tool call: pick a tool | Move + fire, or 1 / 2 / 3 | Move + fire | Stick + A | Tap it |
| End the run (while paused) | Q | | B | END RUN |
| Music / sound effects | M / N | | | |

- **Two players:** Player 2 presses fire to join at any time. J, K and L act for Player 1 only until Player 2 joins.
- Gamepads (any standard mapping) hot-plug. Keys can be remapped in the admin menu.

## Modes

- **Booth Run:** about 5 minutes: Stage 1 (three tool calls), a Debrief question, then Stage 4 (three tool calls, plus any second tries), two Debrief questions and the report.
- **Full Run:** stages 1 to 6, with a mid-boss in stages 2 to 6, two tool calls per stage and a Debrief after every stage.
- In every mode and difficulty (Booth difficulty too) the tool calls, the second tries, the Debrief and the end report stay; Booth difficulty only makes the shooting gentler.

## Weapon kits

Each stage hands you a kit with its own rules:

| Kit | Stages | How it works |
| --- | --- | --- |
| Wingman | 1, 5 | P items raise your shot level and enroll up to 4 helpers; B fires a Playbook Strike that clears bullets and small enemies. |
| Meter | 2 | Capsules move a highlight along an upgrade meter; B buys the highlighted upgrade. No bomb and no charge. |
| Uptime | 3 | An uptime bar replaces lives; shoot a POW to cycle Shotgun, 3-Way, Auto and Shell. |
| Pod | 4 | Crystals summon the Operator Pod and level it up: Basic Install, Full Lifecycle, Auto Pilot. B launches it and calls it back. |
| Full Stack | 6 | Everything you've learned, working together: pod, crystals, bits, missiles, the AI Beam and the meter. |

## Booth setup

1. Copy `operator-force.html` to the booth machine and open it in a full-screen browser window. For a locked-down kiosk, start the browser in its kiosk or app mode pointed at the local file.
2. Open the admin menu with **Ctrl+Shift+A**, or tap the title logo **5 times within 3 seconds** (touch screens).
3. In admin, set:
   - **Mode and difficulty**: Booth Run with Booth difficulty is the default. Booth difficulty is gentler (slower bullets, smaller hitbox, auto-bomb once per life).
   - **Attract mode** and **idle seconds** (default 20): after this many idle seconds on the title, the autopilot plays about 38 s of real Stage 1 and Stage 4 under a `DEMO PLAY` label, then the title comes back and the idle timer starts again. Any key, click, tap or gamepad press ends the demo and does nothing else (it doesn't start a run or press a title button). The demo saves nothing: no scores, settings or anything else go to storage while it runs. With the system's reduce motion setting on, the demo doesn't start by itself.
   - **URL options for recording or embedding:** `operator-force.html?demo=1` starts the demo after 2 s on the title and loops it (title, demo, title…), muted, whatever the reduce motion setting; add `&label=0` to hide the label. A player's input still ends it; the loop then waits the normal idle time before it starts again.
   - **Kiosk mode**: hides the exit hint and blocks right-click.
   - **Quality**: Auto (default), High, Medium or Low. Auto measures real frame time for 5 seconds after start and steps down High, then Medium, then Low until frames are under 20 ms, then locks. Pixel ratio is capped at 2 on every preset. Low also turns shadows off.
   - **Sound**: music, effects and volume.
   - **Accessibility**: Reduce flash (dimmer explosions and rings, slow 4 Hz invulnerability blink) and Colorblind-safe colours (bullet and pickup shapes are always distinct: red triangle, blue square, gold circle).
   - **Controls**: click an action, press the new key (Esc cancels). A key assigned to one action is removed from all others. "Reset controls" restores the defaults.
4. Settings are saved in the browser's local storage (`of.settings.v1`) for that browser profile, so set them once per machine.

## High scores

- Scores live in local storage (`of.scores.v1`), one table per mode, with names limited to 3 to 10 characters of A to Z, 0 to 9, space and dash.
- **Export**: admin, "Export scores (JSON)" downloads `operator-force-scores-YYYY-MM-DD.json`.
- **Import**: admin, "Import scores (JSON)" merges a previously exported file. Files over the size cap, malformed records and records whose checksum does not match are rejected. The checksum is tamper-evident, not tamper-proof.
- **Reset**: admin, "Reset scores", then type `RESET`.
- To collect scores from several booth machines, export from each and import them all into one machine.
