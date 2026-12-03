"""The brand images Home Assistant shows for the integration.

Home Assistant serves a custom integration's own icon and logo from a `brand` folder next to
the manifest, and reads only the eight names in ALLOWED_IMAGES of its brands integration. The
icon is square, 256 px with a 512 px @2x version; the logo here is the same picture.
"""

from __future__ import annotations

import struct
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent
BRAND = ROOT / "custom_components" / "life_dashboard_wake" / "brand"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


def _size(path: Path) -> tuple[int, int]:
    """Width and height from the IHDR chunk, which always comes first in a PNG."""
    head = path.read_bytes()[:24]
    assert head[:8] == PNG_SIGNATURE, f"{path.name} is not a PNG"
    assert head[12:16] == b"IHDR"
    return struct.unpack(">II", head[16:24])


@pytest.mark.parametrize(
    ("name", "size"),
    [
        ("icon.png", (256, 256)),
        ("icon@2x.png", (512, 512)),
        ("logo.png", (256, 256)),
        ("logo@2x.png", (512, 512)),
    ],
)
def test_the_brand_images_have_their_size(name: str, size: tuple[int, int]) -> None:
    assert _size(BRAND / name) == size


def test_the_brand_folder_holds_only_images_home_assistant_reads() -> None:
    known = {
        f"{dark}{kind}{scale}.png"
        for dark in ("", "dark_")
        for kind in ("icon", "logo")
        for scale in ("", "@2x")
    }
    assert {path.name for path in BRAND.iterdir()} <= known
