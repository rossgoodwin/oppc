"""Draws the launcher icon: a prompt mark on a dark slate, at every density."""
import os
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
SIZES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
root = os.path.join(os.path.dirname(__file__), "..", "app", "res")
for density, px in SIZES.items():
    s = px * 4
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = s * 0.06
    d.rounded_rectangle([pad, pad, s - pad, s - pad], radius=s * 0.18, fill=(23, 26, 31, 255))
    font = ImageFont.truetype(FONT, int(s * 0.42))
    text = ">_"
    box = d.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((s - w) / 2 - box[0], (s - h) / 2 - box[1]), text, font=font, fill=(232, 196, 106, 255))
    out = os.path.join(root, f"drawable-{density}")
    os.makedirs(out, exist_ok=True)
    img.resize((px, px), Image.LANCZOS).save(os.path.join(out, "icon.png"))
print("icons written")
