"""Config flow: one entry, with or without the panel. The panel starts with every camera found (its Settings edit them);
without it, for the cards alone, no camera is listed nor stored.

The options only say whether the panel is in the sidebar: everything else is set in the panel itself.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import HomeAssistant, callback

from .const import CONF_CARD, CONF_SHOW_PANEL, DEFAULTS, DOMAIN
from .discovery import card_entries, discover
from .panel import settings


def _schema(show_panel: bool) -> vol.Schema:
    return vol.Schema({vol.Required(CONF_SHOW_PANEL, default=show_panel): bool})


def _with_cameras(hass: HomeAssistant, options: dict[str, Any]) -> dict[str, Any]:
    """The options, with the cameras found when the panel is shown and has none yet."""
    card = options[CONF_CARD]
    if not options[CONF_SHOW_PANEL] or card.get("cameras"):
        return options
    return {**options, CONF_CARD: {**card, "cameras": card_entries(discover(hass))}}


class HomeCameraConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add the Cameras panel and the cards."""

    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return HomeCameraOptionsFlow()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is None:
            return self.async_show_form(step_id="user", data_schema=_schema(DEFAULTS[CONF_SHOW_PANEL]))
        return self.async_create_entry(
            title="Home Camera", data={}, options=_with_cameras(self.hass, {**DEFAULTS, **user_input})
        )


class HomeCameraOptionsFlow(OptionsFlow):
    """Show or hide the panel; applied at once by the entry's update listener."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        current = settings(self.config_entry)
        if user_input is None:
            return self.async_show_form(step_id="init", data_schema=_schema(current[CONF_SHOW_PANEL]))
        return self.async_create_entry(data=_with_cameras(self.hass, {**current, **user_input}))
