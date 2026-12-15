# TT-MW-20261215-01 / Original TENNILO brand asset, not a new logo
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SIZES = (16, 32, 48, 128)

def prepare():
    source = ROOT / "brand-assets" / "tennilo-icon.png"
    out = ROOT / "icons"
    out.mkdir(exist_ok=True)
    with Image.open(source) as image:
        if image.format != "PNG" or image.width != image.height:
            raise ValueError("Expected original square PNG")
        original = image.convert("RGBA")
        for size in SIZES:
            icon = ImageOps.contain(original, (size, size), Image.Resampling.LANCZOS)
            dest = out / f"tennilo-{size}.png"
            icon.save(dest, format="PNG", optimize=True)
            with Image.open(dest) as result:
                assert result.size == (size, size) and result.mode == "RGBA"
    print("Original TENNILO icons generated:", ", ".join(map(str, SIZES)))

if __name__ == "__main__":
    prepare()
