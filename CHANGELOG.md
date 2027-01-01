# Changelog

## 4.40.0 - 2027-01-02

### Features
- **Live view on permission**: `live_permission`, per camera, names the entity that allows its live view. `on` offers **See live**, which starts with a press; off, missing, unknown or unavailable, no stream is asked. The permission lost while it plays closes the player, and a new press is needed once it is back. On the full card and the mini card, in the visual editor too (#200).
- **Cards without the panel**: with the panel turned off when adding the integration, no camera is searched for nor stored, and its list of cameras is never sent while the panel is off. The panel turned on later starts with the cameras found then (#198).

## 4.39.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

## 4.38.0 - 2027-01-01

### Features
- Mini card: `tap: snapshot` enlarges the picture already there, with its source and age, without a capture nor a stream. **See live** then starts the live player of this camera only (#193).

## 4.37.3 - 2026-12-30

### Fixes
- On a page that has loaded many files, texts could stay in English: the language file is now found from the address of the file itself, instead of a list the browser stops filling at 250.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster.

## 4.37.2 - 2026-12-30

### Fixes
- **Home Assistant's app for the Mac**: the cameras no longer stop at an error (*':fullscreen' is not a valid selector*) as the page opens. Its pages have no fullscreen of their own, and the buttons over the small images had lost their size and their place.

## 4.37.1 - 2026-12-30

### Fixes
- **Recordings, the page no longer goes up** when another day or another camera is chosen.
- **Recordings, a moment past what is copied**: chosen while the recording is still on its way, or with the arrow keys, it plays there, not earlier.
- **Recordings, back on the page** after it was hidden: the video goes on where it was, and stays paused if it was.
- **Recordings, an address that no longer plays** is asked for again at the next try.

### Performance
- **Recordings**: choosing one, or a new one that comes, no longer draws the whole list again: the pictures, the focus and the scroll stay. Nothing is written to the page while nothing changes.
- **Tapo recordings**: `thumbnails: true` no longer has each recording on screen copied whole from the camera.

## 4.37.0 - 2026-12-30

### Features
- **Tapo recordings start sooner**: with [ha-tapo](https://github.com/juju35/ha-tapo) 1.8.0 or newer, a recording plays while it is copied from the camera, in the Recordings tab, under the cards and with every camera at once. A moment not copied yet plays as soon as the copy reaches it. Where that is not possible, it plays once it is whole, as before.

### Fixes
- **Reolink recordings**: one that Home Assistant's player can't play now says so, instead of loading for ever.

## 4.36.0 - 2026-12-30

### Features
- **Reolink recordings**, found by themselves (SD card, Home Hub, NVR), in the Recordings tab and under the cards: a filter by what was detected, a mark on each recording, an SD / HD switch and how full the storage is.
- **Reolink cameras**, on the image: what was detected (visitor, person, vehicle, animal, package, line crossed…), a low or charging battery, a weak Wi-Fi, *Asleep* over a battery camera at rest; buttons for the manual recording, the patrol, the guard position and a doorbell's quick replies; **Warn first** before the siren.
- **Camera settings** in fullscreen, behind one button: day and night mode, floodlight mode, automatic reply, doorbell chime.
- **Fullscreen**: swipe the image, or press the left and right arrow keys, to go to the next camera.
- **Recordings**: previous and next buttons, a recording that follows within 5 seconds plays by itself, the hour under the pointer on the 24 hours, and the keyboard (Space, arrows, M, F).
- `featured: true` on a camera makes its tile larger; `hide_overlay` takes `record`, `patrol`, `reply` and `settings` too.
- **Illustrated header**: the car is the green one of the house views, and the people are those of ha-seasons.
- Contributed by @damien51 (#181, #182, #183): thank you!

### Performance
- What a camera's device offers is looked for once, no longer at every state change of the home.

## 4.35.0 - 2026-12-29

### Features
- **Reolink**: the auto tracking switch gets its button on the image, and the baby crying detection its mark and the header's alert, as with Tapo Cameras. `track: false` and `sound: false` leave them out.

### Fixes
- **Reolink** in any language: the HD and SD streams, the two lenses and the snapshot cameras are told by their translation keys, no longer by the English words of their entity ids.

### Performance
- The card and the panel open faster the first time after an update, away from home above all: Home Assistant now sends the files of the integration compressed, 190 KB instead of 710 KB
- Dual lens cameras: the cameras of the home are read once, no longer at every state change.
- Optical zoom: the bounds of the slider are written only when they change, no longer at every state change.

## 4.34.2 - 2026-12-27

### Fixes
- Near the end of a page, leaving fullscreen no longer scrolls the page up: a camera, the whole wall and the recordings.

### Performance
- The texts of the second lens are written only when they change.

## 4.34.1 - 2026-12-27

### Fixes
- **Dual lens cameras** of Tapo Cameras (Tapo C840): the telephoto lens is found by itself, on the same tile as the wide one, as with Reolink. Swapping the lenses in fullscreen keeps its quality, and their recordings, on one memory card, are listed once.

## 4.34.0 - 2026-12-27

### Features
- **Optical zoom**: with the pan & tilt arrows, a bar moves the camera's own lens: − and + (hold to keep zooming), with a slider between them when the camera tells its zoom. In fullscreen it is at the bottom, or above the arrows on a phone. Found by itself on the camera's device: a zoom `number` (Reolink, UniFi Protect), else the zoom buttons (Reolink's *PTZ zoom in* and *PTZ zoom out*, to enable in Home Assistant). A camera that zooms without turning gets the bar alone.
- `optical_zoom` on a camera sets it, `onvif` and `frigate` included, or `false` leaves it out; `hide_overlay` takes `optical_zoom` too, and `ptz` leaves out both the arrows and the zoom.
- **Dual lens cameras**, on the cards, the Cameras panel and in fullscreen: both lenses share one tile, one large and live, the other a small still picture over it (one stream only). A tap on it swaps the lenses, its − button folds it. The arrows, the zoom and the preset positions follow the large lens. Found by itself with Reolink, even when only one lens is listed; `second_lens` sets it for other cameras, or `false` keeps two tiles.
- **Hold to talk** (as on ha-doorbell-card), on the cards, the Cameras panel, in fullscreen and in the mini card's live player: a microphone button speaks through the camera while it is held, red once the camera hears you; the camera's sound comes on for the answer. It is Home Assistant's own two-way audio: the button shows on the cameras whose integration supports it (Reolink, Ring), over WebRTC, when Home Assistant is opened over HTTPS. `hide_overlay: [talk]` leaves it out.

### Fixes
- **Dual lens cameras** (Reolink): the lamp, the siren and the privacy switch, which Home Assistant 2026.12 keeps on the camera's own device, are found from each lens; one lens' stream is no longer taken for the other's SD stream.
- **Preset positions**: the list keeps its dark look in Safari and other WebKit browsers, whatever the system draws.
- On a phone, the light, tracking and siren buttons no longer fall on the pan & tilt arrows.

## 4.33.4 - 2026-12-26

### Fixes
- **Live** is said once a stream plays, no longer as soon as the camera answers. The header, the panel's top bar and a single camera's image say *Connecting…* until the first frame, and again when a stream drops, with the count of each: *1 camera live · 1 connecting*. A camera that is unavailable or shows a still picture is no longer counted live, and the header says neither while an event's clip plays (#127).
- **Mini card**: its header says *Snapshot* over its still pictures, instead of *Live*. Its live player says *Connecting…* when the stream drops.

## 4.33.3 - 2026-12-26

### Fixes

- **Recordings**: four texts were missing. A folder without recordings said *rec_no_days*, the favourites without any *rec_no_favs*, and the day and the position had no name for screen readers.

## 4.33.2 - 2026-12-26

### Features
- **Frigate unavailable**: its native camera (Tapo…) plays in its place, with *Frigate unavailable* on the picture, unless it is in the card too; without one, the tile says it instead of *Unavailable*. In the mini card, a warning sign beside the name.

### Fixes
- **A Frigate stream moved in the page**, when the cameras change places for instance, plays on. It was given up after 15 seconds although its picture was there, and Home Assistant's player took over for 5 minutes or more (juju35/ha-security-panel#39). Moved while it connects, the session before it no longer makes the new one fail.
- **Live view of the Frigate events**: it follows `frigate.player: frigate`.

## 4.33.1 - 2026-12-25

### Fixes
- **A camera whose WebRTC fails** plays HLS alone. Home Assistant's player took over before, and opened HLS and WebRTC side by side: two sessions, which cameras that allow few of them (Tapo…) answer by dropping one. WebRTC is tried again behind the picture, after 1, 5, then every 15 minutes, and takes over once it plays; if HLS stops meanwhile, the camera stays on one session and is not tried again behind (juju35/ha-security-panel#33).
- **Each camera scrolled off screen stops** its stream after 3 seconds, and plays again as it comes back. They all played as long as a part of the grid was on screen. The one you listen to, in picture in picture or in fullscreen plays on (juju35/ha-security-panel#33).

## 4.33.0 - 2026-12-25

### Features
- **Every camera on the whole screen**: a round button beside HD / SD, in the panel's Cameras tab, puts them all in fullscreen, side by side, in as many columns as make them the largest. A tap on one shows it alone, and leaving it goes back to them all. On iPhone, they cover the page. With more than four, the ones that have an SD stream play it, to spare the network; one alone is in HD.
- **All cameras** in the panel's Recordings tab: a picture per camera at the same moment, with one clock, one play button and a line per camera over the day. A moment nobody filmed is skipped, and a tap on a picture opens that camera alone at that moment.
- On a phone, the round button to the integration's page leaves the panel's top bar, to make room.

## 4.32.0 - 2026-12-25

### Features
- **Recordings for administrators only**: a choice in the panel's Settings. The other users then have no Recordings tab in the panel, nor the recordings under the cards. Off by default. For one card only, its option `recordings_admin_only`, also in its visual editor.

### Fixes
- **Recordings of Tapo Cameras** (ha-tapo) that could never start in some browsers: the player is given a recording once it is copied from the camera, which takes 25 s or so for 1:40, instead of waiting on a silent address. *Copying from the camera…* says so meanwhile, and a copy cut by a time limit on the way is asked for again.

## 4.31.0 - 2026-12-25

### Features
- **Cards**: a round button at the top right of the header opens the Cameras panel.
- **Cards without the panel**: a *Show the Cameras panel in the sidebar* option, when adding the integration and in its options (Settings → Devices & services → Home Camera → Configure). On by default; turned off, the cards stay and their button to the panel goes. The panel's settings are kept.

## 4.30.0 - 2026-12-24

### Features
- **The same rooms everywhere**: the furniture, the wall and the floor of the illustrated header are the ones of the other cards, so that a room looks the same in every ha-* card: the purple sofa, the fitted kitchen, the billiard table, the garden shed, the whole loggia with its two armchairs…
- **New animals** in front of the camera: the cat, asleep or sitting, the dog, the fox, the pigeon, the mouse, the hedgehog and the duck are drawn again, rounder and more detailed.

### Fixes
- `scene: auto`: a camera on a balcony shows the loggia in the illustrated header, instead of the gate of `outdoor`.

## 4.29.0 - 2026-12-24

### Features
- **Nineteen new places** in the illustrated header and the panel's top bar (`scene`, also in the visual editor): kitchen, dining room, kids' room, teenager's room, guest room, office, hallway, entrance, laundry room, games room, home cinema, gym, workshop, cellar, attic, conservatory, terrace and pool, plus `neutral`, a plain wall behind the camera. Each has its wall, floor and furniture, by day and by night, and who the camera sees there: a mouse in the cellar, a hedgehog on the terrace, a duck by the pool…
- `scene: auto` finds them from the cameras' names and areas. A kitchen or an office was drawn as any other room (`indoor`), a terrace or a pool as the garden: they now have their own picture. Several rooms together are still `indoor`; a garden, a terrace and a pool together, the `garden`.
- The baby's room has a decor of its own, a mobile and the moon, instead of the kids' bunk bed.

## 4.28.0 - 2026-12-24

### Features
- **The camera first** in the illustrated header, and in the panel's top bar: a large, detailed camera — a ball on its foot indoors, a bullet on its bracket outdoors — with its field of view as a beam, blue while it films, amber on a motion, over a quiet picture of its place.
- What moves is larger and closer to the camera: someone at the gate or in the living room, the dog, the cat, the fox, the pigeon, the car, the baby asleep, awake or crying.
- Privacy shuts the lens and shows a closed eye, an unavailable camera turns grey with a no-signal mark; the monitoring desk shows the same on its four images.

## 4.27.0 - 2026-12-23

### Features
- **Recordings on a timeline**, under the grid of the cards and in a new Recordings tab of the panel: the 24 hours of the day with a block per recording, a tap playing that moment, and the recordings side by side; previous and next day, play / pause, position, speed, zoom, sound, picture, download, fullscreen, back to live, and favourites kept with the Home Assistant user (#151).
- `recordings` on a camera (YAML and visual editor): the folder of its recordings in Home Assistant's media, with `day_format` and `file_format` when the names are not read right. The SD card of a Tapo Cameras (ha-tapo) camera is found by itself (#151).
- `recordings: { autoplay, thumbnails }` on the card (YAML): play a recording as soon as it is chosen (default), show the first picture of each one (off by default, no video is loaded before it is chosen).

## 4.26.0 - 2026-12-23

### Features
- A camera now goes fullscreen in **HD**, whatever the grid plays, and the grid's stream comes back on the way out. `fullscreen_quality` (YAML and visual editor) changes it: `hd` (default), `sd`, or `same` for the grid's stream, as before. The sound stays on through the switch. Tapo Cameras has one stream per camera: its **Stream quality** select is changed for the time of the fullscreen, for every viewer (#148).
- An **HD / SD** switch in fullscreen, bottom left, as on ha-baby-monitor-card, for a camera that has both: it changes that camera alone, until it leaves fullscreen (#148).
- `overlay_timeout` (YAML and visual editor): the name and the buttons over an image fade out after that many seconds, in the grid as in fullscreen, and come back with a touch, a mouse move or a key. Faded, they cannot be pressed: the first tap only brings them back. A motion or a sound heard stays on screen. `0` (default) never hides them (#149).
- `hide_overlay` (YAML): the list of what to leave out of the images: `name`, `stream`, `quality`, `sound`, `pip`, `details`, `ptz`, `preset`, `light`, `track`, `siren` (#149).

## 4.25.1 - 2026-12-23

### Fixes
- Zoom: going fullscreen, or leaving it, goes back to the whole image.
- Zoom: an image pressed near its edge, with the mouse let go outside, no longer follows the mouse once it is back over it.
- Fullscreen: Escape right after a tap on the image leaves fullscreen for good; the tap no longer opens it again.

## 4.25.0 - 2026-12-23

### Features
- Zoom in on a camera, in the grid as in fullscreen (full card, unfolded mini card and Cameras panel): pinch with two fingers or on a trackpad, or double-tap a point of the image for 2.5×, up to 5×. One finger or the mouse moves the image (past its top or bottom, the finger scrolls the page), the mouse wheel zooms in fullscreen, and the zoom level at the top left goes back to the whole image (#145).
- A single tap still opens and leaves fullscreen, after a short wait (0.28 s) for a second tap.

## 4.24.0 - 2026-12-22

### Features
- Illustrated header: a new place, the loggia (`scene: loggia`), day and night, in the camera's four states. `auto` picks it from the cameras' names and areas.

## 4.23.0 - 2026-12-22

### Features
- Illustrated header: two new places, the living room (`scene: living_room`) and the bedroom (`scene: bedroom`), day and night, in the camera's four states. `auto` picks them from the cameras' names and areas; cameras in several rooms keep the indoor picture.

## 4.22.1 - 2026-12-22

### Fixes
- Illustrated header: on a narrow card, the picture no longer runs under the end of the summary and the status pill.

## 4.22.0 - 2026-12-22

### Features
- The illustrated header now shows a place: the gate, the living room, the baby's room, the garden, the garage, or a monitoring desk for cameras inside and outside. Its camera keeps its four states (live, motion, privacy, offline), day and night.
- Add the `scene` option (YAML and visual editor, both cards and the Cameras panel): `auto` picks the place from the cameras' names, areas and baby crying detection, or choose one of the six.
- A baby crying is drawn in the header.
- With several cameras, HD / SD goes after the summary, so the title and the status have the first line.

## 4.21.0 - 2026-12-22

### Features
- Add **Header on phones** to Settings: Tall gives phones a 118 px header, with the scene under the title and the buttons.
- Draw the header, the tabs and the folded bar up to the edges of the screen on phones with a status bar, a camera or a status capsule, their content staying clear of it.

## 4.20.1 - 2026-12-22

### Fixes
- Frigate's own player no longer stays black when its tile leaves the page and comes back while the stream is being opened.

## 4.20.0 - 2026-12-22

### Features
- Add detail to the camera lens in the illustrated header.

## 4.19.1 - 2026-12-19

### Fixes
- Fullscreen in a dashboard of the Home Assistant app: a tap on the image now covers the whole screen again. Where the app does not offer the browser's fullscreen, the card's own one was held inside the card by the dashboard around it (sections, a theme's effects); the camera is now raised above the page, as in the Cameras panel.

## 4.19.0 - 2026-12-13

### Features
- New icon, in the shared style of the ha-* integrations: a rounded tile in the colour of its family, a white pictogram that says what it does and a round badge for the detail (mdi:cctv + mdi:record-circle).

## 4.18.4 - 2026-12-12

### Fixes
- Translations: a card built before its language had loaded (masonry view, a cached view, a cold start of the Home Assistant app) now switches to its language once the file is in, instead of staying in English; a language file that fails to load is fetched again a few times; the language picked in Home Assistant is fetched at once too.
- HD / SD switch and the Cameras panel's choices: segmented controls without a frame of their own, each option outlined, the current one in the accent color instead of raised on a track.
- Cameras panel: its buttons (Save, Add, Copy from a dashboard, Cancel, Remove, edit) are an outline on a see-through face instead of a tinted face, the main action of each block outlined in the accent color and Remove in red, as on the other ha-* cards; same size.
- Folded top bar: the tab pills and the round buttons look as in the other ha-* panels — a thin grey outline at rest, the selected tab and the active button outlined in the accent (1.5 px) with the icon in the accent, without a tinted fill.

## 4.18.3 - 2026-12-10

### Fixes
- Status pill: placed again whenever the card's width changes, even by a fraction of a pixel. The width was rounded, so a card crossing a CSS breakpoint by a fraction of a pixel kept the old placement, the title cut beside the pill.

## 4.18.2 - 2026-12-09

### Fixes
- The page background a theme sets behind every page (`ha-panel-background`, e.g. the ha-christmas scenery) now really shows behind the panel: Home Assistant paints the custom panel's wrapper with the page color, which hid it; the panel makes that wrapper transparent.

## 4.18.1 - 2026-12-09

### Fixes
- The panel page is transparent, so the background a theme sets behind every page (`ha-panel-background`, Home Assistant 2026.12+, e.g. the ha-christmas scenery) shows behind the panel instead of being hidden by a flat color. Unchanged with themes that set no such background.

## 4.18.0 - 2026-12-09

### Features
- **Mini card: live player on demand** (#127): with `zoom: false`, a tap on a live snapshot opens the card's own player in a popup at the top of the card, instead of Home Assistant's camera dialog. It says what it is doing — *Connecting…* over the blurred last picture, **Live** with the time watched, **Unavailable** with **Retry** when no picture comes within 20 seconds (no retry of its own, so a camera on battery is not woken again and again) — with sound, fullscreen and details (the camera's dialog) buttons. ✕, Escape, a click outside the card, the card leaving the screen or the page hidden close it, and its stream stops at once. A hidden or offline camera still opens its dialog. A camera made private while watched (privacy switch on, plug off) closes it at once; HD / SD switched while watched asks for the other stream; closing it gives the focus back to its thumbnail.

## 4.17.0 - 2026-12-09

### Features
- **Mini card on battery and cloud cameras** (#127): `snapshot` gives a camera the pictures its thumbnail shows instead of its stream's snapshot (`image` entities such as the last motion picture and the last manual capture). The newest is shown with its source and age in a pill at the top left (*Motion · 4 min*; amber once older than `snapshot_max_age`, 60 min by default; *Time unknown* for a picture with no time), and it is fetched again only when a newer picture comes, so an idle battery camera is never woken up.
- **Capture button** (`capture_action`): a round camera button at the top right of the thumbnail runs the action (e.g. `ezviz_cloud.capture_picture`), spins until a newer picture arrives, and marks *Update failed* — keeping the last picture and its own time — when the action fails or nothing comes within 30 seconds.
- **`snapshot_interval`** (mini card, 10 s by default): how often a camera stream's snapshot is taken again; `0` takes one when the thumbnails show and no more. A small thumbnail keeps the age alone, and a smaller button.

## 4.16.1 - 2026-12-08

### Fixes
- **Small tiles** (a phone's two-column wall, narrow cards): the buttons on the image no longer cover it — smaller (28px) and closer to the edges under 400px, and under 280px wide (or 158px high) only the essentials stay: pan & tilt, sound, details, and the corner switches that are on (the alarm sounding, the night light lit); picture in picture, Frigate's page and the switches that are off are a tap away, in fullscreen. The connection kind (WebRTC…) leaves the name pill there too.

## 4.16.0 - 2026-12-08

### Features
- **Baby cameras (Tapo C840)**: the night light of the camera's device (`light.*_night_light` of Tapo Cameras 1.4.0) gets a round button in the image's bottom right corner, warm yellow while on — a spotlight or a floodlight too, any other light as a plain bulb; `light` option (visual editor too), `false` for none. The buttons of that corner (Frigate's too) now stay with the pan & tilt arrows, above them, and in fullscreen, and the camera's name stops before however many there are.
- **Sounds heard**: a baby crying (and barking, meowing, glass breaking) puts its own pulsing amber mark on the image's name and the mini card's snapshot, outlines the tile on the wall, and turns the header amber with what is heard in its status pill (*Baby crying*); the Cameras panel counts it as an alert and its top bar says the same. Found on the camera's device by translation key, else by the `sound` device class; `sound` option (visual editor too), `false` for none.
- **Tapo C225 (and the other Tapo pan & tilt cameras)**: Tapo Cameras' `preset` select lists the saved positions with the arrows; buttons on the image sound the camera's siren — after a confirmation at the top of the image — and stop it at once (red and pulsing while it sounds) and turn its auto tracking on and off; `siren` and `track` options (visual editor too), `false` for none.

## 4.15.1 - 2026-12-07

### Fixes
- The `show_icon` option of 4.15.0 is removed: the header icon is always shown, as on the other ha-* cards (it carries the cards' state colour).

## 4.15.0 - 2026-12-07

### Features
- **`show_icon`** (in the visual editor too): `false` leaves the header's icon out, with the illustration or the classic header; the status pill still tells the state (#122).
- **Tapo: Cameras Control presets**: the camera's `select.*_move_to_preset` is found on its device and lists the saved positions with the pan & tilt arrows, as Reolink's `ptz_preset` select already did — no more `select.select_option` action of your own to move to one (#122).

## 4.14.0 - 2026-12-06

### Features
- **Detection notifications switch** (`notify` camera option, in the visual editor and the Cameras panel's settings): a `switch` or `input_boolean` shown as a bell joined to the camera's privacy badge (one pill that never wraps apart) — a round bell button by the privacy toggle with a single camera — that turns your detection notifications on and off. Struck through while off, greyed out while unavailable; unlike the privacy and power switches, it never hides the camera. The Cameras panel's settings tag such cameras *Notifications* (#120).

## 4.13.1 - 2026-12-03

### Fixes
- **Child devices** (Home Assistant 2026.12 splits multi-outlet and multi-channel devices of Matter, ZHA, HomeKit and UniFi into child devices): an entity whose child device has no area of its own takes the area of its parent device in the Frigate camera matching, so it no longer drops out of its room.

## 4.13.0 - 2026-12-03

### Features
- **Picture in picture**: a button on every tile, between sound and Frigate, and in fullscreen before the exit button, where the browser offers it (Chrome, Edge, Safari). WebRTC and HLS streams go picture in picture directly; MJPEG streams and the refreshed stills of cameras without a live stream through a canvas redrawn 4 times a second. Pressed again, or on another camera, it closes. The camera in picture in picture keeps playing while you switch to another app or tab or scroll the card away (other cameras still pause); the button is hidden on a camera that is off.
- **Stream badge**: the camera's name pill says what plays — WebRTC, HLS, MJPEG or Still — as Home Assistant 2026.12's own camera player does.
- **Screen kept awake in fullscreen** (Screen Wake Lock, where the browser offers it), released on the way out.

## 4.12.4 - 2026-11-29

### Fixes
- Contrast: the panel's cards stand out from the page with a deeper soft shadow (raised cards with a thin edge in a dark theme) and their rows from the cards, as in the other ha-* panels.

## 4.12.3 - 2026-11-28

### Fixes
- The repair for the old **Dashboard** entry of before 4.0 also shows when the Marketplace still keeps this repository as a Dashboard repository with nothing left in `www/community/` (an install that failed, or one uninstalled and installed again, which keeps its category), the case where every update fails with *"The installed content has no home_camera.zip"*. Its text now says to remove the repository under **Add from link → Added from links** and add it again as an **Integration**.

## 4.12.2 - 2026-11-27

### Fixes
- Mini card: back to the compact view when it leaves the page (another view, a conditional card hidden), like the other mini cards.

## 4.12.1 - 2026-11-24

### Maintenance
- The card and the panel are split into ES modules: `src/home-camera-card/` and `src/home-camera-panel/` (entry `index.js` in each), cut at their sections, with the translations in one file per language (`i18n/<lang>.js`). `scripts/build-frontend.mjs` (run by `scripts/build.mjs`) assembles them back, in their original order, into the same `home-camera-card.js` and `home-camera-panel.js` the integration serves; they are no longer committed. The release zip is unchanged.

## 4.12.0 - 2026-11-23

### Features
- Streams of one camera found on its device: Reolink (Clear / Balanced / Fluent), UniFi Protect (High / Medium / Low), ONVIF profiles (mainstream / substream). The most detailed stream is the camera and the lightest its SD stream, in the panel's discovery and in the cards; Reolink's snapshot cameras are left out, and an NVR's channels (names that differ beyond their stream words) stay apart.
- Continuous pan and tilt: Reolink's `ptz_*` buttons move the camera from the press until the release (`ptz_stop`); `ptz: onvif` moves an ONVIF camera with short `onvif.ptz` moves repeated while the arrow is held; EZVIZ's `ptz_*` buttons work as step buttons.
- Preset positions with the arrows: Reolink's `select.*_ptz_preset`, or the new `preset` option.
- Privacy without a switch: a camera that can be turned off (Arlo, Netatmo) is its own privacy control, hidden while off; `privacy` also takes a camera entity.
- README: logos and supported integrations for Reolink, UniFi Protect, ONVIF, EZVIZ, Arlo and Netatmo.

## 4.11.0 - 2026-11-23

### Features
- Frigate events under the grid of both cards: folded into one row (today's count, the last event, its thumbnails) or unfolded into the latest events with a filter by object; a tap plays the event's clip in its camera's tile, **Live** goes back. Options `frigate.events`, `events_expanded`, `events_limit`, `events_labels`.
- Cameras panel: an **Events** tab for every user when it shows Frigate cameras — the day's events as a timeline by hour, filters by camera and object, previous and next day, a player (clip, live, download), and today's count on the tab.
- Frigate's detection and recording switches on the tiles (`frigate.badges`).

### Performance
- Only the clip chosen is downloaded: the newest event, selected when the Events tab opens, waits for its play button; one clip at a time in a card, released when it stops. Thumbnails are signed and loaded only once on screen. Events are asked again every 30 seconds at most and when a motion ends, never while the card is off screen, the page hidden or the Events tab not shown; the timeline's clip pauses and its live stream closes then.

## 4.10.0 - 2026-11-23

### Features
- Frigate: a Frigate camera takes the privacy switch and PTZ buttons of its native camera (Tapo…), found by itself in its area (the only one there, else the one with its name) or set with `controls_from`; its motion badge follows Frigate's motion and occupancy sensors.
- Frigate: SD plays Frigate's go2rtc sub-stream (`frigate.sd_stream`, `{camera}_sub` by default) over WebRTC through the Frigate integration's proxy, on a path signed by Home Assistant; `player: frigate` plays every stream that way, `player: home_assistant` never. A session that brings no picture falls back to Home Assistant's player.
- Frigate: `ptz: frigate` moves an ONVIF camera with `frigate.ptz`, from the press of an arrow to its release.
- Frigate: an **Open in Frigate** button on the tiles of Frigate cameras opens `frigate.url`, or the sidebar panel of a Frigate app (Frigate, Frigate Proxy); `frigate.open_in_frigate: false` hides it.
- Cameras panel: the discovery pairs each Frigate camera with its native camera and lists the Frigate one, the native one or both (`frigate.duplicates`); Frigate's Birdseye view is left out.

## 4.9.4 - 2026-11-22

### Performance
- Card picker: the previews are back (`preview: true`), and light. Each card's preview is drawn only once it scrolls into view of Home Assistant's card picker, which otherwise builds the preview of every card at once: until then it holds Home Assistant's state (no render, no history request, no animation). On a dashboard or in the card editor the card is drawn as before.

## 4.9.3 - 2026-11-22

### Performance
- Card picker: the cards no longer ask Home Assistant for a live preview (`preview: false` in `window.customCards`). The picker drew every card at once (history requests, animations), which made the list slow to open; it now shows each card's description instead.

## 4.9.2 - 2026-11-21

### Fixes
- Panel: the icon of the top bar stays shown on a narrow screen (under 600 px), as on the other panels and the dashboards' illustrated headers.

## 4.9.1 - 2026-11-21

### Fixes
- Panel: the folded top bar keeps the exact room of the top bar and the tabs after a jump down the page (the tabs already stuck at the top), its round buttons keep their icons, and Home Assistant's menu button in it no longer stands in for the panel's own.

## 4.9.0 - 2026-11-21

### Features
- Panel: past 24 px of scroll the top bar folds into one sticky bar, as on the dashboards' illustrated headers (ha-dashboard-header) — the icon, title and line, the tabs as round icon pills with their counts, the status pill and the round buttons; back at the top it unfolds. The content does not move. On a narrow panel the pills get a row of their own under the bar, the status turns to a dot and only the first round button is kept.

## 4.8.3 - 2026-11-20

### Fixes
- The status pill is placed from the card's first frame: it was measured before Home Assistant's `<ha-card>` had laid out its content (0 px wide), so for a frame it showed on the wrong line (under the title, or beside it when it belongs under it), sometimes changing the card's height, before jumping to its place. It is now fitted once the card is drawn.
- Card: a motion or a privacy switch no longer rebuilds the header — its picture, icon and pill are updated in place, so the card keeps its height and the page no longer moves by itself on state updates.
- Cameras panel: it draws its own video wall (`hc-camera-wall`, an element of the card file that is not a dashboard card, with no `<ha-card>` around the grid) instead of embedding `home-camera-card`; same look and behaviour.
- Unloading the integration removes the card it added to every page when the dashboard resources are in YAML mode.

### Maintenance
- Tests: a failing dashboard resource collection, settings without an entry and a card configuration that is not JSON are covered.

## 4.8.2 - 2026-11-19

### Fixes
- Settings → Panel: the top bar option is worded as in the other ha-* panels, **Hide the top bar** with **No**, **For everyone** and **For non-admins** (in this order, in every language); the saved choice is kept.

## 4.8.1 - 2026-11-19

### Fixes
- Cameras tab: the state filter (All, Motion, Private) and the four tiles (motion, live, privacy, offline) over the wall are gone — the top bar already says it; the video wall comes right under the tabs. Cameras still shows how many cameras are in motion.

## 4.8.0 - 2026-11-19

### Features
- **Cameras panel laid out like the ENT ONE panel**: the card's illustrated header is the panel's top bar, across the page — the camera drawn in the panel's state, the title with its status pill, the cameras live and hidden, HD / SD and the integration as round glass buttons (the blue toolbar is gone). The tabs sit under it on the page background, sticky, the active one underlined; Cameras shows how many cameras are in motion. *Top bar hidden* hides this banner, the tabs and the menu button staying.
- **Cameras tab**: a filter by state (All, Motion, Private) and four tiles (motion, live, privacy, offline) over the wall; Motion and Privacy filter the wall.
- **Settings**: its header card keeps the icon, title, pill and counts, without the picture (now in the top bar).
- Card: `show_header: false` (YAML) leaves out the header and keeps the privacy badges — used by the panel.

## 4.7.2 - 2026-11-19

### Fixes
- Top bar hidden (Settings › Panel): the title bar no longer shows for a moment while the panel loads — the choice now comes with the panel's registration, known before its settings arrive.

## 4.7.1 - 2026-11-19

### Fixes
- Top bar hidden (Settings › Panel): only the title bar goes now — the Cameras / Settings tabs stay at the top, on both tabs. The menu button stays where Home Assistant shows it: at the start of the tabs, or as a round button at the bottom left for a user without tabs. The floating cog is gone (the Settings tab is there).

## 4.7.0 - 2026-11-18

### Features
- Cameras panel, redrawn in the charter of the ha-* cards and panels:
  - Cameras tab: the card's illustrated header as a card of its own above the video wall (cameras live and hidden, status pill, HD / SD), the privacy badges as pills under it; a camera in motion has its badge and its tile outlined in amber.
  - Settings tab: a header card with its illustrated banner (a pill says whether the changes are saved, with the cameras shown and found), then lists under uppercase titles — Panel, Cameras found, Cameras shown, Display — with filled, rounded rows and round tinted icons, and a save bar that stays in view.
  - Cameras shown are the panel's own list: drag a camera's handle (or use the arrow keys on it) to reorder, the pencil opens its fields under its row, *Remove from the panel* takes it out.
- Settings › Panel › **Top bar**: shown, hidden for non-admins, or hidden for everyone — the Cameras tab then shows the video wall alone; the menu button stays as a round button at the bottom left (where Home Assistant shows it), and administrators keep a round cog at the bottom right to open Settings (where the bar comes back).
- `layout: wall` on a dashboard gets the same header card instead of the thin status bar; its illustration options are now in the visual editor.

## 4.6.4 - 2026-11-18

### Fixes
- Single camera: its image now fills the card edge to edge — no margin on the sides or at the bottom, and right under the illustrated header's ground strip (full card, and the mini card's expanded view).

## 4.6.3 - 2026-11-18

### Fixes
- Single camera hidden: the illustrated header now runs to the card's bottom edge, with no blank strip under it (full and mini card).

## 4.6.2 - 2026-11-18

### Fixes
- Single camera hidden: nothing shows under the header any more, in the full card (no "Enable the camera to see it here" panel) and in the mini card (no locked thumbnail) — the header's toggle already says Enable.

## 4.6.1 - 2026-11-18

### Fixes
- Illustrated header: `auto` now follows the Home Assistant theme alone — a light theme keeps the day picture after sunset, a dark theme still shows the night one.

## 4.6.0 - 2026-11-17

### Features
- Illustrated header on the cards (full and mini, 90 px): the icon and the title on a wall, a camera drawn on the right over a 10 px parquet strip, in the cards' state — live (red recording light, field of view), motion detected (someone walking in the field of view, framed in amber), privacy (lens shut) or offline (greyed camera, no-signal mark). The header icon's colour follows the same state (accent, amber, grey, red), with or without the illustration. Night picture after sunset (`sun.sun`) or in a dark theme, forced with `illustration_theme: day | night`; `illustration: false` keeps the classic header; animations stop with *reduce motion*. Both options are in the visual editors (not on the video wall).
- Status pill in the header, right after the title and in the icon's colour: Live, Motion detected, Private (every camera hidden) or Unavailable (new `st_private` label in every language); it stays beside the title only while the title stays whole and the pill keeps its whole label (measured by the card in every language, no fixed width threshold), otherwise it goes under a one-line summary, and keeps its dot alone when even that does not fit the banner, and at 200 px or less. The summary keeps the camera counts. The mini card's expand / collapse button is a 24 px frosted disc in the banner's top-right corner.
- **Night picture with the dark theme even while the sun is up**: in `auto`, the banner shows the night picture when the sun is below the horizon or Home Assistant's theme is dark.

## 4.5.1 - 2026-11-14

### Fixes
- The full card's visual editor offers `layout` (card or video wall), which could only be set in YAML; not on the mini card, which ignores it, nor in the Settings tab of the Cameras panel, which always shows the wall. Changing it updates the columns field's default and helper at once.

## 4.5.0 - 2026-11-12

### Features
- `show_title` option (also in the visual editor) hides the card header's title (HD / SD and the summary stay; `show_summary` already hides the summary), for a card placed under a section heading of its own (asked in juju35/ha-vehicle-card#72).

## 4.4.3 - 2026-11-12

### Fixes
- Marketplace updates that failed with "The installed content has no home_camera.zip" (#69): they come from the card still installed as a **Dashboard** entry from before 4.0, which the Marketplace now tries to update with the integration's zip. Home Camera now raises a repair in **Settings → Repairs** while that old entry is there, saying to remove it from the Marketplace and keep the **Integration** one; the repair goes at the next start once it is removed.

## 4.4.2 - 2026-11-12

### Fixes
- Cameras without a live stream (HomeKit cameras, a Tapo in privacy mode…) show in Safari: Home Assistant's player gave them an MJPEG image that Safari left broken, with the spinner turning forever. The card now shows their still, refreshed about every second (the next one asked once the previous one has loaded), in every browser; it stops while the page is hidden or the card off screen.

## 4.4.1 - 2026-11-11

### Improvements
- WebRTC tiles show the camera's last still at once, while the session starts (connection to the camera, then its first keyframe), instead of a black frame.

## 4.4.0 - 2026-11-11

### Improvements
- Lower latency and steadier streams: a camera that offers WebRTC (go2rtc) plays it alone, one RTSP session per camera, instead of Home Assistant's player starting HLS next to it. Cameras that allow few sessions (Tapo…) dropped one, go2rtc kept reconnecting and the player could fall back to HLS, seconds behind. Home Assistant's player stays for the other cameras, for privacy mode (its still) and when a WebRTC session brings no video.

## 4.3.3 - 2026-11-11

### Fixes
- Sound button on cameras whose audio only WebRTC plays (G.711, such as Tapo C2xx cameras), now for good: it shows as soon as Home Assistant says the camera can play WebRTC, whichever player is shown first, instead of waiting for the WebRTC player to be the one shown. Turning the sound on starts a new session, in which the player picks WebRTC with its sound.

## 4.3.2 - 2026-11-11

### Fixes
- Sound on cameras whose audio only WebRTC plays (G.711, such as Tapo C2xx cameras): Home Assistant's WebRTC player drops the sound of a muted session, so their stream always said it had none and the sound button never showed. A WebRTC stream now gets the button, and turning the sound on starts a new session that keeps it.
- A camera switching its stream itself (Tapo Cameras' HD / SD) really plays the new stream: the player is emptied, then given the camera again once it has rendered without it, which is what makes it start a new session.

## 4.3.1 - 2026-11-11

### Fixes
- Tapo Cameras (ha-tapo): pan and tilt, the privacy badge and the HD / SD switch now work when its entities are named in another language than English (`button.salon_gauche` for the move_left button, for instance). The card looks for them by translation key on the camera's device, not only by the end of their entity id, and finds each pan and tilt direction on its own. Its motion badge follows the camera's motion and person detections only (not its vehicle, pet or line-crossing ones).
- Camera discovery fills in the controls found on each camera's device — privacy switch, pan and tilt buttons, motion and person sensors — so a camera added from **Cameras found** (or a new entry) shows them in the editor.

## 4.3.0 - 2026-11-11

### What's new
- **Tapo Cameras (ha-tapo) support**: its single camera entity per camera is found with its privacy switch (`switch.*_privacy_mode`), its PTZ buttons and its detections. The HD / SD switch sets each camera's own **Stream quality** select (`hd` / `sd`) — and the shared `quality_entity` when there is one — and shows what those selects say when there is no `quality_entity`. When a camera's stream changes, its player plays again so it picks the new stream up.
- README: a **Supported integrations** section (Tapo Cameras, Tapo: Cameras Control).

## 4.2.1 - 2026-11-11

### Fixes
- Cameras panel: the column count chosen in Settings is applied. The editor took 2 for the default and dropped it when saved, so the wall fell back to as many columns as fit; on the wall the field now starts empty (as many as fit) and keeps any count chosen, 2 included. A count of 2 saved before this version has to be chosen again.

## 4.2.0 - 2026-11-10

### What's new
- **Video wall in the Cameras panel**: no card around the cameras any more. A thin status bar (cameras live and hidden, privacy badges, HD / SD) sits over a grid edge to edge, with as many columns as the width takes (tiles of at least 360 px, one per row on a phone).
- New card option `layout: wall`, the same look on a dashboard (a panel view, for instance); `columns` still sets the number of columns when given.

## 4.1.0 - 2026-11-10

### What's new
- **Camera discovery**: a new entry starts with every camera of Home Assistant, and the panel's Settings tab lists the cameras it does not show yet (**Add** one, or **Add all**). One entry per camera, not per stream: Tapo's two camera entities (`*_hd_stream` and `*_sd_stream`, no quality selector) count as one camera shown in HD, its SD stream being picked by the HD / SD switch. Cameras are named after their device, sorted by area; disabled and hidden ones are left out.

## 4.0.0 - 2026-11-10

The repository becomes **ha-camera**, a Home Assistant integration (`home_camera`) carrying the cards and a sidebar panel.

### What's new
- **Cameras panel** in the sidebar, open to **every user**, not only administrators: the camera grid full page, as the cameras dashboard showed it, with live streams, privacy badges, HD / SD, PTZ and fullscreen.
- **Settings** tab for administrators: the cameras with the card's visual editor, the sidebar title (empty: *Cameras* in the server's language), and **Copy from a dashboard** to take over an existing camera card. Saved settings reach every open panel at once.
- The integration serves the cards and adds them to the dashboard resources by itself (on every page when the resources are in YAML mode), replacing the resource of the former Marketplace dashboard card.

### Breaking changes
- The Marketplace repository type is now **Integration** (it was **Dashboard**): remove the old entry, add `https://github.com/juju35/ha-camera` as an Integration, restart and add **Home Camera** in **Settings → Devices & services**. Dashboards keep their `custom:home-camera-card` and `custom:home-camera-mini-card` cards unchanged.
- The release ships `home_camera.zip` instead of the card's `.js` files.

### Maintenance
- The card's source moves from `src/` to `custom_components/home_camera/frontend/`; `scripts/build.mjs` builds the card and the panel into `dist/` as the release ships them.
- CI: Hassfest, the integration's pytest suite, Ruff and Vulture join the existing checks; HACS validation as an integration.

## 3.8.1 - 2026-11-09

### Fixes
- Translations: the cards are defined once the page's language file has arrived (at most 1.5 s; Home Assistant builds a card when its element gets defined), so the first render is already translated instead of English then redrawn; until a language file is in, a missing text reads the English one wherever the card has no fallback of its own.

## 3.8.0 - 2026-11-09

### Performance
- **Translations load on demand**: the bundle keeps English only (120 KB → 78 KB) and each other language is its own `home-camera-card.i18n.<lang>.js` file next to it, fetched the first time a card needs it. Home Assistant loads every dashboard resource on every dashboard, so each page used to download and parse all 22 languages to use one. Until a language file has arrived (a few milliseconds), texts fall back to English, and the cards redraw once it is there.

### Maintenance
- Build: `scripts/i18n-split.mjs` splits the built bundle and rebuilds every table from the split files to check them (the build fails on any difference); `src/` keeps every language as before.
- Release: every file of `dist/` is attached. Manual installation copies the translation files too.

## 3.7.1 - 2026-11-08
### Fixes
- On the mini card, a snapshot that fails to load shows the offline look instead of a broken image, until a snapshot loads again.
- On the mini card, a hidden camera's tooltip no longer says a tap shows it: a tap opens the full card.

## 3.7.0 - 2026-11-07
### What's new
- Motion badge: a pulsing amber icon on a camera's image, and on its mini card snapshot, while a motion, occupancy or person sensor of its device is on (`show_motion: false` removes it, a camera's `motion` option picks its sensors).
- The HD / SD switch is a single stop for the Tab key, and the arrow keys move between HD and SD.
- On the mini card, a screen reader says when a snapshot's camera is hidden or offline, not only its name.

### Fixes
- Leaving the card's own fullscreen (iPhone) gives the page back the scrolling it had before, instead of clearing it.

## 3.6.0 - 2026-11-07
### What's new
- New mini card (`custom:home-camera-mini-card`): a snapshot of each camera with its name and status, refreshed every 10 seconds; its detail button or a tap on a snapshot shows the full card, and a click outside brings the compact view back.
- Streams and snapshot refreshes now also stop while the card is scrolled off screen, and resume when it comes back into view.

## 3.5.10 - 2026-11-04

### Documentation
- README: images and links use absolute URLs, so the screenshots, icons, badges and links display in HACS (relative paths broke there).
- README: screenshots get a display size, so cards no longer show oversized in HACS and on GitHub.

## 3.5.9 - 2026-11-04
### Fixes
- In fullscreen, a camera without pan & tilt no longer shows an empty round pad in the bottom right corner.

## 3.5.8 - 2026-11-04
### What's new
- Added Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek translations: the card and its visual editor (including the language selector).

## 3.5.7 - 2026-11-01
### Fixes
- Serbian: the header now counts 2 to 4 cameras correctly ("Kamere uživo: 3 · Skrivene: 2" instead of "3 kamera uživo · 2 skrivenih").
- A camera whose privacy switch (or power switch) is unavailable, for example a camera gone offline, no longer shows a "visible, tap to hide it" badge that spins for 15 seconds when tapped: the badge is greyed out, says the switch is unavailable, and ignores taps until the switch is back.
- On a narrow card (half the width of a Sections view, or a narrow column), the title keeps a few letters instead of disappearing, the HD / SD switch moves under it instead of being cut off, and long badge names end with an ellipsis instead of running out of the card.
- Toggling HD / SD or a privacy badge with the keyboard no longer scrolls the page back to the card when Home Assistant updates it: the focus returns to the control without moving the page.
- In a container that sizes itself to its content (a custom layout card, an `auto` grid column), the card no longer folds to a thin strip: its images keep a usable width.
- Two cards side by side in a custom layout (for example a layout card with two equal columns) now each keep to their half, even with a long title, a single camera's long name or its privacy badge: the text ends with an ellipsis instead of pushing the card out of its column.

## 3.5.6 - 2026-11-01
### What's new
- Added Italian, Dutch, European Portuguese and Polish translations: the card and its visual editor (including the language selector). Brazilian Portuguese (`pt-BR`) falls back to European Portuguese.

## 3.5.5 - 2026-11-01
### What's new
- Serbian translations, in Cyrillic (`sr`) and Latin (`sr-Latn`) script: the card and its visual editor (including the language selector). Serbian translations by @cpmarexel2f (#28).

### Fixes
- Language detection now uses the full language tag when the card has it (`sr-Latn`), then the part before the dash (`fr-FR` gives French), then English, in both the card and the visual editor.

## 3.5.4 - 2026-11-01
### Fixes
- The green "hidden" badges, and the lock of a single hidden camera, are easier to read in the light theme: their text and icon now use a deeper green (a lighter one in the dark theme), while the badge keeps its green tint.

## 3.5.3 - 2026-10-29
### Fixes
- An entry without a camera entity (for example a mistyped `entity_id:` key) no longer counts as a camera: with one real camera left, its image says "Live" like the title already showed, and once it is hidden the panel says "Enable the camera to see it here" instead of pointing to badges that are not shown. A card whose entries have no camera at all shows "No camera configured".

## 3.5.2 - 2026-10-29
### Fixes
- A camera with both a privacy switch and a `power` switch can be turned back on from the card again: while its power is off, the badge (and the single-camera toggle) switches the power on instead of the privacy switch, which could not bring the camera back and is usually unavailable with the power cut.

## 3.5.1 - 2026-10-29
### Fixes
- The dashboard no longer stays unscrollable when a camera shown in the card's own fullscreen (iPhone) is hidden from elsewhere, or when the card's configuration changes.
- A held pan & tilt arrow no longer keeps turning the camera when the arrows are redrawn under the finger (the stream reports its sound, fullscreen changes) or the tile goes away.
- Camera streams that failed to load are retried on the next Home Assistant update, instead of spinning until the grid changes.
- A refused privacy toggle (non-admin user, removed entity) stops the badge spinner at once instead of after 15 s; refused pan & tilt and HD / SD calls no longer raise errors in the console.
- German: "Badge" instead of "Abzeichen", and "Nach links / rechts / oben / unten" for the pan & tilt arrows.
- The visual editor follows the page language when Home Assistant does not give one, like the card.

### Maintenance
- CI: fork-safe checkout in the Screenshots workflow, time-boxed and retried Chromium system deps in Validate and Release (failing explicitly after three attempts), browser tests run before a release, Playwright floor aligned with the lockfile. After pushing refreshed screenshots onto a pull request, the Screenshots workflow re-runs Lint, Validate and HACS on that commit (via `workflow_dispatch`, since a `GITHUB_TOKEN` push does not trigger them).

## 3.5.0 - 2026-10-28
### What's new
- German and Spanish translations: the card and its visual editor (including the language selector) now support `de` and `es`, alongside English and French.

## 3.4.1 - 2026-10-28
### Fixes
- Camera streams no longer stay blank for the rest of the session when Home Assistant's player fails to load: loading now gives up after 15 s (or at once when the card helpers are missing) and is retried on the next render.
- *Details* opens the main camera's dialog while in SD, instead of the `*_sd_stream` entity's.
- The keyboard focus stays on the HD / SD switch or the privacy badge that held it when the header re-renders.
- The card's own fullscreen (iPhone) locks the page scroll behind the tile and releases it on exit.
- Fewer updates: the tiles are no longer synced twice after a grid re-render, and cameras without PTZ skip the pan & tilt sync.

### Maintenance
- README: live and loading animation GIFs, Lint badge, duplicated screenshot table removed, current HACS custom-repository wording, note that the visual editor's Cameras form needs a recent Home Assistant (older versions fall back to YAML for that list).
- CI: hardened apt handling in the Screenshots workflow, screenshot commits guarded against forks and manual runs, release gated on build and tests, unused ruff tooling removed, Dependabot covers npm devDependencies.

## 3.4.0 - 2026-10-26
### Fixes
- Privacy badge timers are now cleared when the card is removed from the DOM. Toggling a privacy badge arms a 15 s timer (`HC_PENDING_MS`) that calls `_update()` if the switch does not answer; this timer was never cancelled in `disconnectedCallback`. If the card left the DOM (view change, dashboard edit) while a switch was still pending, the timer survived and fired `_update()` on a detached element. `disconnectedCallback` now cancels these timers and clears `_pending`, as it already does for PTZ repeat and fullscreen.

## 3.3.0
### Changes
- Header icon: a round badge drawn like the other ha-* cards (16 % tint of its colour, icon centred at 24 px).
- Header spacing like the other cards: the camera badges and the camera view start 8 px under the header (were 10 px and 12 px). With a single camera, the header icon and the toggle sit 12 px from the top of the card instead of being pushed down by the HD / SD switch under the title.
- Green badges and the single camera's green toggle use the shared 16 % tint, 24 % on hover.
- Buttons and arrows on the images: when on (pan & tilt open, sound on) or pressed, they keep the smoked glass and show their icon in the accent colour with a faint accent ring, instead of a solid accent fill.

### Maintenance
- Screenshots: 16 px frame on the theme background, shared theme tokens and card border, 460 px card (the fullscreen view stays a 1280 × 720 screen, now framed too), page errors logged. Nothing changes for users.

## 3.2.1

### Fixes
- Single camera: its round toggle uses the same marks as the badges of a multi-camera card, the red live dot on a neutral background while the camera films and the green lock while it is hidden (it showed a red open-lock eye while filming).

## 3.2.0

Visual pass: the same card, nicer to look at.

### Changes
- **HD / SD switch**: both options shown in the header, the current one raised; a tap picks the one you tap.
- **Badges**: a red live dot while the camera films, green with a lock while it is hidden (was: an eye icon on every badge).
- **Images**: each name sits in a glass pill with a softly blinking live dot, instead of a dark band over the bottom of the picture; a single camera's pill just says *Live*, its name being the title. Rounder corners, a hairline edge so dark scenes stay framed on a dark card, wider gaps.
- **Buttons and arrows** on the images are smoked glass with a thin outline, and give under the finger.
- **Pan & tilt pad**: the four arrows gather in a round pad around a centre dot, in the bottom right corner, instead of sitting at the four edges of the image. Lightly tinted and not blurred, so the image stays visible through it. Sized to the tile in the grid (never under 84 px on touch screens), larger in fullscreen, where it sits within thumb reach on a phone and keeps the arrows close together on a large screen. Larger buttons and name in fullscreen.
- **Unavailable** cameras show a softer placeholder; the loading spinner is finer.
- **Every camera hidden**: a panel where the grid would be says how to bring one back; the HD / SD switch hides.
- Blinking and spinning stop when the system asks for reduced motion.
- Screenshots: mock rooms instead of flat colours, plus single-camera, every-camera-hidden and fullscreen views.

## 3.1.0

Ergonomics pass: quicker to read, quicker to act on.

### What's new
- **Tap a camera to put it fullscreen**, with its pan & tilt arrows always shown (larger) when the camera has some, and its sound and exit buttons; tap again, the exit button or Escape to come back. On iPhone, where pages cannot go fullscreen, the card covers the screen itself, arrows included.
- The camera dialog moves to a *Details* button on each tile.
- **Pan & tilt**: hold an arrow to keep moving; arrow keys move the camera while its arrows are shown; the pressed arrow lights up.
- A spinner shows on each tile until its first frame arrives.
- The sound button only shows on streams that carry sound.
- Privacy badges and the single-camera toggle spin until the switch answers, and ignore taps meanwhile (no more double toggles).

### Changes
- Mouse: the tile buttons show on hover, so the images stay clear. Touch: they stay shown, and buttons and arrows are larger.
- Header icon and single-camera toggle are 40 px, like the other cards; more room between the summary and the badges.

## 3.0.0

Advanced Camera Card is no longer used: the card plays the cameras itself with Home Assistant's own player.

### Breaking changes
- `camera_card` is gone (it passed options to Advanced Camera Card) and is now ignored; the clips and snapshots menu goes with it.

### What's new
- Every tile plays with Home Assistant's camera player: WebRTC through go2rtc when available, else HLS or MJPEG, as in the built-in cards. Nothing else to install.
- Tap a camera to open Home Assistant's camera dialog; a fullscreen button on each tile.
- Sound button on each tile, for one camera at a time; the grid starts muted.
- PTZ: a button on the tile shows four arrows over the image; arrows whose button is unavailable are greyed out. A tap on the image closes them.
- Unavailable cameras show *Unavailable* in their tile.
- `aspect_ratio` option (default `16:9`), also in the visual editor.

### Changes
- Hiding or showing a camera, or switching HD / SD, no longer reloads the streams of the other cameras.
- Streams stop while the page is hidden (other tab, phone locked) and resume when it comes back.
- Accessibility: each tile is a labelled group, and the image is its own *Open* button instead of a button wrapping the others.

### Maintenance
- Browser tests (`npm run test:browser`) run the built card in Chromium in CI. Nothing changes for users.

## 2.1.1

### Fixes
- A card shown again (e.g. back on its dashboard view) picks up the HD / SD choice made on another card in the meantime.

### Maintenance
- Screenshot script renders each capture in a fresh page; duplication checks no longer scan the tests. Nothing changes for users.

## 2.1.0

### Fixes
- Keyboard: Enter / Space reach the buttons of the embedded camera card again (menu, fullscreen, PTZ) instead of being swallowed by the card.
- Without `quality_entity`, the HD / SD choice made on the card is shared by every camera card of the page and by other browser tabs.
- Lighter updates: the privacy switch and PTZ buttons are no longer looked up in the whole entity registry on every Home Assistant update.

### Maintenance
- CI hardening: actions pinned by commit SHA, read-only workflow token, monthly Dependabot updates, duplication findings annotated in pull requests.
- Unit tests (`npm test`) run in CI. Nothing changes for users.

## 2.0.0

No change since 1.2.1: this version groups the 1.x changes to the single-camera layout.

### Changes
- Single camera: its name is the card title, unless `title` is set.
- Single camera: a round icon button on the right of the header disables or enables it (*Disable* / *Enable* as tooltip); the HD / SD badge moves under the title.
- Single camera: no summary line while it films; *Camera disabled* while it is hidden.
- Single camera: it takes the full width; the grid never has more columns than cameras shown.

## 1.2.1

### Changes
- The single camera's toggle is a round icon button the size of the header icon, without text (*Disable* / *Enable* stays as its tooltip), centred on the right of the header.

## 1.2.0

### Changes
- With a single camera, its **Disable** / **Enable** toggle takes the right of the title, and the HD / SD badge moves under the title (hidden while the camera is disabled, where *Camera disabled* shows instead).

### Fixes
- The grid never has more columns than cameras shown: a single visible camera takes the full width instead of half of it.

## 1.1.2

### Changes
- With a single camera, no summary line while it films ("1 camera live" is gone); *Camera disabled* still shows while it is hidden.

## 1.1.1

### Fixes
- With a single camera, the summary reads **Camera disabled** (*Caméra désactivée*) while it is hidden, instead of "All cameras are hidden".

## 1.1.0

### Changes
- With a single camera, its name is the card title (unless `title` is set) and its privacy badge reads **Disable** while it films and **Enable** while it is hidden (*Désactiver* / *Activer* in French).

## 1.0.0

First public release.

### What's new
- Camera card: every home camera in one grid, with the number of cameras live and hidden in the header.
- One privacy badge per camera; tap to toggle its privacy switch or its smart plug. Hidden cameras leave the grid.
- HD / SD switch, from an `input_select` shared by every dashboard or from the card itself.
- Live grid, clips, snapshots, PTZ and fullscreen through Advanced Camera Card, with `camera_card` to set any of its options; Home Assistant's own camera cards when it is not installed.
- Automatic discovery on the camera's device: privacy switch, PTZ buttons and SD stream (Tapo naming).
- Visual editor in the dashboard UI, labels in English and French.
- Light and dark theme compatible, installable via HACS.
