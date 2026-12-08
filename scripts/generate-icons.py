"""Rasterize the original book mark at home-screen icon sizes (Pillow only)."""
from pathlib import Path
from PIL import Image, ImageDraw

target=Path(__file__).resolve().parent.parent/'icons'
target.mkdir(exist_ok=True)
size=1536
image=Image.new('RGB',(size,size),'#faf9f5')
draw=ImageDraw.Draw(image)
scale=size/48
def line(points,width=1.65):
    pts=[(round(x*scale),round(y*scale)) for x,y in points]
    draw.line(pts, fill='#454c36', width=round(width*scale), joint='curve')
    for x,y in (pts[0],pts[-1]):
        r=width*scale/2
        draw.ellipse((x-r,y-r,x+r,y+r),fill='#454c36')
draw.polygon([(round(x*scale),round(y*scale)) for x,y in [(17,13),(33,12),(34,34),(17,35)]],fill='#ede9cc')
line([(16,12),(33,11),(34,34),(17,35),(16,12)])
line([(13,15),(12,38),(30,37)],1.3)
line([(21,19),(28,18.5)],1.3)
line([(21,25),(27,24.5)],1.3)
line([(21,31),(25,30.5)],1.3)
for filename,width in [('icon-192.png',192),('icon-512.png',512),('icon-maskable.png',512),('apple-touch-icon.png',180)]:
    image.resize((width,width),Image.Resampling.LANCZOS).save(target/filename)
print('已生成 4 个主屏幕图标')
