"""Create an original landscape clip for local-only QA; requires Pillow and ffmpeg."""
from math import sin, cos
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from PIL import Image, ImageDraw

def lerp(a,b,t):
    return tuple(round(x+(y-x)*t) for x,y in zip(a,b))

w,h=600,420
im=Image.new("RGB",(w,h))
d=ImageDraw.Draw(im)
for y in range(h):
    t=y/h
    col=lerp((22,42,71),(219,139,105),min(1,t*1.65)) if y<260 else lerp((45,53,71),(13,34,45),(y-260)/160)
    d.line((0,y,w,y),fill=col)
d.ellipse((357,86,455,184),fill=(255,206,152))
for k,color in enumerate([(106,82,92),(75,72,93),(52,64,81),(32,56,68),(20,44,56)]):
    base=231+k*30
    coords=[]
    for x in range(0,w+1,3):
        y=base+(20+k*7)*sin((x+k*65)/(74-k*5))+13*cos((x-k*38)/(38-k*3))+6*sin(x/11+k*2)
        coords.append((x,y))
    d.polygon(coords+[(w,h),(0,h)],fill=color)
for k in range(26):
    x=14+k*23; y=18+(k*37)%185
    d.point((x,y),fill=(235,202,182))
with TemporaryDirectory() as tmp:
    still=Path(tmp)/"landscape.png"
    im.save(still)
    subprocess.run(["ffmpeg","-loglevel","error","-y","-loop","1","-i",str(still),"-t","24",
      "-vf","format=yuv420p","-c:v","libvpx-vp9","-crf","36","-b:v","0","-r","12",
      str(Path(__file__).with_name("fixture.webm"))],check=True)
