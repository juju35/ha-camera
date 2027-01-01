"""Setup, config flow, the panel open to every user, the card resource and the panel's WebSocket commands."""

import json
import shutil
from pathlib import Path
from unittest.mock import patch

import pytest
import voluptuous as vol
from homeassistant.components.frontend import DATA_PANELS, async_register_built_in_panel
from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.home_camera.const import (
    CARD_URL,
    DEFAULTS,
    DOMAIN,
    ISSUE_LEGACY_DASHBOARD,
    PANEL_PATH,
    PANEL_URL,
    SIGNAL_UPDATED,
    VERSION,
)

CARD = {"quality_entity": "input_select.camera_quality", "cameras": ["camera.living_room", {"camera": "camera.garden"}]}


@pytest.fixture
def entry(hass):
    entry = MockConfigEntry(domain=DOMAIN, title="Home Camera", data={}, options={"card": CARD, "title": ""})
    entry.add_to_hass(hass)
    return entry


async def _setup(hass, entry):
    assert await async_setup_component(hass, "lovelace", {})
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


async def _ws(hass, client, payload):
    await client.send_json_auto_id(payload)
    return await client.receive_json()


async def test_config_flow_single_entry(hass):
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["options"] == DEFAULTS
    again = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert again["type"] is FlowResultType.ABORT
    assert again["reason"] == "single_instance_allowed"


async def test_panel_for_every_user_and_files_served(hass, entry, hass_client):
    await _setup(hass, entry)
    assert entry.state is ConfigEntryState.LOADED
    panel = hass.data[DATA_PANELS][PANEL_PATH]
    assert not panel.require_admin
    assert panel.sidebar_icon == "mdi:cctv"
    assert panel.sidebar_title == "Cameras"
    custom = panel.config["_panel_custom"]
    assert custom["name"] == "home-camera-panel"
    assert custom["module_url"] == f"{PANEL_URL}?v={VERSION}"
    assert panel.config["card_url"] == f"{CARD_URL}?v={VERSION}"
    assert panel.config["hide_toolbar"] == "never"
    client = await hass_client()
    for url, marker in (
        (PANEL_URL, f"HOME_CAMERA_PANEL_VERSION = '{VERSION}'"),
        (CARD_URL, f"HOME_CAMERA_CARD_VERSION = '{VERSION}'"),
    ):
        resp = await client.get(url)
        assert resp.status == 200
        assert marker in await resp.text()


async def test_sidebar_title_in_the_server_language(hass, entry):
    hass.config.language = "fr"
    await _setup(hass, entry)
    assert hass.data[DATA_PANELS][PANEL_PATH].sidebar_title == "Caméras"


async def test_unload_removes_panel(hass, entry):
    await _setup(hass, entry)
    await hass.config_entries.async_unload(entry.entry_id)
    assert PANEL_PATH not in hass.data[DATA_PANELS]
    await hass.config_entries.async_setup(entry.entry_id)
    assert PANEL_PATH in hass.data[DATA_PANELS]


async def test_cards_without_the_panel(hass, hass_ws_client, caplog):
    """The panel turned off when adding the integration, then on and off again in its options."""
    assert await async_setup_component(hass, "lovelace", {})
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(flow["flow_id"], {"show_panel": False})
    await hass.async_block_till_done()
    entry = result["result"]
    assert entry.state is ConfigEntryState.LOADED
    assert PANEL_PATH not in hass.data.get(DATA_PANELS, {})
    # The cards are there
    resources = hass.data["lovelace"].resources
    assert [item["url"] for item in resources.async_items()] == [f"{CARD_URL}?v={VERSION}"]
    # A new title does not bring the panel back
    client = await hass_ws_client(hass)
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "title": "Surveillance"})
    assert msg["success"]
    await hass.async_block_till_done()
    assert PANEL_PATH not in hass.data.get(DATA_PANELS, {})

    for shown in (True, False):
        flow = await hass.config_entries.options.async_init(entry.entry_id)
        assert flow["type"] is FlowResultType.FORM
        assert flow["data_schema"]({}) == {"show_panel": not shown}
        await hass.config_entries.options.async_configure(flow["flow_id"], {"show_panel": shown})
        await hass.async_block_till_done()
        assert (PANEL_PATH in hass.data[DATA_PANELS]) is shown
        # The panel's own settings are kept
        assert entry.options["title"] == "Surveillance"
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert "unknown panel" not in caplog.text


