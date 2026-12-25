// Entry point: the modules in their original order. scripts/build-frontend.mjs (scripts/bundle.mjs) concatenates them
// in this order into the single classic script the integration serves.
import "./card-picker.js";
import "./version.js";
import "./i18n/hci18n.js";
import "./i18n-helpers.js";
import "./entity-discovery.js";
import "./snapshot-helpers.js";
import "./frigate.js";
import "./frigate-events.js";
import "./recordings-source.js";
import "./recordings.js";
import "./recordings-all.js";
import "./scene-kind.js";
import "./scene-kit.js";
import "./scene-furniture.js";
import "./scene-visitors.js";
import "./scene-cameras.js";
import "./scenes.js";
import "./illustrated-header.js";
import "./tile-idle.js";
import "./tile-zoom.js";
import "./card.js";
import "./editor.js";
import "./mini-helpers.js";
import "./player-popup.js";
import "./mini-card.js";
import "./frigate-timeline.js";
