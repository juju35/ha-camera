# ha-camera

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-camera/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-camera/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-camera/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-camera/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-camera/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-camera/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-camera)](https://github.com/juju35/ha-camera/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-camera/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/custom_components/home_camera/brand/icon.png" alt="Home Camera" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-camera">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://www.tapo.com/"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/tapo.png" alt="Tapo" height="48"></a>
  &nbsp;&nbsp;
  <a href="https://frigate.video/"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/frigate.png" alt="Frigate" height="48"></a>
  &nbsp;&nbsp;
  <a href="https://reolink.com/"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/reolink.png" alt="Reolink" height="48"></a>
  &nbsp;&nbsp;
  <a href="https://ui.com/camera-security"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/unifiprotect.png" alt="UniFi Protect" height="48"></a>
  &nbsp;&nbsp;
  <a href="https://www.onvif.org/"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/onvif.png" alt="ONVIF" height="48"></a>
  &nbsp;&nbsp;
  <a href="https://www.ezviz.com/"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/ezviz.png" alt="EZVIZ" height="48"></a>
  &nbsp;&nbsp;
  <a href="https://www.arlo.com/"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/arlo.png" alt="Arlo" height="48"></a>
  &nbsp;&nbsp;
  <a href="https://www.netatmo.com/"><img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/netatmo.png" alt="Netatmo" height="48"></a>
</p>

Home Assistant integration with a **Cameras sidebar panel for every user** — not only administrators — and the Lovelace cards behind it: **every home camera in one grid**, with a **privacy badge per camera**, an **HD / SD switch** and **PTZ controls**.

List the cameras, the cards find their privacy switch, SD stream and PTZ buttons by themselves — Tapo, Frigate, Reolink, UniFi Protect, ONVIF, EZVIZ, Arlo, Netatmo and any other `camera` entity.

> **Upgrading from ha-home-camera-card 3.x** (a Marketplace *Dashboard* repository): the repository is now an *Integration*. Uninstall the old Dashboard entry, remove it under **Settings → Marketplace → Add from link → Added from links** (uninstalling alone keeps it as a Dashboard repository), add this repository again as an **Integration**, then add **Home Camera** in **Settings → Devices & services**. Your dashboards keep working: the cards keep their names (`custom:home-camera-card`, `custom:home-camera-mini-card`) and the integration replaces the old dashboard resource with its own. While the old Dashboard entry is still installed, its updates fail with *"The installed content has no home_camera.zip"* and Home Camera shows a repair in **Settings → Repairs**.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-camera&category=integration)

| **Cameras panel** | **Cameras panel, dark** |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel.png" alt="Cameras sidebar panel with the camera grid full page" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-dark.png" alt="Cameras sidebar panel with the camera grid full page, dark theme" width="400"> |
| **Panel settings** | **Panel settings, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-settings.png" alt="Settings tab of the Cameras panel: header card, cameras found, cameras shown" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-settings-dark.png" alt="Settings tab of the Cameras panel, dark theme" width="400"> |
| **Panel events (Frigate)** | **Panel events, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-events.png" alt="Events tab of the Cameras panel: the day's Frigate events as a timeline by hour, filters by camera and object, the player of the selected event" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-events-dark.png" alt="Events tab of the Cameras panel: the day's Frigate events as a timeline by hour, filters by camera and object, the player of the selected event, dark theme" width="400"> |
| **Panel events on a phone** | **Panel events on a phone, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-events-mobile.png" alt="Events tab of the Cameras panel on a phone: the player on top of the timeline" width="260"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-events-mobile-dark.png" alt="Events tab of the Cameras panel on a phone: the player on top of the timeline, dark theme" width="260"> |
| **Panel recordings** | **Panel recordings, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-recordings.png" alt="Recordings tab of the Cameras panel: the player, the 24 hours of the day with a block per recording, the recordings side by side" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-recordings-dark.png" alt="Recordings tab of the Cameras panel, dark theme" width="400"> |
| **Panel, every camera in fullscreen** | **Panel, every camera in fullscreen, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-wall.png" alt="Every camera of the Cameras panel side by side on the whole screen" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-wall-dark.png" alt="Every camera of the Cameras panel side by side on the whole screen, dark theme" width="400"> |
| **Panel recordings, all cameras** | **Panel recordings, all cameras, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-recordings-all.png" alt="Recordings tab of the Cameras panel: a picture per camera at the same moment, one play button, a line per camera over the day" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/panel-recordings-all-dark.png" alt="Recordings tab of the Cameras panel: a picture per camera at the same moment, one play button, a line per camera over the day, dark theme" width="400"> |
| **Header on a phone, normal then tall** | **Header on a phone, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/phone.png" alt="On a phone" width="260"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/phone-dark.png" alt="On a phone, dark" width="260"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/phone-tall.png" alt="On a phone, tall header" width="260"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/phone-tall-dark.png" alt="On a phone, tall header, dark" width="260"> |
| **Light** | **Dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card.png" alt="Camera card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-dark.png" alt="Camera card, dark theme" width="400"> |
| **Pan & tilt** | **Pan & tilt, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-ptz.png" alt="Camera card with the pan and tilt arrows" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-ptz-dark.png" alt="Camera card with the pan and tilt arrows, dark theme" width="400"> |
| **Optical zoom** | **Optical zoom, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-optical-zoom.png" alt="A camera with its optical zoom's bar, its arrows and its preset positions" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-optical-zoom-dark.png" alt="A camera with its optical zoom's bar, its arrows and its preset positions, dark theme" width="400"> |
| **Dual lens camera** | **Dual lens camera, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-dual-lens.png" alt="A dual lens camera: its wide lens, the telephoto one as a small picture over it" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-dual-lens-dark.png" alt="A dual lens camera: its wide lens, the telephoto one as a small picture over it, dark theme" width="400"> |
| **Second lens folded** | **Second lens folded, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-dual-lens-folded.png" alt="A dual lens camera with its second lens folded into a button" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-dual-lens-folded-dark.png" alt="A dual lens camera with its second lens folded into a button, dark theme" width="400"> |
| **Hold to talk** | **Hold to talk, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-talk.png" alt="A camera with its microphone button held, in red" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-talk-dark.png" alt="A camera with its microphone button held, in red, dark theme" width="400"> |
| **Single camera** | **Single camera, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-single.png" alt="Camera card with a single camera" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-single-dark.png" alt="Camera card with a single camera, dark theme" width="400"> |
| **Baby camera (Tapo C840)** | **Baby camera, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-baby.png" alt="Camera card of a baby camera: baby crying in the header, its mark on the image and the night light button" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-baby-dark.png" alt="Camera card of a baby camera: baby crying in the header, its mark on the image and the night light button, dark theme" width="400"> |
| **Every camera hidden** | **Every camera hidden, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-hidden-light.png" alt="Camera card with every camera hidden" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-hidden.png" alt="Camera card with every camera hidden, dark theme" width="400"> |
| **Mini card** | **Mini card, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-mini.png" alt="Camera mini card with a snapshot per camera" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-mini-dark.png" alt="Camera mini card with a snapshot per camera, dark theme" width="300"> |
| **Mini card, battery cameras** | **Mini card, battery cameras, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-mini-snapshot.png" alt="Camera mini card on battery cameras: each picture with its source and age, and a capture button" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-mini-snapshot-dark.png" alt="Camera mini card on battery cameras: each picture with its source and age, and a capture button, dark theme" width="380"> |
| **Mini card, live player** | **Mini card, live player, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-mini-player.png" alt="Camera mini card with its live player open at the top: the camera's name, Live and the time watched, the stream and its buttons" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-mini-player-dark.png" alt="Camera mini card with its live player open at the top: the camera's name, Live and the time watched, the stream and its buttons, dark theme" width="380"> |
| **Mini card, a picture enlarged** | **Mini card, a picture enlarged, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-mini-picture.png" alt="Camera mini card with a picture enlarged: its source and age, and the See live button" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-mini-picture-dark.png" alt="Camera mini card with a picture enlarged: its source and age, and the See live button, dark theme" width="380"> |
| **Fullscreen, pan & tilt** | **Fullscreen, pan & tilt, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-fullscreen-light.png" alt="Fullscreen camera with the round pan and tilt pad" width="700"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-fullscreen.png" alt="Fullscreen camera with the round pan and tilt pad, dark theme" width="700"> |
| **Zoomed in on a camera** | **Zoomed in on a camera, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-zoom.png" alt="Camera zoomed in 2.5 times, its zoom level at the top left" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-zoom-dark.png" alt="Camera zoomed in 2.5 times, dark theme" width="420"> |
| **Frigate cameras** | **Frigate cameras, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-frigate.png" alt="Camera card with Frigate cameras: detection and recording buttons, Open in Frigate, today's events folded under the grid" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-frigate-dark.png" alt="Camera card with Frigate cameras: detection and recording buttons, Open in Frigate, today's events folded under the grid, dark theme" width="400"> |
| **Frigate events** | **Frigate events, dark** |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-frigate-events.png" alt="Camera card with the Frigate events unfolded: object, camera, time, duration and score, filtered by object" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-frigate-events-dark.png" alt="Camera card with the Frigate events unfolded: object, camera, time, duration and score, filtered by object, dark theme" width="400"> |

