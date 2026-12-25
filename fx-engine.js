
/* ===== محرك واحد: كل أداة = preset على نفس المحرك ===== */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const CV=$("#cv"), CTX=CV.getContext("2d",{willReadFrequently:true});
let ORIG=null, CUR=null, TOOL=null, LQ=null;

function mk(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
function ctx(c){return c.getContext("2d",{willReadFrequently:true});}
function copy(c){const o=mk(c.width,c.height);ctx(o).drawImage(c,0,0);return o;}
function c2im(c){return ctx(c).getImageData(0,0,c.width,c.height);}
function im2c(im){const c=mk(im.width,im.height);ctx(c).putImageData(im,0,0);return c;}
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const L=(r,g,b)=>.299*r+.587*g+.114*b;

/* blur with edge padding so no dark border */
function gblur(c,r){
  r=Math.round(r); if(r<=0)return copy(c);
  const w=c.width,h=c.height,p=mk(w+2*r,h+2*r),px=ctx(p);
  px.drawImage(c,-r,-r,w+2*r,h+2*r);            /* stretched base fills pad */
  px.drawImage(c,0,0,w,h);                       /* real image on top */
  const o=mk(w+2*r,h+2*r),ox=ctx(o); ox.filter=`blur(${r}px)`; ox.drawImage(p,0,0);
  const out=mk(w,h); ctx(out).drawImage(o,r,r,w,h,0,0,w,h); return out;
}
function boxblur(c,r){
  if(r<1)return copy(c);
  let s=c;
  for(let i=0;i<2;i++){
    const w=s.width,h=s.height,im=c2im(s),d=im.data,o=new ImageData(w,h),od=o.data,tmp=new Uint8ClampedArray(d.length);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let a=[0,0,0,0],n=0;
      for(let k=-r;k<=r;k++){const xx=clamp(x+k,0,w-1),i4=(y*w+xx)*4;a[0]+=d[i4];a[1]+=d[i4+1];a[2]+=d[i4+2];a[3]+=d[i4+3];n++;}
      const i4=(y*w+x)*4;tmp[i4]=a[0]/n;tmp[i4+1]=a[1]/n;tmp[i4+2]=a[2]/n;tmp[i4+3]=a[3]/n;
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let a=[0,0,0,0],n=0;
      for(let k=-r;k<=r;k++){const yy=clamp(y+k,0,h-1),i4=(yy*w+x)*4;a[0]+=tmp[i4];a[1]+=tmp[i4+1];a[2]+=tmp[i4+2];a[3]+=tmp[i4+3];n++;}
      const i4=(y*w+x)*4;od[i4]=a[0]/n;od[i4+1]=a[1]/n;od[i4+2]=a[2]/n;od[i4+3]=a[3]/n;
    }
    s=im2c(o);
  }
  return s;
}
function conv(c,k,div,off){
  const w=c.width,h=c.height,im=c2im(c),d=im.data,o=new ImageData(w,h),od=o.data;
  const n=Math.sqrt(k.length),half=(n-1)/2; div=div||1; off=off||0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let R=0,G=0,B=0;
    for(let ky=0;ky<n;ky++)for(let kx=0;kx<n;kx++){
      const xx=clamp(x+kx-half,0,w-1),yy=clamp(y+ky-half,0,h-1),i4=(yy*w+xx)*4,wgt=k[ky*n+kx];
      R+=d[i4]*wgt;G+=d[i4+1]*wgt;B+=d[i4+2]*wgt;
    }
    const i4=(y*w+x)*4;
    od[i4]=clamp(R/div+off,0,255);od[i4+1]=clamp(G/div+off,0,255);od[i4+2]=clamp(B/div+off,0,255);od[i4+3]=d[i4+3];
  }
  return im2c(o);
}
function remap(c,fn){
  const w=c.width,h=c.height,im=c2im(c),d=im.data,o=new ImageData(w,h),od=o.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=fn(x,y,w,h),sx=p[0]|0,sy=p[1]|0,di=(y*w+x)*4;
    if(sx<0||sy<0||sx>=w||sy>=h){od[di+3]=0;continue;}
    const si=(sy*w+sx)*4;od[di]=d[si];od[di+1]=d[si+1];od[di+2]=d[si+2];od[di+3]=d[si+3];
  }
  return im2c(o);
}
function px(c,fn){
  const im=c2im(c),d=im.data;
  for(let i=0;i<d.length;i+=4){const r=fn(d[i],d[i+1],d[i+2],d[i+3],i/4);d[i]=clamp(r[0],0,255);d[i+1]=clamp(r[1],0,255);d[i+2]=clamp(r[2],0,255);if(r[3]!==undefined)d[i+3]=clamp(r[3],0,255);}
  return im2c(im);
}
let SEED=7;
function rnd(){SEED=(SEED*1103515245+12345)&0x7fffffff;return SEED/0x7fffffff;}
function noiseMap(w,h,scale,seed){
  SEED=seed||7; const g=mk(Math.max(2,Math.ceil(w/scale)),Math.max(2,Math.ceil(h/scale))),gc=ctx(g),im=gc.createImageData(g.width,g.height),d=im.data;
  for(let i=0;i<d.length;i+=4){const v=rnd()*255|0;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255;}
  gc.putImageData(im,0,0);
  const out=mk(w,h);ctx(out).filter="blur(0.5px)";ctx(out).drawImage(g,0,0,w,h);return out;
}
function blend(a,b,alpha,mode){
  const o=copy(a),x=ctx(o);x.globalAlpha=alpha;x.globalCompositeOperation=mode||"source-over";x.drawImage(b,0,0);return o;
}

/* ===== Camera Raw ===== */
function fRaw(s,P){
  const e=Math.pow(2,P.exposure/50), ct=1+P.contrast/100, sat=1+P.saturation/100, vib=P.vibrance/100,
        tmp=P.temperature/100*30, tint=P.tint/100*25, hi=P.highlights/100, sh=P.shadows/100, wh=P.whites/100, bl=P.blacks/100,
        deh=P.dehaze/100, clar=P.clarity/100, tex=P.texture/100;
  let c=px(s,(r,g,b)=>{
    r*=e;g*=e;b*=e;
    r+=tmp; b-=tmp; g+=tint;
    /* highlights / shadows / whites / blacks */
    const lum=(L(r,g,b))/255;
    const hw=Math.pow(lum,2), sw=Math.pow(1-lum,2);
    r+=hi*hw*70; g+=hi*hw*70; b+=hi*hw*70;
    r-=sh*sw*70; g-=sh*sw*70; b-=sh*sw*70;
    r+=wh*Math.pow(lum,3)*50; g+=wh*Math.pow(lum,3)*50; b+=wh*Math.pow(lum,3)*50;
    r+=bl*Math.pow(1-lum,3)*50; g+=bl*Math.pow(1-lum,3)*50; b+=bl*Math.pow(1-lum,3)*50;
    /* contrast around 128 */
    r=(r-128)*ct+128; g=(g-128)*ct+128; b=(b-128)*ct+128;
    if(deh){const m=(r+g+b)/3; r=(r-m)*(1+deh*.6)+m-8*deh; g=(g-m)*(1+deh*.6)+m-8*deh; b=(b-m)*(1+deh*.6)+m-8*deh;}
    /* vibrance: boost low-sat pixels */
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b),s0=(mx-mn)/255;
    const k=1+vib*(1-s0);
    const gr=(r+g+b)/3;
    r=gr+(r-gr)*k; g=gr+(g-gr)*k; b=gr+(b-gr)*k;
    r=gr+(r-gr)*sat; g=gr+(g-gr)*sat; b=gr+(b-gr)*sat;
    return [r,g,b];
  });
  if(clar>0){const b1=gblur(c,Math.max(2,c.width/120)); c=blend(c,b1,0, "source-over"); 
    const w=c.width,im=c2im(c),d=im.data,bd=c2im(b1).data;
    for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++){const hf=d[i+k]-bd[i+k];d[i+k]=d[i+k]+hf*clar*1.6;}
    c=im2c(im);}
  if(tex>0){const sm=gblur(c,1); c=blend(c,sm,tex*0.7,"source-over");}
  if(P.sharpen>0){const amt=P.sharpen/100; const b1=gblur(c,1),im=c2im(c),d=im.data,bd=c2im(b1).data;
    for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++){d[i+k]=d[i+k]+(d[i+k]-bd[i+k])*amt*2.2;} c=im2c(im);}
  if(P.nr>0){c=blend(c,gblur(c,1+P.nr/40),P.nr/100*0.9,"source-over");}
  return c;
}


