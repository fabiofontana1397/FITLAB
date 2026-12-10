"""
The dish photos without their white background, for dark screens (DishPhoto, theme dark): only the plate and the food
stay, so on a dark card the dish looks set straight on it.

The photos are normalized first (normalize-meal-photos.py: plate centred on white). For each one this script keeps
1. the food, from a segmentation model (rembg, u2net), and
2. the plate under it: the round rim found with a Hough circle (most plates), checked to hold the food; otherwise the
   outline reached from the border without crossing an edge (glasses, jars, boards), as an ellipse when it is one.
Soft shadows have no sharp edge, so they drop away with the background. Edges are anti-aliased (drawn at 4x).

Output: public/images/meals/cutout/<id>.webp (RGBA). `npm run meals:check` requires one for every photo.

Usage (needs Pillow, NumPy, opencv-python-headless and rembg; the model downloads on first use):
    python3 scripts/assets/cutout-meal-photos.py              # every photo
    python3 scripts/assets/cutout-meal-photos.py b03 pl023    # only these ids
Check the result on a dark background before committing: a plate the circle missed shows as food with no plate.
"""
import glob
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw
from rembg import new_session, remove

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'images', 'meals')
OUT = os.path.join(ROOT, 'cutout')
s = new_session('u2net')


def plate_mask(im):
    """Everything not reachable from the border without crossing an edge: the plate (or glass, board) and the food on it.
    Soft shadows have no sharp edge, so they stay outside."""
    g=cv2.cvtColor(im,cv2.COLOR_RGB2GRAY)
    e=cv2.Canny(cv2.GaussianBlur(g,(3,3),0),18,50)
    e=cv2.dilate(e,np.ones((3,3),np.uint8),iterations=1)
    free=(e==0).astype(np.uint8)
    n,lab=cv2.connectedComponents(free,connectivity=4)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    bg=np.isin(lab,list(border))
    obj=(~bg).astype(np.uint8)
    n,lab,stats,_=cv2.connectedComponentsWithStats(obj,connectivity=8)
    if n<=1: return None, None
    k=1+np.argmax(stats[1:,cv2.CC_STAT_AREA]); obj=(lab==k).astype(np.uint8)
    cs,_=cv2.findContours(obj,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    c=max(cs,key=cv2.contourArea)
    filled=np.zeros_like(obj); cv2.drawContours(filled,[c],-1,1,-1)
    # the dilated edge sits half outside the rim: pull it back in
    filled=cv2.erode(filled,np.ones((3,3),np.uint8),iterations=1)
    ell=cv2.fitEllipse(c) if len(c)>=5 else None
    return filled, ell

def hough(im):
    g=cv2.GaussianBlur(cv2.cvtColor(im,cv2.COLOR_RGB2GRAY),(5,5),0)
    c=cv2.HoughCircles(g,cv2.HOUGH_GRADIENT,dp=1.2,minDist=400,param1=60,param2=30,minRadius=175,maxRadius=250)
    return None if c is None else tuple(float(v) for v in c[0][0])

def disk(x,y,r):
    m=Image.new('L',(2048,2048),0); k=4; r-=1
    ImageDraw.Draw(m).ellipse([(x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k],fill=255)
    return np.asarray(m.resize((512,512),Image.LANCZOS)).astype(np.float32)/255

def cut(f):
    pil=Image.open(f).convert('RGB'); im=np.asarray(pil)
    food=np.asarray(remove(pil,session=s,only_mask=True)).astype(np.float32)/255
    fm=food>0.5
    c=hough(im)
    if c is not None:
        d=disk(*c)
        outside=(fm&(d<0.5)).sum()/max(1,fm.sum())
        if outside<0.06:
            return Image.fromarray(np.dstack([im,(np.maximum(d,food)*255).astype(np.uint8)]),'RGBA'), 'circle'
    m,ell=plate_mask(im)
    if m is not None and m.sum()>=fm.sum()*0.98:
        shape=m.astype(np.float32)
        kind='mask'
        if ell is not None:
            (cx,cy),(w,h),ang=ell; k=4
            big=np.zeros((2048,2048),np.uint8)
            cv2.ellipse(big,((cx*k,cy*k),((w-3)*k,(h-3)*k),ang),255,-1,lineType=cv2.LINE_AA)
            ellm=np.asarray(Image.fromarray(big).resize((512,512),Image.LANCZOS)).astype(np.float32)/255
            if np.minimum(ellm,shape).sum()/np.maximum(ellm,shape).sum()>0.97: shape=ellm; kind='ellipse'
            else: shape=cv2.GaussianBlur(shape,(3,3),0)
        return Image.fromarray(np.dstack([im,(np.maximum(shape,food)*255).astype(np.uint8)]),'RGBA'), kind
    return Image.fromarray(np.dstack([im,(food*255).astype(np.uint8)]),'RGBA'), 'food'

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    names = sys.argv[1:] or sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(ROOT, '*.webp')))
    for n in names:
        o, how = cut(os.path.join(ROOT, f'{n}.webp'))
        o.save(os.path.join(OUT, f'{n}.webp'), quality=82, method=6)
        print(n, how)
