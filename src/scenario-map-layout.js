// 全国剧本地图覆盖物的纯几何布局：不访问 DOM，也不持有战局或场景状态。
(function(root){
  'use strict';

  const cellSize=128,armyScale=.72,armyCandidates=[[0,0],[0,65],[0,-65],[-145,0],[145,0],[-145,65],[145,65],[-145,-65],[145,-65]];
  const transportScale=.72,transportCandidates=[[0,0],[0,42],[0,-42],[-118,0],[118,0],[-118,42],[118,42],[-118,-42],[118,-42]];
  const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  const boxCells=box=>{
    const keys=[];
    for(let x=Math.floor(box.x/cellSize);x<=Math.floor((box.x+box.w)/cellSize);x++)
      for(let y=Math.floor(box.y/cellSize);y<=Math.floor((box.y+box.h)/cellSize);y++)keys.push(`${x}:${y}`);
    return keys;
  };

  function layoutArmies(armies,pointOf){
    const occupied=[],grid=new Map();
    const insert=box=>{for(const key of boxCells(box)){if(!grid.has(key))grid.set(key,[]);grid.get(key).push(box);}};
    const collides=box=>occupied.length<12
      ?occupied.some(other=>overlap(box,other))
      :boxCells(box).some(key=>(grid.get(key)||[]).some(other=>overlap(box,other)));
    return armies.map((a,index)=>{
      const anchor=pointOf(a);let offset;
      for(const [dx,dy] of armyCandidates){
        const box={x:anchor.x+(20+dx)*armyScale-5,y:anchor.y+(-54+dy)*armyScale-5,w:110*armyScale+10,h:39*armyScale+10};
        if(!collides(box)){offset={dx,dy,box};break;}
      }
      if(!offset){
        const dx=(index%2?1:-1)*145*Math.ceil(index/2),dy=65;
        offset={dx,dy,box:{x:anchor.x+(20+dx)*armyScale-5,y:anchor.y+(-54+dy)*armyScale-5,w:110*armyScale+10,h:39*armyScale+10}};
      }
      occupied.push(offset.box);
      if(occupied.length===12)for(const box of occupied)insert(box);
      else if(occupied.length>12)insert(offset.box);
      return {a,anchor,dx:offset.dx,dy:offset.dy,box:offset.box};
    });
  }

  function layoutTransports(list,pointOf,obstacles=[]){
    const boxes=obstacles.slice();
    const boxOf=(anchor,dx,dy)=>({x:anchor.x+(20+dx)*transportScale-5,y:anchor.y+(-34+dy)*transportScale-5,w:92*transportScale+10,h:25*transportScale+10});
    return list.map((t,index)=>{
      const anchor=pointOf(t);let offset;
      for(const [dx,dy] of transportCandidates){
        const box=boxOf(anchor,dx,dy);
        if(!boxes.some(other=>overlap(box,other))){offset={dx,dy,box};break;}
      }
      if(!offset){
        const dx=(index%2?1:-1)*118*Math.ceil(index/2),dy=42;
        offset={dx,dy,box:boxOf(anchor,dx,dy)};
      }
      boxes.push(offset.box);
      return {t,anchor,dx:offset.dx,dy:offset.dy};
    });
  }

  const api=Object.freeze({layoutArmies,layoutTransports});
  if(typeof module!=='undefined')module.exports=api;
  root.ScenarioMapLayout=api;
})(typeof globalThis!=='undefined'?globalThis:this);
