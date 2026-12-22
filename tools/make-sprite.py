"""hwatu-source.webp(8×6 배열, 1월부터 순서대로)를 잘라 public/hwatu.webp 를 만든다."""
from pathlib import Path
from PIL import Image

here = Path(__file__).parent
src = Image.open(here / 'hwatu-source.webp').convert('RGB')
W, H = 228, 356
out = Image.new('RGB', (W * 8, H * 6))
for i in range(48):
    c, r = i % 8, i // 8
    x, y = round(22 + 120.1 * c), round(18.4 + 185.8 * r)
    card = src.crop((x, y, x + 112, y + 175)).resize((W, H), Image.LANCZOS)
    if i in (42, 43, 46, 47):  # 원본에서 11월 피 두 장, 12월 띠와 쌍피가 거꾸로 놓여 있다
        card = card.transpose(Image.ROTATE_180)
    out.paste(card, (c * W, r * H))
out.save(here.parent / 'public' / 'hwatu.webp', quality=90, method=6)