/* ===== Blur ===== */
function fGauss(s,P){return gblur(s,P.r);}
function fBox(s,P){return boxblur(s,P.r);}
function fMotion(s,P){
  const a=P.angle*Math.PI/180, d=Math.max(1,P.dist), n=Math.min(24,Math.max(6,Math.round(d/2)));
  const o=mk(s.width,s.height),x=ctx(o);x.globalAlpha=1/n;
  for(let i=0;i<n;i++){const t=(i/(n-1)-0.5)*d;x.drawImage(s,Math.cos(a)*t,Math.sin(a)*t);}
  return o;
}
function fZoom(s,P){
  const w=s.width,h=s.height,cx=w*(P.cx/100),cy=h*(P.cy/100),amt=P.amt/100,n=12;
  const o=mk(w,h),ox=ctx(o);ox.globalAlpha=1/n;
  for(let i=0;i<n;i++){const k=1-amt*(i/n)*0.35;ox.drawImage(s,cx-cx*k,cy-cy*k,w*k,h*k);}
  return o;
}
function fSpin(s,P){
  const w=s.width,h=s.height,cx=w*(P.cx/100),cy=h*(P.cy/100),amt=P.amt*Math.PI/180,n=12;
  const o=mk(w,h),ox=ctx(o);ox.globalAlpha=1/n;
  for(let i=0;i<n;i++){const a=amt*(i/(n-1)-0.5);ox.save();ox.translate(cx,cy);ox.rotate(a);ox.drawImage(s,-cx,-cy);ox.restore();}
  return o;
}
function fLens(s,P){
  const r=Math.max(2,P.r),n=18,o=mk(s.width,s.height),x=ctx(o);x.globalAlpha=1/n;
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,rr=r*(0.4+0.6*(i%3)/2);x.drawImage(s,Math.cos(a)*rr,Math.sin(a)*rr);}
  return o;
}
function fField(s,P){
  const b=gblur(s,Math.max(1,P.r)),w=s.width,h=s.height,cx=w*(P.cx/100),cy=h*(P.cy/100);
  const m=mk(w,h),mx=ctx(m),g=mx.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*0.7);
  g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,1)");
  mx.fillStyle=g;mx.fillRect(0,0,w,h);
  const bim=c2im(m),bmd=bim.data,si=c2im(s),sd=si.data,bd=c2im(b).data;
  for(let i=0;i<sd.length;i+=4){const a=bmd[i+3]/255;for(let k=0;k<3;k++)sd[i+k]=sd[i+k]*(1-a)+bd[i+k]*a;}
  return im2c(si);
}
function fIris(s,P){
  const w=s.width,h=s.height,b=gblur(s,Math.max(1,P.r)),o=copy(s),ox=ctx(o);
  const g=ox.createRadialGradient(w/2,h/2,Math.min(w,h)*(P.keep/100),w/2,h/2,Math.max(w,h)*0.75);
  g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,1)");
  const m=mk(w,h),mx=ctx(m);mx.fillStyle=g;mx.fillRect(0,0,w,h);
  const si=c2im(s),sd=si.data,md=c2im(m).data,bd=c2im(b).data;
  for(let i=0;i<sd.length;i+=4){const a=md[i+3]/255;for(let k=0;k<3;k++)sd[i+k]=sd[i+k]*(1-a)+bd[i+k]*a;}
  return im2c(si);
}
function fTiltShift(s,P){
  const w=s.width,h=s.height,b=gblur(s,Math.max(1,P.r)),band=h*(P.band/100),cy=h*(P.pos/100);
  const si=c2im(s),sd=si.data,bd=c2im(b).data;
  for(let y=0;y<h;y++){
    const d=Math.abs(y-cy), a=clamp((d-band/2)/(band*0.8),0,1);
    if(a<=0)continue;
    for(let x=0;x<w;x++){const i=(y*w+x)*4;for(let k=0;k<3;k++)sd[i+k]=sd[i+k]*(1-a)+bd[i+k]*a;}
  }
  return im2c(si);
}
function fPath(s,P){
  const w=s.width,h=s.height,b=gblur(s,Math.max(1,P.r)),si=c2im(s),sd=si.data,bd=c2im(b).data;
  const amp=h*(P.amp/100),d=Math.max(1,P.dist);
  for(let y=0;y<h;y++){const off=Math.sin(y/h*Math.PI*2*(P.waves))*amp;
    for(let x=0;x<w;x++){const sx=clamp(Math.round(x+off),0,w-1),i=(y*w+x)*4,s=(y*w+sx)*4;for(let k=0;k<3;k++)sd[i+k]=bd[s+k];}}
  return im2c(si);
}
function fSurface(s,P){
  const w=s.width,h=s.height,im=c2im(s),d=im.data,o=new ImageData(w,h),od=o.data;
  const r=Math.max(1,Math.round(P.r)),th=Math.max(4,P.th);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i4=(y*w+x)*4,cr=d[i4],cg=d[i4+1],cb=d[i4+2];
    let R=0,G=0,B=0,n=0;
    for(let ky=-r;ky<=r;ky++)for(let kx=-r;kx<=r;kx++){
      const xx=clamp(x+kx,0,w-1),yy=clamp(y+ky,0,h-1),j=(yy*w+xx)*4;
      const diff=Math.abs(d[j]-cr)+Math.abs(d[j+1]-cg)+Math.abs(d[j+2]-cb);
      if(diff<th*3){R+=d[j];G+=d[j+1];B+=d[j+2];n++;}
    }
    if(!n){R=cr;G=cg;B=cb;n=1;}
    od[i4]=R/n;od[i4+1]=G/n;od[i4+2]=B/n;od[i4+3]=d[i4+3];
  }
  return im2c(o);
}
function fSmartBlur(s,P){
  const w=s.width,h=s.height,b=gblur(s,Math.max(1,P.r)),si=c2im(s),sd=si.data,bd=c2im(b).data;
  const th=Math.max(2,P.th);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    let mn=255,mx=0;
    for(let ky=-1;ky<=1;ky++)for(let kx=-1;kx<=1;kx++){
      const xx=clamp(x+kx,0,w-1),yy=clamp(y+ky,0,h-1),j=(yy*w+xx)*4;
      const l=L(sd[j],sd[j+1],sd[j+2]);mn=Math.min(mn,l);mx=Math.max(mx,l);
    }
    const a=(mx-mn)<th?1:0;
    if(a)for(let k=0;k<3;k++)sd[i+k]=bd[i+k];
  }
  return im2c(si);
}
/* ===== Sharpen ===== */
function usm(s,r,amt){
  const b=gblur(s,Math.max(1,r)),im=c2im(s),d=im.data,bd=c2im(b).data;
  for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)d[i+k]=clamp(d[i+k]+(d[i+k]-bd[i+k])*amt,0,255);
  return im2c(im);
}
function fSharpen(s,P){return usm(s,1,P.amt/50);}
function fSharpenMore(s,P){return usm(s,1.2,P.amt/22);}
function fSharpenEdges(s,P){
  const e=fFindEdges(s,{amt:100}),b=usm(s,1,P.amt/40),w=s.width,h=s.height;
  const bi=c2im(b),bd=bi.data,ed=c2im(e).data,sd=c2im(s).data;
  for(let i=0;i<bd.length;i+=4){const k=(L(ed[i],ed[i+1],ed[i+2]))/255;for(let c=0;c<3;c++)bd[i+c]=sd[i+c]*(1-k)+bd[i+c]*k;}
  return im2c(bi);
}
function fUnsharp(s,P){return usm(s,P.r,P.amt/50);}
function fSmartSharpen(s,P){const a=usm(s,P.r,P.amt/50);return P.nr?blend(a,gblur(a,1),P.nr/200,"source-over"):a;}
/* ===== Distort ===== */
function fDistort(s,P){
  const w=s.width,h=s.height,cx=w/2,cy=h/2,m=P.mode,amt=P.amt/100,sc=Math.max(w,h)/2;
  return remap(s,(x,y)=>{
    const dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy)||1,a=Math.atan2(dy,dx);
    switch(m){
      case "pinch":{const k=1-amt*0.7*(1-Math.min(1,r/sc));return [cx+dx*k,cy+dy*k];}
      case "spherize":{const nr=Math.min(1,r/sc),k=Math.sin(nr*Math.PI/2)/ (nr||1);return [cx+dx*(1-amt)+dx*amt*(1/nr)*Math.asin(Math.min(1,nr))*0.9, cy+dy*(1-amt)+dy*amt*(1/nr)*Math.asin(Math.min(1,nr))*0.9];}
      case "twirl":{const k=amt*4*(1-Math.min(1,r/sc));return [cx+Math.cos(a+k)*r,cy+Math.sin(a+k)*r];}
      case "ripple":{const k=Math.sin(r/(w/12))*amt*18;return [cx+Math.cos(a)* (r+k),cy+Math.sin(a)*(r+k)];}
      case "wave":{return [x+Math.sin(y/(h/10))*amt*40, y+Math.sin(x/(w/10))*amt*40];}
      case "zigzag":{const t=Math.abs(((y/(h/8))%2)-1);return [x+(1-t)*amt*40,y];}
      case "shear":{return [x+Math.sin(y/h*Math.PI)*amt*60,y];}
      case "polar":{const rr=r/sc*Math.max(w,h)*0.5,aa=a/Math.PI;return [((aa+1)/2)*w, (rr/Math.max(w,h))*h*2];}
      case "glass":{const nm=GLASS_N;const i=((y*w+x)*4);return [x+(nm[i]/255-0.5)*amt*40,y+(nm[i+1]/255-0.5)*amt*40];}
      case "ocean":{const k=Math.sin(x/(w/14)+y/(h/18))*amt*22;return [x+k,y+Math.cos(y/(h/12))*amt*14];}
      case "displace":{const nm=DISP_N;const i=((y*w+x)*4);return [x+(nm[i]/255-0.5)*amt*120,y+(nm[i+2]/255-0.5)*amt*120];}
      default:return [x,y];
    }
  });
}
let GLASS_N=null, DISP_N=null;
/* ===== Noise ===== */
function fAddNoise(s,P){
  const im=c2im(s),d=im.data,a=P.amt/100*90,mono=P.mono;
  SEED=P.seed||7;
  for(let i=0;i<d.length;i+=4){
    if(mono){const n=(rnd()-0.5)*a*2;d[i]+=n;d[i+1]+=n;d[i+2]+=n;}
    else{d[i]+=(rnd()-0.5)*a*2;d[i+1]+=(rnd()-0.5)*a*2;d[i+2]+=(rnd()-0.5)*a*2;}
  }
  return im2c(im);
}
function fMedian(s,P){
  const w=s.width,h=s.height,r=Math.max(1,Math.round(P.r)),im=c2im(s),d=im.data,o=new ImageData(w,h),od=o.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const R=[],G=[],B=[];
    for(let ky=-r;ky<=r;ky++)for(let kx=-r;kx<=r;kx++){
      const xx=clamp(x+kx,0,w-1),yy=clamp(y+ky,0,h-1),j=(yy*w+xx)*4;R.push(d[j]);G.push(d[j+1]);B.push(d[j+2]);
    }
    R.sort((a,b)=>a-b);G.sort((a,b)=>a-b);B.sort((a,b)=>a-b);
    const m=R.length>>1,i=(y*w+x)*4;od[i]=R[m];od[i+1]=G[m];od[i+2]=B[m];od[i+3]=d[i+3];
  }
  return im2c(o);
}
function fReduceNoise(s,P){const b=gblur(s,P.r);return P.keep?blend(b,usm(s,1,P.keep/60),1,"source-over"):b;}
function fDespeckle(s,P){return fMedian(s,{r:1});}
function fDust(s,P){const m=fMedian(s,{r:Math.max(1,P.r)});return usm(m,1,0.6);}
/* ===== Pixelate ===== */
function fMosaic(s,P){
  const w=s.width,h=s.height,bs=Math.max(2,Math.round(P.size)),o=mk(w,h),ox=ctx(o);
  ox.imageSmoothingEnabled=false;
  const tw=Math.max(1,Math.round(w/bs)),th=Math.max(1,Math.round(h/bs));
  const t=mk(tw,th);ctx(t).drawImage(s,0,0,tw,th);
  ox.drawImage(t,0,0,tw,th,0,0,tw*bs,th*bs);
  return o;
}
function fCrystallize(s,P){
  const w=s.width,h=s.height,bs=Math.max(3,Math.round(P.size)),im=c2im(s),d=im.data,o=new ImageData(w,h),od=o.data;
  for(let by=0;by<h;by+=bs)for(let bx=0;bx<w;bx+=bs){
    let R=0,G=0,B=0,n=0;
    for(let y=by;y<Math.min(h,by+bs);y++)for(let x=bx;x<Math.min(w,bx+bs);x++){const i=(y*w+x)*4;R+=d[i];G+=d[i+1];B+=d[i+2];n++;}
    R/=n;G/=n;B/=n;
    for(let y=by;y<Math.min(h,by+bs);y++)for(let x=bx;x<Math.min(w,bx+bs);x++){
      const dx=(x-bx)/bs-0.5,dy=(y-by)/bs-0.5,dd=Math.hypot(dx,dy);
      const i=(y*w+x)*4; const sh=1-Math.min(0.35,dd*0.5);
      od[i]=R*sh+40*(1-sh);od[i+1]=G*sh+20*(1-sh);od[i+2]=B*sh+10*(1-sh);od[i+3]=d[i+3];
    }
  }
  return im2c(o);
}
function fFacet(s,P){
  const q=P.levels, im=c2im(s),d=im.data,step=255/q;
  for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)d[i+k]=Math.round(d[i+k]/step)*step;
  const c=im2c(im); return fMedian(c,{r:P.smooth||1});
}
function fFragment(s,P){
  const o=copy(s),x=ctx(o);x.globalAlpha=0.5;
  const d=Math.max(1,P.dist),a=P.angle*Math.PI/180;
  x.drawImage(s,Math.cos(a)*d,Math.sin(a)*d);x.drawImage(s,-Math.cos(a)*d,-Math.sin(a)*d);x.drawImage(s,Math.sin(a)*d,-Math.cos(a)*d);
  return o;
}
function fMezzotint(s,P){
  const im=c2im(s),d=im.data,o=new ImageData(im.width,im.height),od=o.data;
  const px=Math.max(2,Math.round(P.size));SEED=P.seed||11;
  const pat=[];for(let i=0;i<px*px;i++)pat.push(rnd());
  for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++){
    const i=(y*im.width+x)*4,l=L(d[i],d[i+1],d[i+2])/255,th=pat[(y%px)*px+(x%px)];
    const v=l>th?255:0;
    od[i]=v;od[i+1]=v*0.95;od[i+2]=v*0.9;od[i+3]=d[i+3];
  }
  return im2c(o);
}
function fHalftone(s,P){
  const w=s.width,h=s.height,cs=Math.max(3,Math.round(P.size)),o=mk(w,h),ox=ctx(o);
  ox.fillStyle="#fff";ox.fillRect(0,0,w,h);
  const im=c2im(s),d=im.data;
  for(let cy=0;cy<h;cy+=cs)for(let cx=0;cx<w;cx+=cs){
    let R=0,G=0,B=0,n=0;
    for(let y=cy;y<Math.min(h,cy+cs);y++)for(let x=cx;x<Math.min(w,cx+cs);x++){const i=(y*w+x)*4;R+=d[i];G+=d[i+1];B+=d[i+2];n++;}
    R/=n;G/=n;B/=n;
    const rad=cs*0.62*Math.sqrt(1-L(R,G,B)/255);
    const cc=[[R,0,0],[0,G,0],[0,0,B]];
    if(P.color){
      for(let k=0;k<3;k++){
        const ang=[0,Math.PI/3,2*Math.PI/3][k];
        ox.fillStyle=`rgb(${cc[k][0]},${cc[k][1]},${cc[k][2]})`;
        ox.beginPath();ox.arc(cx+cs/2+Math.cos(ang)*cs*0.18,cy+cs/2+Math.sin(ang)*cs*0.18,rad*0.75,0,7);ox.fill();
      }
    } else {ox.fillStyle=`rgb(${R},${G},${B})`;ox.beginPath();ox.arc(cx+cs/2,cy+cs/2,rad,0,7);ox.fill();}
  }
  return o;
}
function fPointillize(s,P){
  const w=s.width,h=s.height,o=mk(w,h),ox=ctx(o);ox.fillStyle="#fff";ox.fillRect(0,0,w,h);
  const im=c2im(s),d=im.data,rad=Math.max(2,P.size);SEED=P.seed||5;
  const step=Math.max(3,Math.round(rad*1.1));
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
    const i=(y*w+x)*4;
    ox.fillStyle=`rgb(${d[i]},${d[i+1]},${d[i+2]})`;
    ox.beginPath();ox.arc(x+(rnd()-0.5)*step,y+(rnd()-0.5)*step,rad*0.8,0,7);ox.fill();
  }
  return o;
}


