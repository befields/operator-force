# Operator Force audio: what plays where

All audio is synthesized at runtime with Web Audio. There are no samples and no
network requests. The audio context starts on the first key press, click, tap or
gamepad button (browser autoplay rules).

## Music

Each track has three sections: **intro** (4 bars, plays once), **loop** and
**boss**. The boss section opens with 2 half-time bars and adds a stab on beat 2.
Changes crossfade on the next bar.

| Track | Where it plays | Tempo | Style |
|---|---|---|---|
| title | Title screen, attract mode, how-to | 100 BPM | Synthwave, A minor |
| s1 | Stage 1 Edge Skies (vertical, Wingman kit) | 140 BPM | Rock, E minor |
| s2 | Stage 2 Data Center Run (horizontal, Meter kit) | 128 BPM | Industrial, F minor |
| s3 | Stage 3 Cloud Storm (vertical, Uptime kit) | 150 BPM | Epic, D minor |
| s4 | Stage 4 Inside the Sprawl (horizontal, Pod kit) | 118 BPM | Dark, C minor |
| s5 | Stage 5 Supply Chain Gauntlet (vertical, Wingman kit) | 172 BPM | Drum and bass, G minor |
| s6 | Stage 6 The Core (horizontal, then 3D; Full Stack kit) | 160 BPM | Finale, D minor |
| names | Run complete tally, name entry, high scores | 96 BPM | Groove, C major |

Section switching:

- Stage start: the stage track plays **intro**, then **loop**.
- Boss on screen: **boss** section. The warning siren plays first.
- Boss destroyed: back to **loop** for the clear and Debrief.
- Run ends: **names** track.
- Back to the title: **title** track.

The music bus ducks briefly on each kick drum (sidechain pump). A shared
convolution reverb from a generated impulse sits on both buses, and a
compressor sits on the master.

## Sound effects

| Sound | Trigger |
|---|---|
| shot / shot2 | Main gun volley (P1 / P2 pitch) |
| laser | Pod attached: red lasers fire |
| pod | Pod detached volley |
| missile | Missile pickup salvo |
| beam | Charged beam release (both kits) |
| charge tone | Rising tone while charging, steps at each charge level |
| chargeFull | Charge reaches full |
| attach / launch | Pod docks to the ship / Pod is launched |
| pickupP, pickupB, pickupGold, pickupCrystal, pickupBit, pickupMissile, pickupSpeed, pickupCapsule, pickupPow | Each pickup kind has its own arpeggio |
| tip | Product tip card appears |
| bomb | Bomb used |
| explodeS / M / L | Enemy destroyed, by enemy size; L for bosses |
| hit | A pilot loses a life |
| siren | Boss warning banner |
| medal | Gold medal at stage clear, new high score |
| tally | Run complete card |
| debriefOk / debriefNo | Debrief answer right / wrong |
| select / confirm | Menu move / confirm, name entry letter |

Rapid-fire weapon sounds (shot, laser, missile) are mixed under the music on
purpose. They repeat up to 14 times a second, and a booth floor gets tiring fast.
Each sound also has a voice limit, so 40 explosions in one frame play as a few.

## Controls

- **M** turns music on or off. **N** turns sound effects on or off.
- The title screen and the pause screen have MUSIC and SFX toggles and a VOL slider.
- The admin panel (Ctrl+Shift+A, or tap the logo 5 times in 3 seconds) has the same settings.
- All three are saved in local storage and survive a reload.

## Levels (offline render, 12 s per section)

The levels come from `tests/phase5.spec.ts`, which renders every section through
an OfflineAudioContext. Every section has RMS between 0.065 and 0.105 and peaks
under 0.62, with 0% clipping. The test fails on silence or on clipping above 0.1%.