async def test_panel_kept_for_entries_older_than_the_option(hass, entry):
    assert "show_panel" not in entry.options
    await _setup(hass, entry)
    assert PANEL_PATH in hass.data[DATA_PANELS]
    flow = await hass.config_entries.options.async_init(entry.entry_id)
    assert flow["data_schema"]({}) == {"show_panel": True}


async def test_the_panel_of_someone_else_is_left_alone(hass, entry):
    """The address is taken: the setup fails, at every reload, and never removes the other panel."""
    async_register_built_in_panel(hass, "iframe", "Other", "mdi:web", frontend_url_path=PANEL_PATH)
    await _setup(hass, entry)
    assert entry.state is ConfigEntryState.SETUP_ERROR
    await hass.config_entries.async_reload(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_ERROR
    await hass.config_entries.async_remove(entry.entry_id)
    assert hass.data[DATA_PANELS][PANEL_PATH].sidebar_title == "Other"


async def test_card_resource_replaces_the_marketplace_dashboard_card(hass, entry):
    assert await async_setup_component(hass, "lovelace", {})
    resources = hass.data["lovelace"].resources
    await resources.async_get_info()
    await resources.async_create_item(
        {"res_type": "module", "url": "/hacsfiles/ha-home-camera-card/home-camera-card.js?hacstag=1"}
    )
    await resources.async_create_item({"res_type": "module", "url": "/local/other-card.js"})
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    urls = sorted(item["url"] for item in resources.async_items())
    assert urls == sorted([f"{CARD_URL}?v={VERSION}", "/local/other-card.js"])
    # Removed with the entry
    await hass.config_entries.async_remove(entry.entry_id)
    assert [item["url"] for item in resources.async_items()] == ["/local/other-card.js"]


async def test_yaml_dashboards_load_the_card_on_every_page(hass, entry, stub_frontend):
    assert await async_setup_component(hass, "lovelace", {"lovelace": {"resource_mode": "yaml"}})
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    stub_frontend.assert_called_once_with(hass, f"{CARD_URL}?v={VERSION}")
    # Unloaded: the card is no longer added to every page.
    with patch("custom_components.home_camera.remove_extra_js_url") as remove_js:
        await hass.config_entries.async_unload(entry.entry_id)
        await hass.async_block_till_done()
    remove_js.assert_called_once_with(hass, f"{CARD_URL}?v={VERSION}")


async def test_every_user_reads_the_settings_and_follows_their_changes(hass, entry, hass_ws_client, hass_admin_user):
    await _setup(hass, entry)
    hass_admin_user.groups = []  # an ordinary user
    client = await hass_ws_client(hass)
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/subscribe"})
    assert msg["success"]
    event = await client.receive_json()
    assert event["event"] == {
        "configured": True,
        "card": CARD,
        "title": "",
        "hide_toolbar": "never",
        "phone_header": "normal",
        "recordings_admin_only": False,
        "sidebar_title": "Cameras",
        "default_title": "Cameras",
    }
    # Saved by an administrator: pushed to the subscribed panel
    hass.config_entries.async_update_entry(entry, options={"card": {"cameras": ["camera.door"]}, "title": ""})
    async_dispatcher_send(hass, SIGNAL_UPDATED)
    event = await client.receive_json()
    assert event["event"]["card"] == {"cameras": ["camera.door"]}


async def test_only_administrators_save(hass, entry, hass_ws_client, hass_admin_user):
    await _setup(hass, entry)
    hass_admin_user.groups = []
    client = await hass_ws_client(hass)
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "title": "Surveillance"})
    assert not msg["success"]
    assert msg["error"]["code"] == "unauthorized"
    assert entry.options["title"] == ""


