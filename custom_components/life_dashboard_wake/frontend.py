"""Serve the card and load it on every dashboard.

The card ships inside the integration, so there is nothing to install or to add as a
resource. Its URL carries the version of the integration and a fingerprint of the file,
so a browser never keeps an old card after an update. An installation without the file
simply has no card; nothing else depends on it.
"""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from .const import CARD_FILENAME, CARD_URL, DOMAIN

_LOGGER = logging.getLogger(__name__)

CARD_PATH = Path(__file__).parent / "www" / CARD_FILENAME


def _fingerprint(path: Path) -> str | None:
    """A short hash of the card, or None when there is no card."""
    try:
        return hashlib.sha256(path.read_bytes()).hexdigest()[:8]
    except OSError:
        return None


async def async_register_card(hass: HomeAssistant) -> str | None:
    """Make the card available. Returns the URL it is loaded from, or None without one."""
    path = CARD_PATH
    fingerprint = await hass.async_add_executor_job(_fingerprint, path)
    if fingerprint is None:
        _LOGGER.debug("No card at %s; the integration runs without it", path)
        return None
    if hass.http is None:
        return None
    await hass.http.async_register_static_paths([StaticPathConfig(CARD_URL, str(path), True)])
    integration = await async_get_integration(hass, DOMAIN)
    url = f"{CARD_URL}?v={integration.version}-{fingerprint}"
    if "frontend" not in hass.config.components:
        _LOGGER.debug("The frontend is not loaded; the card is served but not loaded")
        return url
    # Imported here: the frontend is an after_dependency and may be absent.
    from homeassistant.components.frontend import add_extra_js_url

    add_extra_js_url(hass, url)
    return url