/* ===== Render ===== */
function fClouds(s,P){
  const w=s.width,h=s.height,o=mk(w,h),ox=ctx(o);
  SEED=P.seed||3;
  let n1=noiseMap(w,h,Math.max(2,w/P.scale),SEED),n2=noiseMap(w,h,Math.max(2,w/(P.scale*4)),SEED+3);
  const a=c2im(n1).data,b=c2im(n2).data,im=ox.createImageData(w,h),d=im.data;
  const c1=P.c1||[40,60,120],c2=P.c2||[240,240,255];
  for(let i=0;i<d.length;i+=4){
    const v=(a[i]*0.65+b[i]*0.35)/255;
    d[i]=c1[0]*(1-v)+c2[0]*v;d[i+1]=c1[1]*(1-v)+c2[1]*v;d[i+2]=c1[2]*(1-v)+c2[2]*v;d[i+3]=255;
  }
  ox.putImageData(im,0,0);return o;
}
function fDiffClouds(s,P){
  const cl=fClouds(s,P),w=s.width,h=s.height;
  const a=c2im(cl).data,b=c2im(s).data,o=new ImageData(w,h),d=o.data;
  for(let i=0;i<d.length;i+=4){d[i]=Math.abs(a[i]-b[i]);d[i+1]=Math.abs(a[i+1]-b[i+1]);d[i+2]=Math.abs(a[i+2]-b[i+2]);d[i+3]=255;}
  return im2c(o);
}
function fFibers(s,P){
  const w=s.width,h=s.height,o=mk(w,h),ox=ctx(o);ox.fillStyle="#111";ox.fillRect(0,0,w,h);
  SEED=P.seed||9;
  for(let i=0;i<Math.round(w*0.6);i++){
    const x=rnd()*w;ox.strokeStyle=`rgba(${200+rnd()*55|0},${180+rnd()*70|0},${160+rnd()*90|0},${0.25+rnd()*0.5})`;
    ox.lineWidth=0.6+rnd()*2.2;ox.beginPath();ox.moveTo(x,0);
    let cx2=x;for(let y=0;y<h;y+=8){cx2+=(rnd()-0.5)*4;ox.lineTo(cx2,y);}ox.stroke();
  }
  return blend(s,o,P.mix/100,"source-over");
}
function fFlare(s,P){
  const w=s.width,h=s.height,o=copy(s),x=ctx(o);
  const cx=w*(P.cx/100),cy=h*(P.cy/100),r=Math.max(w,h)*(P.size/100);
  x.globalCompositeOperation="lighter";
  const g=x.createRadialGradient(cx,cy,0,cx,cy,r);
  g.addColorStop(0,"rgba(255,250,230,.95)");g.addColorStop(.25,"rgba(255,215,150,.45)");
  g.addColorStop(.6,"rgba(180,140,255,.16)");g.addColorStop(1,"rgba(0,0,0,0)");
  x.fillStyle=g;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();
  for(let i=1;i<=4;i++){const rr=r*(0.35+i*0.28),a=0.06/i;
    x.fillStyle=`rgba(${200+i*10},${170+i*15},255,${a})`;x.beginPath();x.arc(cx+Math.cos(i*1.7)*r*0.6,cy+Math.sin(i*1.7)*r*0.45,rr*0.5,0,7);x.fill();}
  return o;
}
function fLighting(s,P){
  const w=s.width,h=s.height,o=copy(s),x=ctx(o);
  const cx=w*(P.cx/100),cy=h*(P.cy/100),r=Math.max(w,h)*(P.size/100);
  const g=x.createRadialGradient(cx,cy,0,cx,cy,r);
  g.addColorStop(0,`rgba(255,245,220,${0.9*(P.amt/100)})`);g.addColorStop(0.55,`rgba(255,220,170,${0.35*(P.amt/100)})`);g.addColorStop(1,"rgba(0,0,0,0)");
  x.globalCompositeOperation="soft-light";x.fillStyle=g;x.fillRect(0,0,w,h);
  x.globalCompositeOperation="multiply";const g2=x.createRadialGradient(cx,cy,r*0.6,cx,cy,r*1.9);
  g2.addColorStop(0,"rgba(255,255,255,1)");g2.addColorStop(1,`rgba(60,40,30,${0.55*(P.amt/100)})`);
  x.fillStyle=g2;x.fillRect(0,0,w,h);return o;
}
/* ===== Stylize ===== */
function fDiffuse(s,P){const o=copy(s),x=ctx(o);x.globalAlpha=0.5;SEED=P.seed||4;
  for(let i=0;i<3;i++)x.drawImage(s,(rnd()-0.5)*P.amt,(rnd()-0.5)*P.amt);return o;}
