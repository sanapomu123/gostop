"""hwatu-source.webp(8×6 배열, 1월부터 순서대로)로 public/hwatu-hd.webp 를 만든다.

1. 패마다 Real-ESRGAN(x4plus-anime, BSD-3)으로 네 배 키운다. 원본이 한 장에 112×175 라 그냥 늘리면 흐리다.
2. 안쪽 그림만 따서 폭이 똑같은 빨간 테두리에 앉힌다. 원본은 패마다 테두리 폭이 다르고 아래가 잘려 있다.

쓰는 법: pip install ncnn numpy pillow
        python tools/make-sprite.py <realesrgan-x4plus-anime 의 .param/.bin 경로, 확장자 빼고>
그림은 브라우저가 오래 저장해 두므로, 바꾸면 파일 이름도 바꾸고 style.css 를 고친다.
"""
import sys
from pathlib import Path
import ncnn
import numpy as np
from PIL import Image, ImageDraw

here = Path(__file__).parent
src = np.array(Image.open(here / 'hwatu-source.webp').convert('RGB'))
net = ncnn.Net()
net.load_param(sys.argv[1] + '.param')
net.load_model(sys.argv[1] + '.bin')

def big(i, P=8):
    x, y = round(22 + 120.1 * (i % 8)), round(18.4 + 185.8 * (i // 8))
    a = src[y - P:y + 175 + P, x - P:x + 112 + P].astype(np.float32) / 255
    ex = net.create_extractor()
    ex.input('data', ncnn.Mat(np.ascontiguousarray(a.transpose(2, 0, 1))))
    o = np.array(ex.extract('output')[1]).transpose(1, 2, 0)
    return (o[P * 4:(P + 175) * 4, P * 4:(P + 112) * 4].clip(0, 1) * 255).round().astype(np.uint8)

RED=(219,74,72);INK=(24,20,20);B=18;IW,IH=413,666;W,H=IW+2*B,IH+2*B;R=34;SS=3
PAL=np.array([(255,255,255),(0,0,0),(35,31,32),RED,(48,113,170),(250,204,75),(238,164,140),(57,118,130)],float)
def flat(a):
    """바탕색에 아주 가까운 색은 그 색으로: 변환하며 생긴 얼룩을 지운다"""
    f=a.astype(float);d=np.sqrt(((f[:,:,None]-PAL)**2).sum(3));k=d.argmin(2);m=d.min(2)
    w=np.clip((44-m)/20,0,1)[...,None]
    return (f*(1-w)+PAL[k]*w).round().astype(np.uint8)
def rr(size,box,r,fill): 
    m=Image.new('L',(size[0]*SS,size[1]*SS));ImageDraw.Draw(m).rounded_rectangle([v*SS for v in box],r*SS,fill=fill);return m.resize(size,Image.LANCZOS)
def box(a,i):
    red=(abs(a.astype(int)-RED).sum(2)<90);md=lambda L:int(np.median(L));f=lambda l:int(np.argmax(~l))
    l=md([f(red[y]) for y in range(200,500,10)]);r=md([f(red[y][::-1]) for y in range(200,500,10)])
    t=md([f(red[:,x]) for x in range(100,350,10)]);b=md([f(red[::-1,x]) for x in range(100,350,10)])
    return l,t,448-r,700-b
def make(i):
    a=big(i);b=box(a,i)
    if not(410<=b[2]-b[0]<=417 and 672<=b[3]-b[1]<=682): print('크기 다름',i,b)
    im=Image.fromarray(flat(a)).crop(b).resize((IW,IH),Image.LANCZOS)
    c=Image.new('RGB',(W,H),RED);c.paste(im,(B,B))
    c.paste(Image.new('RGB',(W,H),RED),mask=Image.eval(rr((W,H),(B,B,W-B-1,H-B-1),R,255),lambda v:255-v))
    ring=np.array(rr((W,H),(B,B,W-B-1,H-B-1),R,255),int)-np.array(rr((W,H),(B+5,B+5,W-B-6,H-B-6),R-5,255),int)
    c.paste(Image.new('RGB',(W,H),INK),mask=Image.fromarray(ring.clip(0,255).astype(np.uint8)))
    return c.transpose(Image.ROTATE_180) if i in(42,43,46,47) else c  # 원본에 거꾸로 놓인 패

CW, CH = 342, 534
sheet = Image.new('RGB', (CW * 8, CH * 6))
for i in range(48):
    sheet.paste(make(i).resize((CW, CH), Image.LANCZOS), (i % 8 * CW, i // 8 * CH))
sheet.save(here.parent / 'public' / 'hwatu-hd.webp', quality=80, method=6)