async def test_save_card_and_title(hass, entry, hass_ws_client):
    await _setup(hass, entry)
    client = await hass_ws_client(hass)
    sub = await _ws(hass, client, {"type": f"{DOMAIN}/subscribe"})
    await client.receive_json()  # the settings at once
    card = {"type": "custom:home-camera-card", "columns": 3, "cameras": [{"camera": "camera.garden", "name": "Garden"}]}
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "card": card, "title": "  Surveillance "})
    # The subscription's event may arrive before the result
    replies = [msg, await client.receive_json()]
    result = next(r for r in replies if r.get("type") == "result")
    event = next(r for r in replies if r.get("type") == "event")
    assert result["success"]
    assert event["id"] == sub["id"]
    assert result["result"]["card"] == {"columns": 3, "cameras": [{"camera": "camera.garden", "name": "Garden"}]}
    assert result["result"]["sidebar_title"] == "Surveillance"
    assert entry.options == {**DEFAULTS, "card": result["result"]["card"], "title": "Surveillance"}
    assert result["result"]["hide_toolbar"] == "never"
    # The sidebar follows the new title
    assert hass.data[DATA_PANELS][PANEL_PATH].sidebar_title == "Surveillance"
    # Back to the default
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "title": ""})
    await client.receive_json()
    assert hass.data[DATA_PANELS][PANEL_PATH].sidebar_title == "Cameras"


async def test_save_hide_toolbar(hass, entry, hass_ws_client):
    await _setup(hass, entry)
    client = await hass_ws_client(hass)
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "hide_toolbar": "users"})
    assert msg["success"]
    assert msg["result"]["hide_toolbar"] == "users"
    assert entry.options["hide_toolbar"] == "users"
    # In the panel's registration too, read before its settings arrive
    assert hass.data[DATA_PANELS][PANEL_PATH].config["hide_toolbar"] == "users"
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "phone_header": "tall"})
    assert msg["result"]["phone_header"] == "tall"
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "hide_toolbar": "sometimes"})
    assert not msg["success"]
    assert entry.options["hide_toolbar"] == "users"


async def test_recordings_for_administrators_only(hass, entry, hass_ws_client, hass_admin_user):
    await _setup(hass, entry)
    client = await hass_ws_client(hass)
    ask = {"type": f"{DOMAIN}/recordings_allowed"}
    groups = hass_admin_user.groups
    hass_admin_user.groups = []
    assert (await _ws(hass, client, ask))["result"] == {"allowed": True}
    hass_admin_user.groups = groups
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "recordings_admin_only": True})
    assert msg["result"]["recordings_admin_only"] is True
    assert (await _ws(hass, client, ask))["result"] == {"allowed": True}
    hass_admin_user.groups = []
    assert (await _ws(hass, client, ask))["result"] == {"allowed": False}


@pytest.mark.parametrize(
    "card",
    [
        ["camera.garden"],
        {"cameras": "camera.garden"},
        {"cameras": ["light.kitchen"]},
        {"cameras": [{"name": "No camera"}]},
        {"cameras": ["camera.x"] * 65},
        {"cameras": [], "notes": "x" * 40_000},
    ],
)
async def test_invalid_cards_are_refused(hass, entry, hass_ws_client, card):
    await _setup(hass, entry)
    client = await hass_ws_client(hass)
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "card": card})
    assert not msg["success"]
    assert msg["error"]["code"] == "invalid_format"
    assert entry.options["card"] == CARD


@pytest.mark.parametrize("folder", ["ha-home-camera-card", "ha-camera"])
async def test_repair_while_the_old_dashboard_entry_is_installed(hass, entry, folder):
    plugin = Path(hass.config.path("www", "community", folder))
    await hass.async_add_executor_job(lambda: plugin.mkdir(parents=True))
    await hass.async_add_executor_job((plugin / "home-camera-card.js.gz").write_bytes, b"")
    await _setup(hass, entry)
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_DASHBOARD) is not None
    # Removed from the Marketplace: the repair goes at the next start
    await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_add_executor_job(shutil.rmtree, plugin)
    await hass.config_entries.async_setup(entry.entry_id)
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_DASHBOARD) is None


def _marketplace_store(hass, records):
    store = Path(hass.config.path(".storage", "marketplace.repositories"))
    store.parent.mkdir(parents=True, exist_ok=True)
    store.write_text(json.dumps({"version": 1, "minor_version": 1, "key": "marketplace.repositories", "data": records}))
    return store