function fEmboss(s,P){
  const a=P.angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a);
  return px(s,(r,g,b)=>{const l=L(r,g,b);return [128+(l-128)*0.4+dx*P.amt, 128+(l-128)*0.4+dy*P.amt, 128+(l-128)*0.4]});
}
function fFindEdges(s,P){
  const im=c2im(s),d=im.data,w=s.width,h=s.height,o=new ImageData(w,h),od=o.data;
  const k=[-1,-1,-1,-1,8,-1,-1,-1,-1];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let R=0,G=0,B=0;
    for(let ky=-1;ky<=1;ky++)for(let kx=-1;kx<=1;kx++){
      const xx=clamp(x+kx,0,w-1),yy=clamp(y+ky,0,h-1),j=(yy*w+xx)*4,wg=k[(ky+1)*3+kx+1];
      R+=d[j]*wg;G+=d[j+1]*wg;B+=d[j+2]*wg;
    }
    const i=(y*w+x)*4,a=P.invert?1:0;
    od[i]=a?255-clamp(R,0,255):clamp(R,0,255);od[i+1]=a?255-clamp(G,0,255):clamp(G,0,255);od[i+2]=a?255-clamp(B,0,255):clamp(B,0,255);od[i+3]=d[i+3];
  }
  return im2c(o);
}
function fSolarize(s,P){
  const th=P.th/100*255;
  return px(s,(r,g,b)=>[r>th?255-r:r, g>th?255-g:g, b>th?255-b:b]);
}
function fTiles(s,P){
  const n=Math.max(2,Math.round(P.n)),w=s.width,h=s.height,o=mk(w,h),x=ctx(o);
  const tw=w/n,th=h/n,off=P.offset/100;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const sx=(i*(1+off))%n*tw, sy=(j*(1+off))%n*th;
    x.drawImage(s,sx,sy,tw,th,i*tw+1,j*th+1,tw-2,th-2);
  }
  return o;
}
function fTraceContour(s,P){
  const b=gblur(s,1);
  return px(b,(r,g,b2)=>{const l=L(r,g,b2),band=Math.abs((l%P.step)-P.step/2)/(P.step/2);const v=band<0.18?0:255;return [v,v,v];});
}
function fWind(s,P){
  const w=s.width,h=s.height,o=copy(s),x=ctx(o);x.globalAlpha=0.35;
  const a=P.angle*Math.PI/180,d=P.amt;
  for(let i=1;i<=6;i++)x.drawImage(s,Math.cos(a)*i*d,Math.sin(a)*i*d);
  return o;
}
function fExtrude(s,P){
  const w=s.width,h=s.height,size=Math.max(4,Math.round(P.size)),o=mk(w,h),x=ctx(o);
  x.fillStyle="#1b1b1b";x.fillRect(0,0,w,h);
  const t=mk(Math.ceil(w/size),Math.ceil(h/size));ctx(t).drawImage(s,0,0,t.width,t.height);
  x.imageSmoothingEnabled=false;
  for(let y=0;y<t.height;y++)for(let i=0;i<t.width;i++){
    x.drawImage(t,i,y,1,1,i*size+(y%2?size*0.4:0),y*size,size*0.9,size*0.9);
  }
  return o;
}
function fOil(s,P){
  const r=Math.max(1,Math.round(P.r)),lv=Math.max(4,Math.round(P.levels)),w=s.width,h=s.height;
  const im=c2im(s),d=im.data,o=new ImageData(w,h),od=o.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const bins=new Array(lv).fill(0),sr=new Array(lv).fill(0),sg=new Array(lv).fill(0),sb=new Array(lv).fill(0);
    for(let ky=-r;ky<=r;ky++)for(let kx=-r;kx<=r;kx++){
      const xx=clamp(x+kx,0,w-1),yy=clamp(y+ky,0,h-1),j=(yy*w+xx)*4;
      const bi=Math.min(lv-1,Math.round(L(d[j],d[j+1],d[j+2])/255*(lv-1)));
      bins[bi]++;sr[bi]+=d[j];sg[bi]+=d[j+1];sb[bi]+=d[j+2];
    }
    let best=0;for(let i=1;i<lv;i++)if(bins[i]>bins[best])best=i;
    const n=bins[best]||1,i=(y*w+x)*4;
    od[i]=sr[best]/n;od[i+1]=sg[best]/n;od[i+2]=sb[best]/n;od[i+3]=d[i+3];
  }
  return im2c(o);
}
/* ===== Filter Gallery: presets على نفس المحرك ===== */
function fArt(s,P){
  const R=P.recipe;
  let c=copy(s);
  if(R.blur)c=gblur(c,R.blur);
  if(R.post)  c=px(c,(r,g,b)=>{const q=255/R.post;return [Math.round(r/q)*q,Math.round(g/q)*q,Math.round(b/q)*q]});
  if(R.edge){const e=fFindEdges(c,{amt:100,invert:true});c=blend(c,e,R.edge/100,"multiply");}
  if(R.hi){const hc=fHighPass(c,{r:R.hi});c=blend(c,hc,R.hi/100*0.6,"overlay");}
  if(R.grain)c=fAddNoise(c,{amt:R.grain,mono:true,seed:13});
  if(R.sat!==undefined)c=px(c,(r,g,b)=>{const gr=L(r,g,b);return [gr+(r-gr)*R.sat,gr+(g-gr)*R.sat,gr+(b-gr)*R.sat]});
  if(R.tint){const t=R.tint;c=blend(c,px(c,()=>[t[0],t[1],t[2]]),R.tintA||0.25,"overlay");}
  if(R.median)c=fMedian(c,{r:R.median});
  if(R.conv)c=conv(c,R.conv,1,0);
  if(R.lighten)c=px(c,(r,g,b)=>[r+R.lighten,g+R.lighten,b+R.lighten]);
  return c;
}
/* ===== Liquify ===== */
function fLiquifyAuto(s,P){
  const w=s.width,h=s.height,cx=w/2,cy=h*0.45,rad=Math.max(w,h)*(P.size/100),amt=P.amt/100;
  const mode=P.mode;
  return remap(s,(x,y)=>{
    const dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy);if(r>rad)return [x,y];
    const t=1-r/rad,a=Math.atan2(dy,dx);
    if(mode==="pucker"){const k=1-amt*0.5*t;return [cx+dx*k,cy+dy*k];}
    if(mode==="bloat"){const k=1+amt*0.5*t;return [cx+dx*k,cy+dy*k];}
    if(mode==="twirl"){const k=amt*3*t;return [cx+Math.cos(a+k)*r,cy+Math.sin(a+k)*r];}
    if(mode==="smooth"){const k=1-Math.min(0.6,t)*amt;return [cx+dx*k,cy+dy*k];}
    return [x,y];
  });
}
/* ===== أدوات متخصصة ===== */
function fHighPass(s,P){const b=gblur(s,Math.max(1,P.r)),im=c2im(s),d=im.data,bd=c2im(b).data;
  for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)d[i+k]=clamp(128+(d[i+k]-bd[i+k]),0,255);return im2c(im);}
