"""Recreate both manuscript figures from the release aggregates, using ReportLab."""
import json
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor

ROOT=Path(__file__).resolve().parent
e=json.loads((ROOT/'results.json').read_text())
ink='#183347'
muted='#516779'
green='#00776F'
orange='#BB4F21'
gray='#CFDFE5'
def text(x,y,s,size=9,col=ink,bold=False,align='left'):
    c.setFillColor(HexColor(col))
    c.setFont('Helvetica-Bold' if bold else 'Helvetica',size)
    {'right':c.drawRightString,'left':c.drawString,'center':c.drawCentredString}[align](x,y,s)
def line(x,y,x2,y2,col,width=1):
    c.setStrokeColor(HexColor(col))
    c.setLineWidth(width)
    c.line(x,y,x2,y2)
def rect(x,y,w,h,col):
    c.setFillColor(HexColor(col))
    c.rect(x,y,w,h,fill=1,stroke=0)
def dot(x,y,r,col):
    c.setFillColor(HexColor(col))
    c.circle(x,y,r,fill=1,stroke=0)
c=Canvas(str(ROOT/'contrast.pdf'),pagesize=(476,143),invariant=1)
c.setTitle('Yield differences and paired cluster intervals')
x=lambda val:131+(val+4)*16
for t in range(-4,11,2):
    line(x(t),22,x(t),119,muted if t==0 else gray,1.15 if t==0 else .55)
    text(x(t),9,str(t),9,muted,align='center')
text(0,128,'Reference method',9,muted,True)
text(243,128,'Spatial minus reference (pp)',9,muted,True,'center')
text(474,128,'Difference [95% CI]',9,muted,True,'right')
for i,(k,lab) in enumerate([('video_v6','6.0 with clip veto'),('local6','6.0 windows'),('center','Center region'),('pooled','Pooled RGB')]):
    row=e['all_all']['pairs'][k]
    lo,hi=row['interval']
    d=row['delta']
    col=green if i==0 else (orange if i==3 else ink)
    y=106-i*24
    line(x(lo),y,x(hi),y,col,2)
    for v in [lo,hi]:
        line(x(v),y-3.2,x(v),y+3.2,col,1.2)
    dot(x(d),y,3.8,col)
    text(0,y-3,lab,10,col,True)
    text(474,y-3,f'{d:+.2f}  [{lo:+.2f}, {hi:+.2f}]',9.5,col,True,'right')
c.showPage()
c.save()
c=Canvas(str(ROOT/'views.pdf'),pagesize=(476,166),invariant=1)
c.setTitle('Accepted hits, large errors and withheld windows by camera and exercise')
for x0,col,title in [(0,green,'Within 5 BPM'),(109,orange,'Outside 5 BPM'),(222,gray,'Withheld')]:
    rect(x0,150,9,9,col)
    text(x0+14,151,title,9,ink,True)
text(474,151,'Hits / errors / withheld',9,muted,True,'right')
for i,(k,label) in enumerate([('front_all','Front'),('left_all','Left'),('right_all','Right'),('all_before','Before exercise'),('all_after','After exercise')]):
    v=e[k]['all']['v7']
    vals=[v['hit'],v['bad'],v['withheld']]
    assert sum(vals)==v['eligible']
    x0,y=92,124-i*23-(8 if i>=3 else 0)
    for num,col in zip(vals,[green,orange,gray]):
        w=274*num/v['eligible']
        rect(x0,y-5.75,w,11.5,col)
        x0+=w
    text(0,y-3.3,label,9.7,ink,True)
    text(474,y-3.3,'  /  '.join(map(str,vals)),10,ink,True,'right')
line(0,62,474,62,gray,.7)
text(92,3,'0%',8,muted)
text(366,3,'100% of eligible windows',8,muted,align='right')
c.showPage()
c.save()