@pytest.mark.parametrize(
    ("key", "name"),
    [("1430837094", "juju35/ha-camera"), ("1430837094", "juju35/ha-home-camera-card"), ("1", "Juju35/HA-Camera")],
)
async def test_repair_while_the_marketplace_keeps_a_dashboard_record(hass, entry, key, name):
    # Nothing in www/community/ (the plugin install failed, or it was uninstalled and added again): the record says it
    records = {key: {"full_name": name, "category": "plugin", "installed": False}}
    store = await hass.async_add_executor_job(_marketplace_store, hass, records)
    await _setup(hass, entry)
    issue = ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_DASHBOARD)
    assert issue is not None
    assert issue.translation_placeholders == {"url": "https://github.com/juju35/ha-camera"}
    # Removed under Added from links and added again as an integration: the repair goes at the next start
    await hass.config_entries.async_unload(entry.entry_id)
    records[key]["category"] = "integration"
    await hass.async_add_executor_job(store.write_text, json.dumps({"version": 1, "data": records}))
    await hass.config_entries.async_setup(entry.entry_id)
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_DASHBOARD) is None


@pytest.mark.parametrize(
    "content",
    [
        json.dumps({"data": {"1430837094": {"full_name": "juju35/ha-camera", "category": "integration"}}}),
        json.dumps({"data": {"42": {"full_name": "someone/ha-camera", "category": "plugin"}}}),
        json.dumps({"data": ["not", "a", "dict"]}),
        "not json",
    ],
)
async def test_no_repair_from_other_marketplace_records(hass, entry, content):
    store = Path(hass.config.path(".storage", "marketplace.repositories"))
    await hass.async_add_executor_job(lambda: store.parent.mkdir(parents=True, exist_ok=True))
    await hass.async_add_executor_job(store.write_text, content)
    await _setup(hass, entry)
    assert ir.async_get(hass).async_get_issue(DOMAIN, ISSUE_LEGACY_DASHBOARD) is None


async def test_no_repair_without_the_old_dashboard_entry(hass, entry):
    await _setup(hass, entry)
    assert not [i for i in ir.async_get(hass).issues.values() if i.domain == DOMAIN]


async def test_a_failing_resource_collection_falls_back_to_every_page(hass, entry, stub_frontend):
    """The dashboard resources cannot be written: the integration still loads, the card on every page instead."""
    assert await async_setup_component(hass, "lovelace", {})
    with patch.object(type(hass.data["lovelace"].resources), "async_create_item", side_effect=RuntimeError("boom")):
        await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.LOADED
    stub_frontend.assert_called_once_with(hass, f"{CARD_URL}?v={VERSION}")


async def test_settings_without_an_entry_and_a_card_that_is_not_json(hass, entry, hass_ws_client):
    from custom_components.home_camera.panel import validate_card

    await _setup(hass, entry)
    client = await hass_ws_client(hass)
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    msg = await _ws(hass, client, {"type": f"{DOMAIN}/update_settings", "title": "Surveillance"})
    assert not msg["success"] and msg["error"]["code"] == "not_found"
    with pytest.raises(vol.Invalid):
        validate_card({"cameras": [], "x": {1, 2}})


async def test_cards_only_lists_no_camera(hass, hass_ws_client):
    """Without the panel, the cameras found are neither stored nor sent; the panel turned on later starts with them."""
    hass.states.async_set("camera.garden", "idle", {"friendly_name": "Garden"})
    assert await async_setup_component(hass, "lovelace", {})
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(flow["flow_id"], {"show_panel": False})
    await hass.async_block_till_done()
    entry = result["result"]
    assert entry.options["card"] == {"cameras": []}
    assert "garden" not in str(entry.as_dict())
    client = await hass_ws_client(hass)
    await _ws(hass, client, {"type": f"{DOMAIN}/subscribe"})
    assert (await client.receive_json())["event"]["card"] == {"cameras": []}

    async def _show(shown):
        flow = await hass.config_entries.options.async_init(entry.entry_id)
        await hass.config_entries.options.async_configure(flow["flow_id"], {"show_panel": shown})
        await hass.async_block_till_done()

    await _show(True)
    assert "camera.garden" in str(entry.options["card"]["cameras"])
    # Hidden again: kept for later, not sent any more
    await _show(False)
    assert "camera.garden" in str(entry.options["card"]["cameras"])
    other = await hass_ws_client(hass)
    await _ws(hass, other, {"type": f"{DOMAIN}/subscribe"})
    assert (await other.receive_json())["event"]["card"]["cameras"] == []
    # The cameras chosen in the panel are not found again
    chosen = {**entry.options, "card": {"cameras": ["camera.chosen"]}}
    hass.config_entries.async_update_entry(entry, options=chosen)
    await _show(True)
    assert entry.options["card"]["cameras"] == ["camera.chosen"]