function fOffset(s,P){const w=s.width,h=s.height,o=mk(w,h),x=ctx(o);
  x.drawImage(s,P.x,P.y);x.drawImage(s,P.x-w,P.y);x.drawImage(s,P.x,P.y-h);x.drawImage(s,P.x-w,P.y-h);return o;}
function fMaxMin(s,P){
  const w=s.width,h=s.height,r=Math.max(1,Math.round(P.r)),max=P.max,im=c2im(s),d=im.data,o=new ImageData(w,h),od=o.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let R=max?0:255,G=max?0:255,B=max?0:255;
    for(let ky=-r;ky<=r;ky++)for(let kx=-r;kx<=r;kx++){
      const xx=clamp(x+kx,0,w-1),yy=clamp(y+ky,0,h-1),j=(yy*w+xx)*4;
      if(max){R=Math.max(R,d[j]);G=Math.max(G,d[j+1]);B=Math.max(B,d[j+2]);}
      else{R=Math.min(R,d[j]);G=Math.min(G,d[j+1]);B=Math.min(B,d[j+2]);}
    }
    const i=(y*w+x)*4;od[i]=R;od[i+1]=G;od[i+2]=B;od[i+3]=d[i+3];
  }
  return im2c(o);
}
function fLensCorr(s,P){
  const w=s.width,h=s.height,cx=w/2,cy=h/2,k=P.amt/100,sc=Math.hypot(cx,cy);
  return remap(s,(x,y)=>{const dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy)/sc;
    const f=1+k*(r*r)*0.9; return [cx+dx*f,cy+dy*f];});
}
function fPerspective(s,P){
  const w=s.width,h=s.height,o=mk(w,h),x=ctx(o),k=P.amt/100;
  x.setTransform(1,0,-k*0.35,1,k*w*0.35*0.5,0);
  x.drawImage(s,0,0);x.setTransform(1,0,0,1,0,0);
  if(k){const o2=mk(w,h),x2=ctx(o2);x2.drawImage(o,0,0);
    x2.globalAlpha=Math.abs(k)*0.35;x2.drawImage(s,0,0);return o2;}
  return o;
}
function fCustom(s,P){
  const k=P.k; return conv(s,k,k.reduce((a,b)=>a+b,0)||1,0);
}
/* ===== Layer Styles ===== */
function alphaMask(c){const im=c2im(c),d=im.data,o=new ImageData(im.width,im.height),od=o.data;
  for(let i=0;i<d.length;i+=4){const a=d[i+3];od[i]=od[i+1]=od[i+2]=0;od[i+3]=a;}return im2c(o);}
function colorize(mask,hex){const o=copy(mask),x=ctx(o);x.globalCompositeOperation="source-in";x.fillStyle=hex;x.fillRect(0,0,o.width,o.height);return o;}
function fStyle(s,P){
  const w=s.width,h=s.height,st=P.style,hex=P.color,size=Math.max(1,P.size),op=P.opacity/100,dist=P.dist;
  const a=alphaMask(s);
  let out=mk(w,h),x=ctx(out);
  const push=(layer)=>{x.drawImage(layer,0,0);};
  if(st==="drop"){const sh=colorize(gblur(a,size),hex),o=mk(w,h),ox=ctx(o);
    ox.globalAlpha=op;ox.drawImage(sh,dist,dist);ox.globalAlpha=1;ox.drawImage(s,0,0);return o;}
  if(st==="inner"){
    const inv=mk(w,h),ix=ctx(inv);ix.fillStyle="#000";ix.fillRect(0,0,w,h);ix.globalCompositeOperation="destination-out";ix.drawImage(a,0,0);
    const sh=colorize(gblur(inv,size),hex),o=copy(s),ox=ctx(o);
    ox.globalCompositeOperation="source-atop";ox.globalAlpha=op;ox.drawImage(sh,dist,dist);return o;}
  if(st==="outer"){const gl=colorize(gblur(a,size),hex),o=mk(w,h),ox=ctx(o);
    ox.globalAlpha=op;ox.drawImage(gl,0,0);ox.globalAlpha=1;ox.drawImage(s,0,0);return o;}
  if(st==="innerglow"){
    const inv=mk(w,h),ix=ctx(inv);ix.fillStyle="#000";ix.fillRect(0,0,w,h);ix.globalCompositeOperation="destination-out";ix.drawImage(a,0,0);
    const gl=colorize(gblur(inv,size),hex),o=copy(s),ox=ctx(o);
    ox.globalCompositeOperation="source-atop";ox.globalAlpha=op;ox.drawImage(gl,0,0);return o;}
  if(st==="stroke"){
    const big=colorize(a,hex),o=mk(w,h),ox=ctx(o);
    for(let ang=0;ang<12;ang++){const t=ang/12*Math.PI*2;ox.globalAlpha=op;ox.drawImage(big,Math.cos(t)*size,Math.sin(t)*size);}
    ox.globalAlpha=1;ox.drawImage(s,0,0);return o;}
  if(st==="bevel"){
    const b=gblur(a,size),o=copy(s),ox=ctx(o);
    ox.globalCompositeOperation="source-atop";
    const hi=colorize(b,"#ffffff"),sh=colorize(b,"#000000");
    ox.globalAlpha=op*0.85;ox.drawImage(hi,-size*0.6,-size*0.6);
    ox.globalAlpha=op*0.75;ox.drawImage(sh,size*0.6,size*0.6);
    return o;}
  if(st==="satin"){
    const b=gblur(a,size*2),o=copy(s),ox=ctx(o);
    ox.globalCompositeOperation="source-atop";ox.globalAlpha=op*0.7;
    ox.drawImage(colorize(b,hex),-size,-size*0.5);return o;}
  if(st==="color"){const o=copy(s),ox=ctx(o);ox.globalCompositeOperation="source-atop";ox.globalAlpha=op;
    ox.fillStyle=hex;ox.fillRect(0,0,w,h);return o;}
  if(st==="gradient"){const g=mk(w,h),gx=ctx(g);const gr=gx.createLinearGradient(0,0,w,h);
    gr.addColorStop(0,hex);gr.addColorStop(1,P.color2||"#ffffff");gx.fillStyle=gr;gx.fillRect(0,0,w,h);
    const o=copy(s),ox=ctx(o);ox.globalCompositeOperation="source-atop";ox.globalAlpha=op;ox.drawImage(g,0,0);return o;}
  if(st==="pattern"){
    const p=mk(w,h),pc=ctx(p);pc.fillStyle="rgba(0,0,0,0)";pc.fillRect(0,0,w,h);
    const step=Math.max(4,size);pc.fillStyle=hex;
    if(P.pattern==="dots"){for(let y=0;y<h;y+=step)for(let xx=0;xx<w;xx+=step){pc.beginPath();pc.arc(xx,y,step*0.28,0,7);pc.fill();}}
    else{for(let y=0;y<h;y+=step)pc.fillRect(0,y,w,step*0.35);}
    const o=copy(s),ox=ctx(o);ox.globalCompositeOperation="source-atop";ox.globalAlpha=op;ox.drawImage(p,0,0);return o;}
  return s;
}