## Features

### Cameras panel

- **Cameras** in the sidebar for **every user** — family members without administrator rights included: the card's **illustrated header** is the panel's **top bar**, across the page (as on the ENT ONE panel): the camera drawn in the panel's state, the title with its status pill (live, connecting, motion detected, private, unavailable), the cameras live and hidden, and **HD / SD**, fullscreen and the integration (administrators, not on a phone) as round buttons. The tabs sit under it, Cameras with the number of cameras in motion. Then a **filter** by state (**All**, **Motion**, **Private** — a chip only for a state some camera is in) and four **tiles** (motion, live, privacy, offline; Motion and Privacy filter too), the privacy badges as pills (amber for a camera in motion), then a **video wall** edge to edge — as many columns as the screen takes, a camera in motion outlined in amber — and everything the card does (live streams, privacy badges, HD / SD, PTZ, fullscreen). A round button beside HD / SD puts **every camera in fullscreen**, side by side; a tap on one shows it alone (with more than four, the ones that have an SD stream play it, to spare the network)
- **Settings** tab, for administrators only: a header card (saved or not, the picture being in the top bar), the sidebar title (left empty: *Cameras* in the server's language), the **top bar** (shown, hidden for non-admins, or hidden for everyone: the title bar goes, the tabs and the menu button stay), the **header on phones** (Normal, or Tall: 118 px, with the scene under the title and the buttons), the **cameras shown** as a list — drag a camera's handle (or use the arrow keys on it) to reorder, the pencil opens its fields — and the card's display options
- **Camera discovery**: a new entry starts with every camera of Home Assistant, and Settings lists the ones not shown yet, to **Add** one by one or **Add all**, each with the privacy switch, pan and tilt buttons and motion sensors found on its device; the streams of one camera count as one camera, whose SD stream the HD / SD switch picks — a Tapo camera's `*_hd_stream` / `*_sd_stream`, Reolink's Clear / Balanced / Fluent, UniFi Protect's High / Medium / Low, ONVIF's profiles (mainstream / substream) — and Reolink's snapshot cameras are left out
- **Frigate**: a Frigate camera is paired with its native camera (Tapo…) — the only one of its area, else the one of its area with the same name — and takes its privacy switch and PTZ buttons; **Frigate and native camera** in the card's options says which of the two the discovery lists (the Frigate camera, the native camera, or both)
- **Events** tab (when the panel shows Frigate cameras, for every user): the day's Frigate events as a timeline grouped by hour — previous / next day, a filter by camera and by object (person, animal, vehicle) — and a player for the selected event: its clip, its camera live, a download link; side by side on a wide screen, the player on top on a phone. The tab shows today's count. Only the clip chosen is ever downloaded (the newest one, selected on opening, waits for its play button), thumbnails load as they scroll into view, and the clip pauses and the live stream closes when another tab is shown
- **Copy from a dashboard**: takes the first camera card found on your dashboards, to move a cameras dashboard to the panel in one click
- Saved settings reach every open panel at once, on every device; the tab is in the address (`/cameras/settings`)

### Cards

- **Button to the panel** at the top right of the header: it opens the Cameras panel (no button when the [panel is turned off](#cards-without-the-panel))
- Header with the number of cameras live, still connecting and hidden, and an **HD / SD** switch: *Live* once a stream plays, *Connecting…* until then and whenever it drops, *Snapshot* over the mini card's still pictures
- **Illustrated header** (90 px, full and mini card, and the panel's top bar): the camera in its place — every room of the house (**living room**, **kitchen**, **bedroom**, **baby's room**, **office**, **hallway**, **cellar**, **attic**…), **any other room**, the **gate**, the **garden**, the **terrace**, the **pool**, the **loggia**, the **garage**, a **neutral** background, or a **monitoring desk** for cameras inside and outside — picked from the cameras' names, areas and baby crying detection, or set with `scene`. It is drawn in the cards' state — *live* (red recording light, field of view), *motion detected* (who moves in the field of view, framed; a baby crying), *privacy* (lens shut) or *offline* (greyed camera, no signal); the header icon's colour follows the same state; night picture with a dark theme, day picture with a light theme; animations stop with *reduce motion*; `illustration: false` brings the classic header back
- One badge per camera: a red live dot while it films, a green lock while it is hidden; tap to toggle its privacy switch (or its smart plug); greyed out, and ignoring taps, while that switch is unavailable (camera offline)
- **Detection notifications switch** (`notify`): a bell joined to the camera's privacy badge (a round bell button by the privacy toggle with a single camera) toggles the `switch` or `input_boolean` your notification automations check — struck through while off; it never hides the image
- Each image carries its name with a live dot; when every camera is hidden, a panel says how to bring one back
- **Motion badge**: a pulsing amber sensor icon on the image's name (and on the mini card's snapshot) while a motion, occupancy or person sensor of the camera's device is on
- **Sounds heard** (`sound`): a baby crying, a dog barking, a cat meowing or glass breaking (Tapo Cameras' sound detections, Reolink's baby crying, else any `sound` binary sensor of the camera's device) puts its own pulsing amber mark on the image's name, outlines the tile on the wall, and turns the header amber with what is heard in its status pill (*Baby crying*) — even with `show_motion: false`
- **Lamp button** (`light`): a baby camera's night light (Tapo C840), a spotlight or a floodlight of the camera's device, toggled by a round button in the image's bottom right corner — warm yellow while on; these buttons stay with the pan & tilt arrows (above them) and in fullscreen
- **Alarm and auto tracking** (`siren`, `track`): next to it, a button that sounds the camera's siren — after a confirmation at the top of the image, so a stray tap never sets it off — and stops it at once (red and pulsing while it sounds), and one that turns its auto tracking on and off (Tapo C225 and the other Tapo pan & tilt cameras, Reolink's cameras that track)
- **What a Reolink camera sees and needs**: the image's name says what was detected — someone at the door, a person, a vehicle, an animal, a package, a line crossed, a zone entered — down to the dog, the cat or the motorcycle when the camera tells them apart; a battery that is low (20 % or less) or charging, a weak Wi-Fi; and *Asleep*, not *Unavailable*, over a battery camera at rest
- **Reolink controls** on the image: manual recording, the patrol, the guard position in the middle of the pan & tilt pad, and a doorbell's **quick replies**; before the siren, **Warn first** plays the camera's shorter warning. In fullscreen, a **settings** button opens the day and night mode, the floodlight's mode, the automatic reply and the doorbell's chime
- A single camera: its name is the title, a round *Disable* / *Enable* icon button sits on the right and the HD / SD badge under the title
- Hidden cameras are removed from the grid: a camera is hidden when its **privacy switch is on** or its **power switch is off**
- **HD / SD** switch: from an `input_select` shared by every dashboard, or from the card itself (remembered by the browser); with [Tapo Cameras](https://github.com/juju35/ha-tapo), it sets each camera's own **Stream quality** select, and the player picks the new stream up
- Live grid with low latency: a camera that offers WebRTC (go2rtc) plays it alone, one RTSP session per camera; Home Assistant's own player (HLS or MJPEG) for the others — no other card to install
- **Tap a camera to put it fullscreen**, with a round pan & tilt pad at the bottom right; tap again or press Escape to come back (on iPhone, the card covers the screen itself)
- **Zoom in on a camera**, in the grid as in fullscreen: pinch with two fingers (or on a trackpad), or **double-tap** a point of the image for 2.5×; up to 5×. One finger, or the mouse, then moves the image; in the grid, a finger past its top or bottom scrolls the page. A second double tap, or a tap on the zoom level at the top left, shows the whole image again, as does going fullscreen or leaving it. In fullscreen, the mouse wheel zooms too. The zoom is digital: it enlarges the stream, HD shows more detail
- **HD in fullscreen**, even with SD in the grid (`fullscreen_quality` changes it), and an **HD / SD** switch in fullscreen, for that camera alone, until it leaves it
- **From camera to camera in fullscreen**: swipe the image left or right, or press the left and right arrow keys (on a camera with pan & tilt, the keys move it); the page is back where it was on the way out
- **A larger camera** (`featured: true` on a camera): two columns wide, and two rows high from three columns on
- **Controls that fade out** (`overlay_timeout`) after a few seconds and come back at the first touch or mouse move, and a list of the ones to leave out (`hide_overlay`)
- *Details* button on every tile for Home Assistant's camera dialog; **sound** button on streams that carry sound, for one camera at a time (the grid starts muted)
- **Picture in picture** button on every tile and in fullscreen (where the browser offers it): the camera keeps playing in a floating window while you use Home Assistant or another app — WebRTC and HLS streams directly, MJPEG streams and the stills of cameras without a live stream through a canvas redrawn 4 times a second; pressed again, it closes
- A **stream badge** next to the camera's name says what plays: **WebRTC**, **HLS**, **MJPEG** or **Still**; the screen **stays awake** while a camera is fullscreen (Screen Wake Lock)
- **PTZ**: a button on the tile shows a round pad of four arrows in the corner of the image, light enough to see through; hold an arrow to keep moving, or use the arrow keys; arrows whose button is unavailable are greyed out. Step buttons (Tapo `move_*`, EZVIZ) repeat while held; continuous ones move from the press until the release: Reolink's `ptz_*` buttons and their `ptz_stop`, Frigate's `frigate.ptz` (`ptz: frigate`); ONVIF's `onvif.ptz` (`ptz: onvif`) sends short moves repeated while the arrow is held, so a lost release never leaves the camera turning
- **Optical zoom**: with the arrows (or alone, for a camera that does not turn), a bar moves the camera's own lens: − and +, held to keep zooming, and a slider between them when the camera tells its zoom (the lens then moves once you let go). The zoom `number` of the camera's device first (Reolink's `number.*_zoom`, UniFi Protect's zoom level), else its zoom buttons (Reolink's `button.*_ptz_zoom_in` and `_out`, with `ptz_stop`; Home Assistant leaves them disabled until you enable them on the device, `ptz_stop` too on a camera that does not turn: without it, the lens is not told to stop); `onvif.ptz` and `frigate.ptz` with the `optical_zoom` option
- **Dual lens cameras** (Reolink's Duo, TrackMix, Tapo's C840…): both lenses on one tile, in the cards, the panel and fullscreen. One is large and live; the other is a small **still picture** over it, taken again every `snapshot_interval` seconds, so that a dual lens camera plays **one stream** only. Tap the small picture to swap the lenses; its − button folds it into a button that brings it back (held, it swaps the lenses at once). On a narrow tile there is only that button, and a tap swaps the lenses. The arrows, the zoom and the preset positions are those of the large lens; the lamp, the siren and the privacy switch are the camera's. This browser remembers what you chose for each camera. Found by itself with Reolink and Tapo Cameras (ha-tapo), whether you list one lens or both; `second_lens` sets it for another brand, or `false` keeps two cameras. The mini card's compact view keeps a picture per camera listed
- **Hold to talk**: a microphone button speaks through the camera while it is held — with the mouse, a finger, Enter or Space — and is red once the camera hears you; the first time, the stream starts again with the microphone, a second or two. The camera's sound comes on for the answer. In the grid, in fullscreen, in the panel and in the mini card's live player; on very small tiles, in fullscreen only. It is Home Assistant's own two-way audio, still a preview there: the button shows only for a camera whose integration supports it (Reolink and Ring do), played over WebRTC, when Home Assistant is opened over **HTTPS** (browsers give the microphone to no other page), and not on a stream played straight from Frigate
- **Preset positions**: with the arrows, a list of the camera's saved positions (Reolink's `select.*_ptz_preset`, Tapo: Cameras Control's `select.*_move_to_preset`, Tapo Cameras' select of translation key `preset`, or the `preset` option)
- **Privacy without a switch**: a camera that can be turned off (Arlo, Netatmo) is its own privacy control — its badge turns it off and on, and it is hidden while off
- Spinner until each camera's first frame; privacy badges spin until their switch answers
- Mouse: tile buttons show on hover; touch: always shown, with larger targets
- Hiding or showing a camera, or switching HD / SD, never reloads the streams of the other cameras
- Streams stop while the page is hidden (other tab, phone locked) or the card is scrolled off screen, and resume when it comes back; in a grid taller than the screen, each camera off screen stops too (not the one you listen to)
- **Mini card** (`home-camera-mini-card`): a snapshot of each camera with its name and status, refreshed every 10 seconds (`snapshot_interval`) instead of a live stream; its detail button (top right) or a tap on a snapshot shows the full card, a click outside folds it back
- **Live player on demand** (mini card with `zoom: false`): a tap on a snapshot opens the card's own player in a popup at the top of the card — *Connecting…* over the blurred last picture, then **Live** with the time watched, or **Unavailable** with **Retry** when no picture comes within 20 seconds (never retried by itself, so a camera on battery isn't woken again and again); sound, fullscreen and details buttons. ✕, Escape, a click outside the card, the card leaving the screen, the page hidden or the camera made private (privacy switch on, plug off) close it, and its stream stops at once; HD / SD switched while watching plays the other stream
- **Look at a picture without waking the camera** (mini card, `tap: snapshot`): a tap on a snapshot enlarges the picture already there, with its source and age; no capture is asked and no stream starts. **See live** then opens the live player, for this camera only
- **Live view on permission** (`live_permission`, per camera): an entity of Home Assistant allows the live view, which then starts with a press; without it, no stream is asked (see [Live view on permission](#live-view-on-permission))
- **Battery and cloud cameras** (mini card, `snapshot`, `capture_action`): the thumbnail shows the camera's newest picture — its last motion picture or last manual capture, as `image` entities (EZVIZ, Blink, Ring…) — with where it comes from and how old it is (*Motion · 4 min*, amber once older than `snapshot_max_age`, *Time unknown* when its time isn't known); fetched again only when a new picture comes (or when Home Assistant renews the picture's access token, every few minutes — served from Home Assistant, without asking the camera), so an idle camera is never woken up. A camera button takes a new picture: it spins until a newer one arrives, or marks *Update failed* and keeps the last picture with its own time. A small thumbnail keeps the age only
- **[Frigate](https://docs.frigate.video/integrations/home-assistant/)** cameras: their privacy switch and PTZ buttons come from their native camera (`controls_from`, found by itself in the same area); SD plays Frigate's go2rtc sub-stream (`{camera}_sub`) through the Frigate integration's proxy, on a path signed by Home Assistant, falling back to Home Assistant's player when it brings no picture; while Frigate is unavailable, the native camera plays in its place, with *Frigate unavailable* on the image; `player: frigate` plays every stream that way; `ptz: frigate` moves an ONVIF camera with `frigate.ptz`, from the press to the release; an **Open in Frigate** button on the tile opens `frigate.url`, or the sidebar panel of a Frigate app (Frigate, Frigate Proxy)
- **Frigate events** under the grid (both cards): folded into one row — today's count, the last event, its thumbnails — or unfolded into the list of the latest events (object, camera, time, duration, score) with a filter by object; a tap on an event plays its clip in its camera's tile (the live stream stops meanwhile, one clip at a time), **Live** goes back; the mini card's row opens the full card with the list. Asked again every 30 seconds and when a motion ends, never while the card is off screen; thumbnails load only once on screen
- **Recordings on a timeline** ([#151](https://github.com/juju35/ha-camera/issues/151)), under the grid of the cards and in a **Recordings** tab of the panel: the day (previous, next, or picked in the list), its 24 hours with a block per recording — a tap plays that moment — and the recordings side by side with their hour and length. The player has play / pause, the position, the speed (0.5× to 4×), a zoom, the sound, a picture of the moment, the download, fullscreen and **Live** to go back to the camera; a star keeps a recording in the **Favourites**, saved with your Home Assistant user, the same on every device. The buttons beside play go to the previous and the next recording, one that follows within 5 seconds plays by itself, and the hour under the pointer shows on the 24 hours. Keys: Space to play, ← and → for 10 seconds, M for the sound, F for fullscreen. They come from Home Assistant's media browser: [any folder](#recordings), or, found by themselves, the SD card of [Tapo Cameras](https://github.com/juju35/ha-tapo) and the SD card, Home Hub or NVR of Reolink — there with a filter by what was detected (person, vehicle, animal, package, alert), an SD / HD switch and how full the storage is. Nothing is asked before the timeline is opened, and no video is loaded before it is chosen
- **All cameras** in the Recordings tab of the panel: a picture per camera at the same moment, with one clock, one play button and a line per camera over the day; only the cameras that filmed then play, muted until asked, and a moment nobody filmed is skipped. A tap on a picture opens that camera alone at that moment
- **Frigate switches** on the tiles: detection and recording, lit or dimmed by their state, a tap toggles them
- Automatic discovery on the camera's device: `switch.*_privacy` (or `*_privacy_mode`), `button.*_move_*` or `button.*_ptz_*` (with `ptz_stop`), `number.*_zoom` or `button.*_ptz_zoom_*`, `select.*_ptz_preset`, `select.*_move_to_preset` or `preset`, the motion, occupancy and person `binary_sensor`s, the sound detection `binary_sensor`s (baby crying, barking…), the night light, spotlight or floodlight, the auto-tracking switch and the siren, and the SD stream: the `*_sd_stream` camera next to a `*_hd_stream` one, the lightest stream camera of the device (Fluent, Low, substream…) or a `select.*_stream_quality` (see [Supported integrations](#supported-integrations))
- Visual editor in the dashboard UI (no YAML needed)
- English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, European Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek, follows the Home Assistant language
- Light and dark theme compatible
- Served by the integration and added to the dashboard resources by itself (loaded on every page when the resources are in YAML mode); each language other than English is a small file fetched when needed

## Supported integrations

Any `camera` entity works. These integrations also bring their controls without any configuration:

| Integration | Camera entities | Privacy | HD / SD | PTZ | Motion |
|---|---|---|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-tapo/main/custom_components/tapo_cameras/brand/icon.png" alt="" width="20" height="20"> [Tapo Cameras](https://github.com/juju35/ha-tapo) (`tapo_cameras`) | one per camera | `privacy_mode` switch | `stream_quality` select (`hd` / `sd`) of each camera | `move_*` buttons, `preset` select; auto tracking switch and siren | detection `binary_sensor`s; baby crying and the other sound detections; the night light (C840), spotlight or floodlight |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/tapo.png" alt="" width="20" height="20"> Tapo: Cameras Control (`tapo_control`) | `*_hd_stream` and `*_sd_stream` | `switch.*_privacy` | the `*_sd_stream` camera | `button.*_move_*`; `move_to_preset` select | detection `binary_sensor`s |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/reolink.png" alt="" width="20" height="20"> [Reolink](https://www.home-assistant.io/integrations/reolink/) (`reolink`) | Fluent, Balanced, Clear (snapshot cameras left out) | `privacy_mode` switch | the lightest stream of the device (Fluent) | `ptz_*` buttons, continuous until `ptz_stop`; `ptz_preset` select; `auto_tracking` switch and siren; optical zoom: `zoom` number, else the `ptz_zoom_*` buttons (disabled by default) | motion, person, vehicle, visitor… `binary_sensor`s; baby crying; the floodlight; recordings found by themselves |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/unifiprotect.png" alt="" width="20" height="20"> [UniFi Protect](https://www.home-assistant.io/integrations/unifiprotect/) (`unifiprotect`) | High, Medium, Low resolution channels | `privacy_mode` switch | the lightest channel of the device | optical zoom: `zoom_level` number | motion and smart detection `binary_sensor`s |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/onvif.png" alt="" width="20" height="20"> [ONVIF](https://www.home-assistant.io/integrations/onvif/) (`onvif`) | a profile per stream (mainstream, substream…) | — | the lightest profile of the device | `ptz: onvif` (`onvif.ptz`, short moves while held), `optical_zoom: onvif` | ONVIF event `binary_sensor`s |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/ezviz.png" alt="" width="20" height="20"> [EZVIZ](https://www.home-assistant.io/integrations/ezviz/) (`ezviz`) | one per camera | `privacy` switch | — | `ptz_*` buttons, when the integration gives them | motion `binary_sensor` |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/arlo.png" alt="" width="20" height="20"> [Arlo](https://github.com/twrecked/hass-aarlo) (`aarlo`) | one per camera | the camera itself (turned off) | — | — | motion `binary_sensor` |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/netatmo.png" alt="" width="20" height="20"> [Netatmo](https://www.home-assistant.io/integrations/netatmo/) (`netatmo`) | one per camera | the camera itself (monitoring off) | — | — | — |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/images/frigate.png" alt="" width="20" height="20"> [Frigate](https://github.com/blakeblackshear/frigate-hass-integration) (`frigate`) | one per camera (Birdseye left out) | its native camera's (`controls_from`) | Frigate's go2rtc sub-stream (`frigate.sd_stream`) | its native camera's buttons, or `ptz: frigate` and `optical_zoom: frigate` (`frigate.ptz`, ONVIF) | Frigate's motion and occupancy `binary_sensor`s |

With Frigate, the integration must reach Frigate itself, not the Frigate Proxy app; the proxy's sidebar panel is only where **Open in Frigate** goes. Frigate's sub-stream must exist in its go2rtc configuration (`living_room_sub` for the `living_room` camera, or set `frigate.sd_stream`).

Streams that are disabled in Home Assistant (Reolink's Clear and Balanced, UniFi Protect's Medium and Low, by default) are not used: enable the one you want as the SD (or HD) stream in the device's entities. Cameras of one device that the entity ids do not tell apart as streams of one camera (an NVR's channels, whose names differ beyond their stream words) stay separate cameras.

Tapo Cameras names its entities in your language (`button.living_room_left`, `button.salon_gauche`…): the card finds them by their translation key on the camera's device, whatever their entity ids. With Tapo Cameras, the HD / SD switch changes the stream of the camera itself, so every viewer gets the new quality; with a shared `quality_entity`, the switch sets it too.

## Prerequisites

- Home Assistant 2024.12 or later with `camera` entities (on older Home Assistant versions, the **Cameras** list of the visual editor falls back to a YAML editor — the card itself works the same)
- Optional: an `input_select` with the options `HD` and `SD` to share the quality between dashboards and devices

## Installation

<!-- ha-marketplace:exclude-start -->
### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-camera&category=integration)

Or manually:
<!-- ha-marketplace:exclude-end -->

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-camera` — Type: **Integration**
3. Open **Home Camera** and click **Install**, then restart Home Assistant
4. **Settings → Devices & services → Add integration → Home Camera**

<!-- ha-marketplace:exclude-start -->
[![Add the integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=home_camera)

### Manual

1. Download `home_camera.zip` from the [latest release](https://github.com/juju35/ha-camera/releases/latest)
2. Unzip it into `/config/custom_components/home_camera/`
3. Restart Home Assistant and add **Home Camera** in **Settings → Devices & services**

The integration adds the **Cameras** panel to the sidebar and the cards to the dashboard resources: nothing to add by hand. For the cards alone, see [Cards without the panel](#cards-without-the-panel).
<!-- ha-marketplace:exclude-end -->

## Configuration

### Cameras panel

Open **Cameras** in the sidebar, then its **Settings** tab (administrators): the panel already shows every camera found when the integration was added; **Cameras found** lists the ones added to Home Assistant since (**Add**, **Add all**), **Cameras shown** lists them — drag to reorder, the pencil edits one — or **Copy from a dashboard**, then **Save**. The panel takes the same options as the card below; every user then sees the cameras in the panel.

### Cards without the panel

Turn off **Show the Cameras panel in the sidebar** when adding the integration, or later in **Settings → Devices & services → Home Camera → Configure**: the panel goes at once, for every user, and the cards stay, without their button to the panel. The panel's settings are kept for when it is turned back on, and its list of cameras is not sent to anyone meanwhile.

Turned off when adding the integration, no camera is searched for nor stored: the panel turned on later starts with the cameras found then.

### Visual editor

Add the card from the dashboard (**Add card → Home Camera Card**) and add the cameras in the **Cameras** list. Options left at their default are not written to the YAML.

### Minimal

```yaml
type: custom:home-camera-card
cameras:
  - camera.living_room_hd_stream
  - camera.bedroom_hd_stream
```

With a Tapo integration ([Supported integrations](#supported-integrations)), each camera brings its HD / SD streams, its privacy switch and its PTZ buttons on its own.

### Full options

```yaml
type: custom:home-camera-card
title: Cameras
icon: mdi:cctv
quality_entity: input_select.camera_quality
hd_option: HD
sd_option: SD
columns: 2
aspect_ratio: "16:9"
fullscreen_quality: same
overlay_timeout: 5
hide_overlay: [stream, details]
cameras:
  - camera: camera.living_room_hd_stream
    name: Living room
    short_name: Living
  - camera: camera.bedroom_parents_hd_stream
    name: Parents' bedroom
    short_name: Parents
    sd: camera.bedroom_parents_sd_stream
    privacy: switch.bedroom_parents_privacy
    ptz: button.bedroom_parents_move
    motion: binary_sensor.bedroom_parents_motion
  - camera: camera.terrace
    name: Terrace
    power: switch.terrace_camera_plug
    notify: input_boolean.terrace_notifications
    ptz: false
  - camera: camera.garden # Frigate
    controls_from: camera.garden_tapo
    ptz: frigate
    player: frigate
frigate:
  player: auto
  sd_stream: "{camera}_sub"
  instance: frigate
  url: https://frigate.example.com
  open_in_frigate: true
  badges: true
  events: true
  events_expanded: false
  events_limit: 5
  events_labels: [person, cat, dog]
```

### Mini card

```yaml
type: custom:home-camera-mini-card
cameras:
  - camera.living_room_hd_stream
  - camera.bedroom_hd_stream
```

The mini card takes the same options as the full card except `layout`, plus `zoom`, `tap`, `snapshot_interval` and `snapshot_max_age`. Its compact view shows the title with its status and a snapshot of each camera (the SD stream's when there is one; a hidden camera's snapshot is never fetched), refreshed every 10 seconds (`snapshot_interval`) while the card is on screen in a visible page. The detail button at the top right, or a tap on a snapshot, switches it to the full card (live streams, privacy badges, HD / SD); a click outside the card brings the compact view back.

**Battery and cloud cameras**: waking a camera on battery for each snapshot drains it, and its stream's snapshot may be an old cloud picture with no date. Give it the pictures its integration already keeps — `image` entities such as its last motion picture and its last manual capture — and, optionally, the action that takes a new picture:

```yaml
type: custom:home-camera-mini-card
snapshot_max_age: 60   # minutes; older pictures are shown in amber
cameras:
  - camera: camera.garden
    snapshot:
      - image.garden_last_motion
      - image.garden_last_capture
    capture_action:
      action: ezviz_cloud.capture_picture   # any action: a button.press, a script…
      data:
        serial: ABC123
```

The newest of the `snapshot` pictures is shown (by the time each `image` entity reports), with its source — *Motion* or *Manual*, guessed from the entity id, or set with `{ entity: image.x, source: motion }` — and its age; it is fetched again only when a newer picture comes or Home Assistant renews its access token (every few minutes, from Home Assistant's own copy: the camera is not asked), not every `snapshot_interval`. The camera button (beside the picture, so it stays there even when the picture can't be loaded) runs `capture_action` and waits up to 30 seconds for a newer picture; if the action fails or none comes, the thumbnail says *Update failed* and keeps the last picture with its own time. A `camera` entity can be listed too: it has no known time (*Time unknown*), and the capture just fetches its snapshot again.

### Recordings

With **Tapo Cameras** ([ha-tapo](https://github.com/juju35/ha-tapo), 1.6.0 or newer) and an SD card in the camera, there is nothing to set. A recording is copied from the camera the first time it is played, and plays while it is copied with ha-tapo 1.8.0 or newer; before, it starts once it is whole: count 25 s or so for 1:40. Played again, it starts at once.

With **Reolink**, there is nothing to set either: the recordings of its SD card, Home Hub or NVR play as a stream (HLS), in SD until you ask for HD; they have no download button.

With anything else that writes its recordings in Home Assistant's media, give each camera its folder:

```yaml
type: custom:home-camera-card
cameras:
  - camera: camera.living_room
    recordings: /media/cameras/living_room
  - camera: camera.garden
    recordings:
      path: media-source://media_source/local/cameras/garden
      day_format: DD-MM-YYYY           # the folders of the days
      file_format: HH-mm-ss_HH-mm-ss   # the start, then the end
recordings:
  autoplay: true
```

`/media/…` is the media folder of Home Assistant; for another source of the media browser, copy its `media-source://…` address. The days and the hours are read from the names, and most of them need no format:

- a folder per day (`2026-12-23`, `20261223`, `23.12.2026`), or year / month / day folders, whatever the folders above them; or files that say their day (`2026-12-23_10-15-00.mp4`)
- files named after their start, and their end when they say it: `10-15-00_10-16-02.mp4`, `10:15:00 - 10:16:02`, `101500.mp4`, `10h15.mp4`, epoch seconds

Otherwise, `day_format` and `file_format` say where the numbers are: `YYYY`, `MM`, `DD`, `HH`, `mm`, `ss`, the rest as it is written. A picture with the same start next to a recording (`10-15-00.jpg`) is shown as its thumbnail. The browser must be able to play the files (MP4 with H.264; H.265 depends on the device).

#### For administrators only

In the panel's **Settings** (administrators), **Recordings: Administrators only** takes the Recordings tab off the panel and the recordings off every card for the other users. For one card only, set its option `recordings_admin_only: true` (also in its visual editor); the panel's choice still applies when it is stricter. It hides them from ha-camera, it is not an access right: Home Assistant's media browser (**Media**) still lists the same recordings for every user. With Tapo Cameras (ha-tapo, 1.6.2 or newer), the option **Recordings for administrators only** of each camera refuses them there too.

### Live view on permission

`live_permission` names the entity that allows the live view of a camera: a `binary_sensor`, an `input_boolean`, a template of your own… The rule stays in Home Assistant, the card only reads it:

```yaml
type: custom:home-camera-card
cameras:
  - camera: camera.living_room
    live_permission: binary_sensor.living_room_live_allowed
  - camera: camera.garden
```

- `on`: the tile offers **See live**; the stream starts with a press, never by itself.
- `off`, or the entity missing, `unknown` or `unavailable`: *Live view not allowed*, and the card asks the camera for no stream.
- The permission lost while the camera plays: the player closes, a late answer of the camera is ignored, and a new press is needed once the permission is back.

The other cameras do not change. It works the same on the mini card, **See live** of `tap: snapshot` included; its thumbnails and the recordings are not the live view and stay. It is a choice of display, not an access right: Home Assistant still shows the camera elsewhere to who may see it.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-permission.png" alt="A camera waiting for a press, and one whose live view is not allowed" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/card-permission-dark.png" alt="A camera waiting for a press, and one whose live view is not allowed, dark theme" width="420"> |

### Options reference

| Option | Required | Default | Description |
|---|---|---|---|
| `cameras` | ✅ | — | List of cameras, see below; a bare entity id is a camera with every option found automatically |
| `title` | ❌ | `Cameras` | Card title; with a single camera, its name |
| `show_title` | ❌ | `true` | Show the title in the header (e.g. `false` under a section heading of your own) |
| `icon` | ❌ | `mdi:cctv` | Icon next to the title |
| `quality_entity` | ❌ | — | `input_select` (or `select`) holding the quality; without it the card keeps its own choice in the browser |
| `hd_option` | ❌ | `HD` | Option of `quality_entity` meaning HD |
| `sd_option` | ❌ | `SD` | Option of `quality_entity` meaning SD |
| `layout` | ❌ | — | Full card only (also in its visual editor; the mini card ignores it). `wall`: the video wall of the Cameras panel — the header as a card of its own above the grid, no card around the grid, a camera in motion outlined in amber, as many columns as fit (unless `columns` is set) |
| `columns` | ❌ | `2` | Columns of the grid |
| `aspect_ratio` | ❌ | `16:9` | Shape of the tiles (`16:9`, `4:3`, `1:1`…); the image fills the tile |
| `fullscreen_quality` | ❌ | `hd` | Both: the stream of a camera in fullscreen. `hd` or `sd` plays that one, whatever the HD / SD switch says, and the grid's again on the way out; `same` keeps the grid's. It takes a camera with an SD stream (`sd`, Frigate's sub-stream); with Tapo Cameras, the camera's own **Stream quality** select is changed for the time of the fullscreen, so for every viewer. The mini card's live player keeps its own stream |
| `overlay_timeout` | ❌ | `0` | Both: seconds without a touch, a mouse move or a key on an image before its name and buttons fade out, in the grid as in fullscreen (`0`: never). The next touch brings them back, and does nothing else; a motion or a sound heard stays shown |
| `hide_overlay` | ❌ | — | Both, YAML only: what to leave out of the images, as a list — `name`, `stream` (the WebRTC / HLS badge), `quality` (HD / SD in fullscreen), `sound`, `pip`, `details`, `ptz` (the arrows and the optical zoom), `optical_zoom`, `preset`, `talk`, `light`, `track`, `siren`, `record` (manual recording), `patrol`, `reply` (a doorbell's quick replies), `settings` (the camera's settings, in fullscreen). For Frigate's buttons, see `open_in_frigate` and `badges` |
| `show_summary` | ❌ | `true` | Summary line under the title |
| `show_badges` | ❌ | `true` | Privacy badges and notification bells under the header (with a single camera, its round toggles) |
| `show_header` | ❌ | `true` | Full card, YAML only: `false` leaves out the header (title, status, HD / SD, summary) and keeps the privacy badges — what the Cameras panel uses, its top bar carrying the rest |
| `show_motion` | ❌ | `true` | Motion badge on the images while a camera's motion sensor is on |
| `illustration` | ❌ | `true` | Both cards: the illustrated header (a camera in its place, drawn in the cards' state); `false` for the classic header |
| `animations` | ❌ | `true` | The animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | ❌ | `auto` | Both cards: `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `scene` | ❌ | `auto` | Both cards and the panel: the place the illustrated header shows — `outdoor` (gate), `living_room`, `bedroom`, `indoor` (any other room), `mixed` (monitoring desk), `nursery`, `garden`, `loggia`, `garage`, `kitchen`, `dining_room`, `kids_room`, `teen_room`, `guest_room`, `office`, `hallway`, `entryway`, `laundry`, `game_room`, `home_cinema`, `gym`, `workshop`, `cellar`, `attic`, `veranda`, `terrace`, `pool` or `neutral` (a plain wall). `auto`: read from each camera's name, else its area, else a baby crying detection, else its entity id (one place for all: that place; several rooms: `indoor`; garden, terrace and pool together: `garden`; several places: `mixed`; none: `indoor`; the panel: `mixed`) |
| `zoom` | ❌ | `true` | Mini card only: its detail button to the full card; with `false`, a tap on a snapshot opens the card's own live player (a hidden or offline camera: its dialog) |
| `tap` | ❌ | `auto` | Mini card only: what a tap on a snapshot does. `auto`: the full card, or the live player with `zoom: false`. `snapshot`: its picture, enlarged as it is there, with its source and age; no capture nor stream before **See live** (a hidden camera: its dialog) |
| `snapshot_interval` | ❌ | `10` | Both: seconds between two snapshots of a camera stream, in the mini card and for the second lens of a dual lens camera (YAML on the full card); `0` takes one when they show, none after. Pictures from `snapshot` entities are fetched only when they change (or their access token is renewed) |
| `snapshot_max_age` | ❌ | `60` | Mini card only: minutes after which a dated picture's age shows in amber; `0`: never |
| `recordings` | ❌ | — | Both, YAML only: how the [recordings](#recordings) play, `{ autoplay, thumbnails }`. `autoplay` (default `true`): a recording plays as soon as it is chosen. `thumbnails` (default `false`): the first picture of each recording on screen, read from the video itself when no picture is saved next to it (it loads a part of each one; not with Tapo Cameras, which would copy each recording whole) |
| `recordings_admin_only` | ❌ | `false` | Both: the [recordings](#recordings) of this card for the administrators only |
| `frigate` | ❌ | — | Frigate cameras, see below |
| `language` | ❌ | Auto | Force language: `en`, `fr`, `de`, `es`, `sr`, `sr-Latn`, `it`, `nl`, `pt`, `pl`, `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv` or `el` (auto-detects from HA settings) |

**Camera options**

| Option | Description |
|---|---|
| `camera` | Camera entity, shown in HD |
| `name` | Name on the grid; defaults to the entity name |
| `short_name` | Name on the privacy badge; defaults to `name` |
| `snapshot` | Mini card: picture(s) its thumbnail shows instead of its stream's snapshot — `image` (or `camera`) entities, an entity id or a list, items optionally `{ entity, source: motion \| manual }`; the newest is shown with its source and age |
| `capture_action` | Mini card, YAML only: action run by the thumbnail's camera button to take a picture (`action`, `data`, `target`) |
| `sd` | Camera entity shown in SD; defaults to the `*_sd_stream` next to a `*_hd_stream` camera, else the lightest stream camera of the same device (Fluent, Low, substream…), else the HD one |
| `privacy` | Switch hiding the camera when **on**, or a camera entity (the camera itself) hiding it when **off**; defaults to the `switch.*_privacy` / `*_privacy_mode` of the camera's device, else the camera itself when it can be turned off (Arlo, Netatmo), `false` for none |
| `power` | Switch (smart plug) hiding the camera when **off** |
| `notify` | `switch` or `input_boolean` turning the camera's detection notifications on and off (used by your own notification automations; or Reolink's `switch.*_push_notifications`, the alerts of its own app, never picked by itself): a bell joined to its privacy badge (a round bell button by the privacy toggle with a single camera), struck through while off; it never hides the camera |
| `ptz` | PTZ buttons: a prefix (`button.x_move` → `button.x_move_left`, `_right`, `_up`, `_down`), an object `{left, right, up, down, stop}` (with `stop`, a move lasts from the press to the release), `onvif` (`onvif.ptz`), `frigate` (a Frigate camera moved by `frigate.ptz`, ONVIF), or `false`; defaults to the `button.*_move_*`, else `button.*_ptz_*` (and `ptz_stop`), of the camera's device (`auto`) |
| `optical_zoom` | The camera's lens: a `number` holding the zoom, a buttons prefix (`button.x_ptz_zoom` → `button.x_ptz_zoom_in`, `_out`), an object `{in, out, stop}`, `onvif` (`onvif.ptz`, small steps), `frigate` (a Frigate camera, `frigate.ptz`), or `false`; defaults to the `number.*_zoom` or `*_zoom_level`, else the `button.*_ptz_zoom_in` / `_out`, of the camera's device (none with `ptz: false`) |
| `preset` | `select` of the camera's saved positions, shown with the arrows; defaults to the `select.*_ptz_preset` (Reolink), `select.*_move_to_preset` (Tapo: Cameras Control) or `preset` select (Tapo Cameras) of the camera's device, `false` for none |
| `second_lens` | The other lens of a dual lens camera, shown on the same tile: a camera entity, or `false` (`none` in the visual editor) to keep the lenses apart; found by itself with Reolink and Tapo Cameras |
| `live_permission` | The entity that allows the live view of this camera in the card (a `binary_sensor`, an `input_boolean`…), see [Live view on permission](#live-view-on-permission) |
| `controls_from` | Camera whose device carries the privacy switch, PTZ buttons (and motion sensors, when the camera has none); a Frigate camera defaults to its native camera (the only one of its area, else the one of its area with its name), `false` for none |
| `recordings` | Where its recordings are: a folder of the media browser, or `{ path, day_format, file_format }`, see [Recordings](#recordings); found by itself with Tapo Cameras (ha-tapo) and Reolink, `false` for none |
| `player` | Frigate camera: `auto`, `frigate` or `home_assistant`; defaults to `frigate.player` |
| `sound` | Sound detection sensor(s) (baby crying, barking…) behind the sound mark and the header's alert: an entity id, a list, or `false` for none; defaults to the `baby_cry`, `bark`, `meow` and `glass_break` `binary_sensor`s of the camera's device (Tapo Cameras; Reolink's `cry`), else those whose device class is `sound` |
| `light` | `light` toggled by the lamp button on the image (any light: a plain bulb icon); defaults to the night light, spotlight or floodlight of the camera's device (Tapo Cameras), `false` for none |
| `track` | Auto-tracking `switch` toggled by a button on the image; defaults to the `auto_track` (Tapo Cameras) or `auto_tracking` (Reolink) switch of the camera's device, `false` for none |
| `siren` | `siren` started (after a confirmation) and stopped by a button on the image; defaults to the siren of the camera's device (Tapo Cameras), `false` for none. A siren whose state the camera does not report shows as off: a tap asks to sound it again rather than stopping it |
| `motion` | Motion sensor(s) behind the camera's motion badge: an entity id, a list, or `false` for none; defaults to the `binary_sensor`s of the camera's device whose device class is `motion`, `occupancy` or `presence`, or whose id contains `motion`, `occupancy` or `person` |
| `featured` | `true`: a larger tile in the grid (two columns; two rows too from three columns on) |
| `reply`, `auto_reply`, `chime` | A doorbell's quick replies (`select`), its automatic reply (`select`) and its button's sound (`switch`); default to Reolink's `play_quick_reply_message`, `auto_quick_reply_message` and `doorbell_button_sound` of the camera's device, `false` for none |
| `day_night`, `floodlight_mode` | Its day and night mode and its floodlight's mode (`select`), in fullscreen; default to Reolink's `day_night_mode` and `floodlight_mode`, `false` for none |
| `manual_record`, `pre_siren` | Its manual recording (`switch`) and the warning before the siren (`button`); default to Reolink's, `false` for none |
| `battery`, `battery_state`, `sleep`, `wifi_signal`, `storage` | Sensors behind the battery, charging, *Asleep*, weak Wi-Fi and storage marks; default to those of the camera's device, `false` for none |

**Frigate options** (`frigate:`, in the visual editor's *Frigate* section)

| Option | Default | Description |
|---|---|---|
| `player` | `auto` | `auto`: Home Assistant's player (the Frigate integration already plays from Frigate's go2rtc), Frigate's sub-stream in SD; `frigate`: always Frigate's go2rtc through the integration's proxy (`/api/frigate/…/webrtc`); `home_assistant`: never |
| `sd_stream` | `{camera}_sub` | Frigate go2rtc stream played in SD, `{camera}` being the Frigate camera name |
| `instance` | — | Client id of the Frigate instance, with several Frigate servers; defaults to the camera's own |
| `url` | — | Address opened by **Open in Frigate**; defaults to the sidebar panel of a Frigate app (Frigate, Frigate Proxy) |
| `open_in_frigate` | `true` | **Open in Frigate** button on the tiles of Frigate cameras |
| `badges` | `true` | Frigate's detection and recording switches (`switch.*_detect`, `switch.*_recordings`) on the tiles |
| `events` | `true` | Today's events of the Frigate cameras under the grid, and the panel's **Events** tab |
| `events_expanded` | `false` | The events listed at once instead of folded into a row (full card) |
| `events_limit` | `5` | Events listed when unfolded |
| `events_labels` | — | YAML only: objects kept (`[person, car]`), for the card and the panel |
| `duplicates` | `frigate` | Cameras panel only: which of a Frigate camera and its native camera the discovery lists — `frigate`, `native` or `both` |

## Screenshots

The card animates in four places (all honour `prefers-reduced-motion`): the three below, and the motion badge, which pulses while a camera detects motion. While a camera is live, the red live dot breathes on the stream; it settles to a still card when the stream stops.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/live.gif" alt="live" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/live-dark.gif" alt="live dark" width="400"> |

While a tile is waiting for its first frame, a spinner turns over the stream.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/loading.gif" alt="loading" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/loading-dark.gif" alt="loading dark" width="400"> |

The illustrated header shows one of twenty-eight places (`scene`, automatic by default), here while a camera detects something.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-outdoor.gif" alt="The gate: a delivery" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-outdoor-dark.gif" alt="The gate: a delivery, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-indoor.gif" alt="A room: the dog" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-indoor-dark.gif" alt="A room: the dog, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-living_room.gif" alt="The living room: someone passing by" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-living_room-dark.gif" alt="The living room: someone passing by, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-bedroom.gif" alt="The bedroom: the cat" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-bedroom-dark.gif" alt="The bedroom: the cat, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-nursery.gif" alt="The baby's room: a baby crying" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-nursery-dark.gif" alt="The baby's room: a baby crying, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-garden.gif" alt="The garden: a fox" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-garden-dark.gif" alt="The garden: a fox, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-loggia.gif" alt="The loggia: a pigeon" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-loggia-dark.gif" alt="The loggia: a pigeon, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-garage.gif" alt="The garage: a car" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-garage-dark.gif" alt="The garage: a car, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-kitchen.gif" alt="The kitchen: the dog" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-kitchen-dark.gif" alt="The kitchen: the dog, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-dining_room.gif" alt="The dining room: the cat" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-dining_room-dark.gif" alt="The dining room: the cat, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-kids_room.gif" alt="The kids' room: a child" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-kids_room-dark.gif" alt="The kids' room: a child, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-teen_room.gif" alt="The teenager's room: a teenager" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-teen_room-dark.gif" alt="The teenager's room: a teenager, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-guest_room.gif" alt="The guest room: the cat" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-guest_room-dark.gif" alt="The guest room: the cat, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-office.gif" alt="The office: someone at work" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-office-dark.gif" alt="The office: someone at work, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-hallway.gif" alt="The hallway: someone passing by" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-hallway-dark.gif" alt="The hallway: someone passing by, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-entryway.gif" alt="The entrance: someone coming in" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-entryway-dark.gif" alt="The entrance: someone coming in, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-laundry.gif" alt="The laundry room: the cat" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-laundry-dark.gif" alt="The laundry room: the cat, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-game_room.gif" alt="The games room: a player" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-game_room-dark.gif" alt="The games room: a player, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-home_cinema.gif" alt="The home cinema: the dog" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-home_cinema-dark.gif" alt="The home cinema: the dog, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-gym.gif" alt="The gym: someone training" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-gym-dark.gif" alt="The gym: someone training, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-workshop.gif" alt="The workshop: someone at work" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-workshop-dark.gif" alt="The workshop: someone at work, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-cellar.gif" alt="The cellar: a mouse" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-cellar-dark.gif" alt="The cellar: a mouse, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-attic.gif" alt="The attic: the cat" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-attic-dark.gif" alt="The attic: the cat, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-veranda.gif" alt="The conservatory: the cat" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-veranda-dark.gif" alt="The conservatory: the cat, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-terrace.gif" alt="The terrace: a hedgehog" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-terrace-dark.gif" alt="The terrace: a hedgehog, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-pool.gif" alt="The pool: a duck" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-pool-dark.gif" alt="The pool: a duck, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-neutral.gif" alt="A neutral background: someone passing by" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-neutral-dark.gif" alt="A neutral background: someone passing by, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-mixed.gif" alt="The monitoring desk: the image in alert outlined" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-camera/main/screenshots/scene-mixed-dark.gif" alt="The monitoring desk: the image in alert outlined, dark" width="400"> |

The still states (the grid; pan & tilt; a single camera; every camera hidden; the mini card; fullscreen), each in light and dark, are shown at the [top of this page](#ha-camera).

## Known limitations

- **Privacy without a switch**: a camera that can be turned off and has no privacy switch (Arlo, Netatmo…) becomes its own privacy control, so a card that already shows such a camera gets a privacy badge for it; `privacy: false` on the camera removes it.
- **HD / SD pairing** of a device's stream cameras relies on their entity ids (`*_clear` / `*_fluent`, `*_high_…` / `*_low_…`, ONVIF profiles): renamed entities are not paired any more — set `sd` on the camera. Streams disabled in Home Assistant are not used.
- **Frigate events**: today follows the browser's time zone, not Home Assistant's; a card asks for 50 events and its count reads "50+" beyond; an event still in progress has no clip yet (Frigate writes it at the end). Events come from Frigate only: UniFi Protect's recordings stay in Home Assistant's media browser.
- **Frigate** needs the integration pointed at Frigate itself (not the Frigate Proxy app) and, for SD, the sub-stream in Frigate's go2rtc configuration. Frigate's PTZ presets are not listed.
- **ONVIF PTZ** (`ptz: onvif`) sends short moves repeated while the arrow is held, so the camera moves in small steps on slow connections.
- **Refresh**: events are asked again with Home Assistant's updates (at most every 30 seconds), so a very quiet instance can wait a little longer for new ones.

## How it works

The card draws its own header, badges and tiles. A camera that offers WebRTC (go2rtc) plays it with Home Assistant's `ha-web-rtc-player` alone: Home Assistant's `ha-camera-stream` starts HLS and WebRTC side by side, two RTSP sessions per camera, which cameras that allow few of them (Tapo…) answer by dropping one, and the image lags. When that WebRTC session brings no video, the camera plays HLS alone (`ha-hls-player`), and WebRTC is tried again behind it after 1, 5, then every 15 minutes. The other cameras and the ones without a live stream use `ha-camera-stream`, the player of the built-in camera cards and dialog (HLS or MJPEG). go2rtc and the camera's own settings apply as everywhere else in Home Assistant. Tiles are kept between updates and only added or removed when a camera is shown or hidden, so the other streams keep playing. When the quality is SD, every camera that has an SD stream uses it.

Discovery looks at the entities of the camera's device in the entity registry, by translation key or by the end of their entity id: privacy switches, PTZ buttons and preset selects, motion sensors, and the stream cameras of the same device, ranked by their translation keys (Reolink's `main`, `ext` and `sub`, whatever the language of the entity ids), else by the words of their entity ids (`clear` / `high` / `main` above `balanced` / `medium` above `fluent` / `low` / `sub`, ONVIF profiles by number). Anything set in the configuration wins over what is found.

## Development

```bash
npm install
npm run build        # assembles the card and the panel from src/, copies them into dist/ and splits the card's translations, as the release does
npm run check        # builds and checks the card and the panel (run in CI)
npm test             # unit tests (assembles the card and the panel first)
npm run test:browser # runs the built card and panel in Chromium with stand-ins for Home Assistant (run in CI)
npm run screenshots  # renders the card and the panel with mock cameras into screenshots/ (and the live/loading gifs, needs ffmpeg)
pip install -r requirements_test.txt && pytest  # the integration's tests
```

The sources of the card and the panel are ES modules under `src/home-camera-card/` and `src/home-camera-panel/` (entry `index.js`, translations one file per language in `i18n/`); `scripts/build-frontend.mjs` (run by `npm run build`) assembles each into the classic script `custom_components/home_camera/frontend/<stem>.js`. The modules share one scope, so top-level names stay unique across them, and a new module must be listed in its `index.js`. Neither the assembled files nor `dist/` are committed.

### Releasing

1. Bump the version in `manifest.json`, `const.py`, the card (`HOME_CAMERA_CARD_VERSION` in `src/home-camera-card/version.js`), the panel (`HOME_CAMERA_PANEL_VERSION` in `src/home-camera-panel/version.js`) and `package.json`
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-camera/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it splits the card's translations, builds `home_camera.zip`, creates the tag and the GitHub release with the changelog section as notes

## Translations

The cards and the panel auto-detect the language from your Home Assistant settings. Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-camera/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
