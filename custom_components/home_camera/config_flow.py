"""Config flow: one entry, with or without the panel. The panel starts with every camera found (its Settings edit them).

The options only say whether the panel is in the sidebar: everything else is set in the panel itself.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback

from .const import CONF_CARD, CONF_SHOW_PANEL, DEFAULTS, DOMAIN
from .discovery import card_entries, discover
from .panel import settings


def _schema(show_panel: bool) -> vol.Schema:
    return vol.Schema({vol.Required(CONF_SHOW_PANEL, default=show_panel): bool})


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
        card = {**DEFAULTS[CONF_CARD], "cameras": card_entries(discover(self.hass))}
        return self.async_create_entry(
            title="Home Camera", data={}, options={**DEFAULTS, CONF_CARD: card, **user_input}
        )


class HomeCameraOptionsFlow(OptionsFlow):
    """Show or hide the panel; applied at once by the entry's update listener."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        current = settings(self.config_entry)
        if user_input is None:
            return self.async_show_form(step_id="init", data_schema=_schema(current[CONF_SHOW_PANEL]))
        return self.async_create_entry(data={**current, **user_input})