const GNAMES=["Camera Raw","Blur","Sharpen","Distort","Noise","Pixelate","Render","Stylize","Filter Gallery","Liquify","أدوات متخصصة","Layer Styles"];
const T=[];
function t(id,n,g,ar,p,f,note){T.push({id,n,g,ar,p:p||[],f,note});}
/* ---- 1 Camera Raw ---- */
t("raw","Camera Raw — لوحة التحكم",0,"١٩ تحكم في لوحة واحدة: إضاءة، تباين، إضاءات، ظلال، أبيض، أسود، حرارة، صبغة، ملمس، وضوح، ضباب، حيوية، تشبع، حدة، تقليل تشويش",[
 ["exposure",-100,100,0,"Exposure"],["contrast",-100,100,0,"Contrast"],["highlights",-100,100,0,"Highlights"],["shadows",-100,100,0,"Shadows"],
 ["whites",-100,100,0,"Whites"],["blacks",-100,100,0,"Blacks"],["temperature",-100,100,0,"Temperature"],["tint",-100,100,0,"Tint"],
 ["texture",0,100,0,"Texture"],["clarity",0,100,0,"Clarity"],["dehaze",0,100,0,"Dehaze"],["vibrance",-100,100,0,"Vibrance"],
 ["saturation",-100,100,0,"Saturation"],["sharpen",0,100,0,"Sharpening"],["nr",0,100,0,"Noise Reduction"]],fRaw,
 "Color Grading وMasking مش في اللوحة: التدرج اللوني في أداة Gradient Overlay، والتحديد بمنطقة في أداة Iris Blur/Field Blur.");
