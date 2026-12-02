// Clip the drag segment against the packet in its own rotated coordinate system.
function crosses(a,b,p){
 const c=Math.cos(p.angle),s=Math.sin(p.angle);
 const x=(a.x-p.x)*c+(a.y-p.y)*s,y=(a.y-p.y)*c-(a.x-p.x)*s;
 const dx=(b.x-a.x)*c+(b.y-a.y)*s,dy=(b.y-a.y)*c-(b.x-a.x)*s;
 let enter=0,leave=1;
 for(const [start,delta,radius] of [[x,dx,15],[y,dy,39]]){
  if(Math.abs(delta)<1e-7){if(Math.abs(start)>radius)return false;continue;}
  const lo=(-radius-start)/delta,hi=(radius-start)/delta;
  enter=Math.max(enter,Math.min(lo,hi));leave=Math.min(leave,Math.max(lo,hi));
 }
 return enter<=leave;
}
export class ChuruFlight{
 constructor(random){this.random=random;this.packets=[];this.next=0;this.wave=0;}
 update(dt){
  this.next-=dt;
  if(this.next<=0){
   const count=this.wave++%3===2?3:2;
   for(let i=0;i<count;i++){
    const x=55+(250/(count-1))*i+(this.random()-.5)*30;
    this.packets.push({x,y:650+i*14,vx:(180-x)*(.42+this.random()*.34),vy:-740-this.random()*100,
     angle:(this.random()-.5)*.7,spin:(this.random()-.5)*3,cut:false,split:0});
   }
   this.next=.85;
  }
  for(const p of this.packets){
   p.x+=p.vx*dt;p.vy+=1050*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt;
   if(p.cut)p.split+=dt;
  }
  this.packets=this.packets.filter(p=>p.y<710&&p.split<.42);
 }
 slice(a,b){
  if(Math.hypot(b.x-a.x,b.y-a.y)<1)return [];
  const hits=this.packets.filter(p=>!p.cut&&p.y<622&&crosses(a,b,p));
  for(const p of hits)p.cut=true;
  return hits;
 }
}
