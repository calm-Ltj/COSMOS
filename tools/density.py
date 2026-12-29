"""生成三通道密度场，供 GPU 独立采样发光气体、暗尘与星团。仅重新生成资源需要 numpy scipy pillow。"""
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image

rng = np.random.default_rng(348)
n = 2048
x, y = np.meshgrid(np.linspace(-1.18, 1.18, n, dtype='f'), np.linspace(1.18,-1.18,n,dtype='f'))
r = np.hypot(x,y)
a = np.arctan2(y,x)

def fbm(u,v,start,fall=.72):
    value = np.zeros_like(x)
    g = 1
    for k in range(start,12):
        cells = 2**k
        grid = rng.normal(size=(cells,cells)).astype('f')
        value += g * map_coordinates(grid, [u*cells*.42, v*cells*.42], mode='grid-wrap',order=1)
        g *= fall
    return value

noise = fbm(x,y,2,.76)
warp = .65*np.log(.05+r)
u = x*np.cos(warp)-y*np.sin(warp)
v = y*np.cos(warp)+x*np.sin(warp)
gas = fbm(u,v,4,.8)
dust = fbm(u*1.25,v*1.25,5,.83)
theta = a - 3.95*np.log(.11+r) + .115*noise+.044*gas
wave = np.cos(2*theta+.38*np.sin(3*a+4*r))
w2 = np.cos(4*theta+.8*np.cos(a*4-12*r)-.35)
arms = .54*(.5+.5*wave)**2+.76*(.5+.5*w2)**3
fade = np.clip((1.06-r+.04*noise)/.42,0,1)**1.55
def norm(f): return np.clip(f,0,1)
light = (.13+arms*.73)*fade*np.exp(.33*gas+.22*noise+.16*dust)
dark = norm(.48+.28*dust+.18*gas-.17*noise+.22*np.sin(theta*4))*fade
cloud = norm(.5+noise*.18+gas*.22+.1*dust)
stars = np.zeros_like(x)
for i in range(4):
    amount=rng.random(x.shape,dtype='f')
    stars += (amount**(10*3**i))*(.6+i*.45)
field = np.stack([norm(.59*light),dark,norm((.12+stars)*(.09+light*.9)*fade+.16*cloud*fade)],-1)
Image.fromarray((255*field).astype('uint8')).save('public/density.webp',quality=97,method=4)
Image.fromarray((255*norm(.47+.17*noise+.09*gas+.07*dust)).astype('uint8')).resize((1024,1024)).save('public/cloud.webp',quality=94)