/* ---- 2 Blur ---- */
t("gaussian","Gaussian Blur",1,"صورة واضحة → تمويه ناعم",[["r",0,60,8,"نصف القطر"]],fGauss);
t("motion","Motion Blur",1,"عنصر ثابت → إحساس بالحركة",[["angle",0,180,35,"الاتجاه °"],["dist",2,120,30,"المسافة"]],fMotion);
t("radial","Radial Blur",1,"مركز → تمويه دائري أو زووم",[["amt",0,100,45,"الشدة"],["cx",0,100,50,"مركز أفقي"],["cy",0,100,50,"مركز رأسي"]],fZoom);
t("lens","Lens Blur",1,"خلفية واضحة → عزل عدسة (بوكيه)",[["r",1,40,10,"فتحة البوكيه"]],fLens);
t("field","Field Blur",1,"نقاط مختلفة → درجات عزل",[["r",1,60,14,"أقصى تمويه"],["cx",0,100,50,"نقطة الوضوح أفقياً"],["cy",0,100,35,"نقطة الوضوح رأسياً"]],fField);
t("iris","Iris Blur",1,"منطقة كاملة → عزل دائري",[["r",1,60,14,"التمويه"],["keep",0,90,30,"مساحة الوضوح %"]],fIris);
t("tiltshift","Tilt-Shift",1,"مشهد طبيعي → مجسم مصغر",[["r",1,60,12,"التمويه"],["band",5,90,30,"عرض شريط الوضوح %"],["pos",0,100,50,"مكان الشريط"]],fTiltShift);
t("path","Path Blur",1,"مسار → تمويه اتجاهي (تقريب: تمويه على مسار موجي)",[["r",1,40,8,"التمويه"],["amp",0,100,25,"انحراف المسار"],["waves",1,6,2,"عدد الموجات"]],fPath,"تقريب: مسار موجي، مش مسار بينش رسمه المستخدم.");
t("spin","Spin Blur",1,"عنصر ثابت → دوران",[["amt",0,180,40,"زاوية الدوران"],["cx",0,100,50,"المركز أفقي"],["cy",0,100,50,"المركز رأسي"]],fSpin);
t("box","Box Blur",1,"صورة → تمويه مربعات",[["r",1,30,6,"نصف القطر"]],fBox);
t("surface","Surface Blur",1,"سطح خشن → سطح أنعم (بيفصل الحواف)",[["r",1,12,4,"نصف القطر"],["th",4,80,26,"حد الفصل"]],fSurface);
t("smart","Smart Blur",1,"تفاصيل → تمويه انتقائي (بيسيب الحواف)",[["r",1,30,6,"التمويه"],["th",2,60,16,"حد الحواف"]],fSmartBlur);
/* ---- 3 Sharpen ---- */
t("sharpen","Sharpen",2,"صورة ناعمة → حدة أعلى",[["amt",0,100,40,"الشدة"]],fSharpen);
t("sharpenmore","Sharpen More",2,"حدة عادية → حدة قوية",[["amt",0,100,55,"الشدة"]],fSharpenMore);
t("sharpenedges","Sharpen Edges",2,"حواف ضعيفة → حواف أوضح",[["amt",0,100,60,"الشدة"]],fSharpenEdges);
t("unsharp","Unsharp Mask",2,"تفاصيل ناعمة → تفاصيل بارزة",[["r",1,20,3,"نصف القطر"],["amt",0,100,45,"الشدة"]],fUnsharp);
t("smartsharpen","Smart Sharpen",2,"صورة أقل حدة → حدة قابلة للتحكم",[["r",1,20,3,"نصف القطر"],["amt",0,100,50,"الشدة"],["nr",0,100,20,"تقليل التشويش"]],fSmartSharpen);
/* ---- 4 Distort ---- */
const DMODES=[["pinch","Pinch"],["spherize","Spherize"],["twirl","Twirl"],["ripple","Ripple"],["wave","Wave"],["zigzag","ZigZag"],["shear","Shear"],["polar","Polar Coordinates"],["glass","Glass"],["ocean","Ocean Ripple"],["displace","Displace"]];
t("pinch","Pinch",3,"شكل عادي → ضغط للداخل",[["amt",0,100,55,"الشدة"]],fDistort);
t("spherize","Spherize",3,"سطح مسطح → شكل كروي",[["amt",0,100,55,"الشدة"]],fDistort,"");
t("twirl","Twirl",3,"صورة عادية → دوران حلزوني",[["amt",0,100,45,"الشدة"]],fDistort,"");
t("ripple","Ripple",3,"سطح ثابت → تموجات",[["amt",0,100,45,"الشدة"]],fDistort,"");
t("wave","Wave",3,"صورة مستقيمة → موجات",[["amt",0,100,45,"الشدة"]],fDistort,"");
t("zigzag","ZigZag",3,"شكل عادي → تعرجات",[["amt",0,100,45,"الشدة"]],fDistort,"");
t("shear","Shear",3,"صورة مستقيمة → انحناء",[["amt",0,100,45,"الشدة"]],fDistort,"");
t("polar","Polar Coordinates",3,"مستطيل → شكل قطبي دائري",[["amt",0,100,45,"الشدة"]],fDistort,"");
t("glass","Glass",3,"صورة واضحة → تأثير زجاج مشوه",[["amt",0,100,45,"الشدة"]],fDistort,"");
t("ocean","Ocean Ripple",3,"سطح ثابت → تموج مائي",[["amt",0,100,45,"الشدة"]],fDistort,"");
t("displace","Displace",3,"سطح مستقيم → تشويه حسب الخامة",[["amt",0,100,45,"الشدة"]],fDistort,"تقريب: خامة ضجيج مولّدة داخل الأداة بدل ملف خامة تختاره.");
/* ---- 5 Noise ---- */
t("addnoise","Add Noise",4,"صورة نظيفة → حبيبات",[["amt",0,100,25,"الشدة"],["mono",0,1,1,"أبيض وأسود فقط"]],fAddNoise);
t("reducenoise","Reduce Noise",4,"صورة مشوشة → صورة أنظف",[["r",0,8,2,"التمويه"],["keep",0,100,30,"حفظ التفاصيل"]],fReduceNoise);
t("despeckle","Despeckle",4,"بقع صغيرة → تقليل البقع",[],fDespeckle);
t("dust","Dust & Scratches",4,"غبار وخدوش → تنظيف",[["r",1,4,1,"نصف القطر"]],fDust);
t("median","Median",4,"تفاصيل شاذة → تنعيم البقع",[["r",1,4,2,"نصف القطر"]],fMedian);
/* ---- 6 Pixelate ---- */
t("halftone","Color Halftone",6,"صورة → نقاط طباعة ملونة",[["size",3,24,7,"حجم النقطة"],["color",0,1,1,"ملون"]],fHalftone);
t("crystallize","Crystallize",6,"صورة → بلورات",[["size",4,40,10,"حجم البلورة"]],fCrystallize);
t("facet","Facet",6,"تفاصيل → مساحات لونية",[["levels",2,12,6,"عدد الدرجات"],["smooth",0,2,1,"تنعيم"]],fFacet);
t("fragment","Fragment",6,"صورة → تكرار وإزاحة",[["dist",1,40,10,"الإزاحة"],["angle",0,180,0,"الاتجاه °"]],fFragment);
t("mezzotint","Mezzotint",6,"صورة → طباعة قديمة",[["size",2,8,3,"حجم الحبيبات"]],fMezzotint);
t("mosaic","Mosaic",6,"صورة → مربعات",[["size",2,60,12,"حجم المربع"]],fMosaic);
t("pointillize","Pointillize",6,"صورة → نقاط لونية",[["size",2,16,5,"حجم النقطة"]],fPointillize);
/* ---- 7 Render ---- */
t("clouds","Clouds",7,"طبقة فارغة → سحب",[["scale",20,200,60,"حجم السحابة"]],fClouds);
t("diffclouds","Difference Clouds",7,"سحب ناعمة → سحب متباينة",[["scale",20,200,60,"حجم السحابة"]],fDiffClouds);
t("fibers","Fibers",7,"طبقة فارغة → ألياف",[["mix",0,100,100,"ظهور الألياف %"]],fFibers);
t("flare","Lens Flare",7,"صورة → وهج عدسة",[["cx",0,100,70,"الموضع أفقي"],["cy",0,100,25,"الموضع رأسي"],["size",5,120,45,"الحجم"]],fFlare);
t("lighting","Lighting Effects",7,"إضاءة عادية → إضاءة موجهة",[["cx",0,100,30,"مصدر الضوء أفقي"],["cy",0,100,20,"رأسي"],["size",10,150,60,"الانتشار"],["amt",0,100,70,"الشدة"]],fLighting);
/* ---- 8 Stylize ---- */
t("diffuse","Diffuse",8,"حواف منتظمة → تشتيت",[["amt",1,20,6,"الشدة"]],fDiffuse);
t("emboss","Emboss",8,"سطح مسطح → بروز أو حفر",[["angle",0,360,135,"اتجاه الضوء °"],["amt",0,60,8,"العمق"]],fEmboss);
t("extrude","Extrude",8,"شكل مسطح → امتداد ثلاثي الأبعاد",[["size",4,24,8,"حجم المكعب"]],fExtrude);
t("findedges","Find Edges",8,"صورة → خطوط الحواف",[["invert",0,1,0,"عكس"]],fFindEdges);
t("oilpaint","Oil Paint",8,"صورة → لوحة زيتية",[["r",1,6,3,"نصف القطر"],["levels",4,24,12,"عدد الدرجات"]],fOil);
t("solarize","Solarize",8,"صورة عادية → تأثير فوتوغرافي غير تقليدي",[["th",10,90,50,"الحد %"]],fSolarize);
t("tiles","Tiles",8,"صورة → بلاطات",[["n",2,12,4,"عدد البلاطات"],["offset",0,80,35,"الإزاحة %"]],fTiles);
t("tracecontour","Trace Contour",8,"درجات لونية → خطوط حدود",[["step",8,80,26,"خطوة الحدود"]],fTraceContour);
t("wind","Wind",8,"صورة ثابتة → خطوط حركة",[["angle",0,360,0,"الاتجاه °"],["amt",1,10,3,"الطول"]],fWind);


/* ---- 9 Filter Gallery: ٢٧ preset على نفس المحرك ---- */
function art(id,en,ar,R,note){t(id,en,8,ar,[["amt",0,100,100,"قوة الأثر"]],(s,P)=>{const k=P.amt/100;const Q={};for(const key in R)Q[key]=R[key];
  if(R.post)Q.post=Math.max(2,Math.round(2+(R.post-2)*(1.2-k*0.2)));if(R.edge)Q.edge=R.edge*k;if(R.grain)Q.grain=R.grain*k;return fArt(s,{recipe:Q});},note||"تقريب بصري في المتصفح، مش خوارزمية أدوبي نفسها.");}
art("coloredpencil","Colored Pencil","صورة → رسم أقلام ملونة",{post:6,edge:55,blur:0.6,sat:1.25,lighten:14});
art("cutout","Cutout","صورة → أشكال مسطحة",{post:4,median:1,sat:1.15,edge:22});
art("drybrush","Dry Brush","صورة → فرشاة جافة",{post:5,edge:70,conv:[0,-1,0,-1,5.6,-1,0,-1,0],sat:1.2});
art("filmgrain","Film Grain","صورة → حبيبات فيلم",{grain:16,sat:0.92,lighten:-4});
art("fresco","Fresco","صورة → رسم جداري",{post:5,blur:1.2,edge:38,median:1,tint:[120,90,60],tintA:0.18});
art("neonglow","Neon Glow","صورة → توهج نيون",{edge:80,hi:6,sat:1.7,lighten:6});
art("paintdaubs","Paint Daubs","صورة → ضربات فرشاة",{median:2,post:7,conv:[0,-1,0,-1,4.4,-1,0,-1,0],sat:1.3});
art("paletteknife","Palette Knife","صورة → سكينة رسم",{median:2,post:4,blur:0.8,sat:1.25,edge:18});
art("plasticwrap","Plastic Wrap","صورة → سطح بلاستيكي",{hi:4,edge:66,lighten:16,blur:0.8});
art("posteredges","Poster Edges","صورة → حواف بوستر",{post:5,edge:78,sat:1.2});
art("roughpastels","Rough Pastels","صورة → باستيل خشن",{post:6,grain:10,edge:30,blur:0.7,sat:1.1});
art("smudgestick","Smudge Stick","صورة → تلطيخ",{median:1,blur:1.6,sat:1.35,lighten:4});
art("sponge","Sponge","صورة → تأثير إسفنجي",{post:4,grain:14,blur:0.9,lighten:8});
art("watercolor","Watercolor","صورة → ألوان مائية",{median:2,blur:1.6,post:6,sat:1.45,lighten:10});
art("crosshatch","Crosshatch","صورة → خطوط متقاطعة",{edge:90,lighten:26,conv:[0,-1,0,-1,4.6,-1,0,-1,0]});
art("spatter","Spatter","صورة → تناثر ألوان",{grain:26,blur:1.1,post:6,lighten:8});
art("sumie","Sumi-e","صورة → حبر ياباني",{post:3,blur:1.4,sat:0.15,lighten:12,edge:26});
art("charcoal","Charcoal","صورة → فحم",{post:4,blur:1.1,grain:20,sat:0.1,edge:44});
art("chrome","Chrome","صورة → كروم",{post:3,hi:3,sat:0.5,lighten:10,conv:[0,-1.4,0,-1.4,6.6,-1.4,0,-1.4,0]});
art("graphicpen","Graphic Pen","صورة → قلم تخطيط",{post:2,edge:70,sat:0.05,lighten:30});
art("photocopy","Photocopy","صورة → تصوير ضوئي",{post:3,edge:50,sat:0.05,conv:[0,-1,0,-1,5,-1,0,-1,0]});
art("stamp","Stamp","صورة → ختم",{post:2,median:1,lighten:18,sat:0.1});
art("tornedges","Torn Edges","صورة → حواف ممزقة",{post:3,edge:60,grain:12,blur:0.7});
art("craquelure","Craquelure","سطح → تشققات",{edge:40,grain:18,lighten:-6,post:8,hi:2});
art("grain","Grain","صورة → تحبيب",{grain:24,sat:0.95});
art("stainedglass","Stained Glass","صورة → زجاج معشق",{post:4,median:2,edge:85,sat:1.5,lighten:6});
art("texturizer","Texturizer","صورة → خامة",{hi:3,grain:12,lighten:6,post:9});
/* ---- 10 Liquify ---- */
function lqTool(id,en,ar,mode){t(id,en,9,ar,[["amt",1,100,45,"الشدة"],["size",3,80,22,"حجم الفرشاة %"]],(s,P)=>{
  if(mode==="face"){return fFace(s,P);} return fLiquifyAuto(s,{mode,amt:P.amt,size:P.size});},
  mode==="face"?"تقريب: بيلاقي منطقة الجلد ويظبطها، مش بيقرا ملامح زي أدوبي.":"فرشاة تفاعلية كمان — اختار Liquify Brush وارسم بإصبعك.");}
lqTool("lqwarp","Forward Warp","دفع أجزاء الصورة → اتجاه جديد","warp");
lqTool("lqreconstruct","Reconstruct","شكل معدل → استعادة الأصل","reconstruct");
lqTool("lqsmooth","Smooth","تشوهات → انتقالات أنعم","smooth");
lqTool("lqtwirl","Twirl (Liquify)","منطقة ثابتة → دوران","twirl");
lqTool("lqpucker","Pucker","منطقة عادية → ضغط للداخل","pucker");
lqTool("lqbloat","Bloat","منطقة عادية → توسع للخارج","bloat");
lqTool("lqpush","Push Left","بكسلات → إزاحة جانبية","push");
lqTool("freeze","Freeze Mask","منطقة مكشوفة → منطقة محمية","freeze");
lqTool("thaw","Thaw Mask","منطقة محمية → منطقة قابلة للتعديل","thaw");
lqTool("faceaware","Face-Aware Liquify","وجه → تحكم في عناصر الوجه","face");
function fFace(s,P){
  const w=s.width,h=s.height,im=c2im(s),d=im.data;
  let x0=w,y0=h,x1=0,y1=0,n=0;
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){const i=(y*w+x)*4,r=d[i],g=d[i+1],b=d[i+2];
    if(r>95&&g>40&&b>20&&r>g+15&&r>b+15&&Math.abs(g-b)<60){n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
  if(n<w*h*0.004)return copy(s);
  const cx=(x0+x1)/2,cy=(y0+y1)/2,rad=Math.max(x1-x0,y1-y0)*0.55,amt=P.amt/100;
  const o=remap(s,(x,y)=>{const dx=x-cx,dy=y-cy,r=Math.hypot(dx,dy);if(r>rad)return [x,y];
    const t=1-r/rad,k=1-amt*0.18*t;return [cx+dx*k, cy+dy*k*(1+amt*0.1*t)];});
  const sm=gblur(o,Math.max(1,rad*0.03)),oi=c2im(o),od=oi.data,sd=c2im(sm).data;
  for(let y=Math.floor(y0);y<y1;y++)for(let x=Math.floor(x0);x<x1;x++){
    const i=(y*w+x)*4,sk=amt*0.35;for(let k2=0;k2<3;k2++)od[i+k2]=od[i+k2]*(1-sk)+sd[i+k2]*sk;}
  return im2c(oi);
}
/* ---- 11 أدوات متخصصة ---- */
t("neural","Neural Filters",10,"صورة عادية → معالجة ذكية (تقريب: تحسين تلقائي + تنعيم بشرة + حدة)",[["amt",0,100,60,"الشدة"]],(s,P)=>{
  const a=P.amt/100;let c=fRaw(s,{exposure:6*a,contrast:8*a,highlights:-10*a,shadows:14*a,whites:0,blacks:0,temperature:3*a,tint:0,texture:0,clarity:10*a,dehaze:4*a,vibrance:12*a,saturation:2*a,sharpen:25*a,nr:12*a});
  return c;},"مش موديل ذكاء اصطناعي — تحسين تلقائي محسوب. الحقيقي: Google Flow / Nano Banana.");
t("vanish","Vanishing Point",10,"سطح عادي → منظور مطابق",[["amt",-100,100,45,"ميل المنظور"]],fPerspective,"تقريب: ميل منظوري، مش شبكة Vanishing Point الكاملة.");
t("lenscorr","Lens Correction",10,"تشوه عدسة → تصحيح",[["amt",-100,100,40,"التصحيح"]],fLensCorr);
t("adaptive","Adaptive Wide Angle",10,"تشوه واسع → خطوط أكثر استقامة",[["amt",-100,100,35,"الاستقامة"]],fPerspective,"تقريب: تصحيح منظوري عام.");
t("highpass","High Pass",10,"صورة → استخراج الحواف",[["r",1,40,6,"نصف القطر"]],fHighPass);
t("offset","Offset",10,"صورة → إزاحة مكانية",[["x",-400,400,60,"أفقي"],["y",-400,400,60,"رأسي"]],fOffset);
t("maximum","Maximum",10,"مناطق فاتحة → توسع",[["r",1,8,2,"نصف القطر"]],(s,P)=>fMaxMin(s,{r:P.r,max:true}));
t("minimum","Minimum",10,"مناطق داكنة → توسع",[["r",1,8,2,"نصف القطر"]],(s,P)=>fMaxMin(s,{r:P.r,max:false}));
t("custom","Custom",10,"صورة → معالجة بمعادلة مخصصة",[["amt",0,100,50,"الشدة"]],(s,P)=>{const a=P.amt/100;
  const k=[0,-a,0,-a,1+4*a,-a,0,-a,0];return conv(s,k,1,0);},"مصفوفة ٣×٣ بسيطة (حدة/حواف).");
/* ---- 12 Layer Styles ---- */
const STYLES=[["drop","Drop Shadow","عنصر → ظل خارجي"],["inner","Inner Shadow","عنصر → ظل داخلي"],["outer","Outer Glow","عنصر → توهج خارجي"],
["innerglow","Inner Glow","عنصر → توهج داخلي"],["bevel","Bevel & Emboss","نص مسطح → نص بارز"],["satin","Satin","عنصر → انعكاس داخلي"],
["color","Color Overlay","عنصر → لون موحد"],["gradient","Gradient Overlay","عنصر → تدرج لوني"],["pattern","Pattern Overlay","عنصر → خامة"],["stroke","Stroke","عنصر → إطار"]];
STYLES.forEach(([k,en,ar])=>{
  const p=[["color","color","#C8913E","اللون"],["size",0,40,k==="stroke"?3:10,"الحجم"],["opacity",0,100,80,"الشفافية %"]];
  if(k==="drop"||k==="inner")p.push(["dist",-40,40,8,"الإزاحة"]);
  if(k==="gradient")p.push(["color2","color","#FDFEFE","اللون التاني"]);
  if(k==="pattern")p.push(["pattern","sel",[["dots","نقاط"],["lines","خطوط"]],"dots","الشكل"]);
  t("ls_"+k,en,11,ar,p,(s,P)=>fStyle(s,Object.assign({style:k},P)),"محتاج صورة بخلفية شفافة (PNG). زرار «شكل بخلفية شفافة» بيجهزلك واحدة للتجربة.");
});
