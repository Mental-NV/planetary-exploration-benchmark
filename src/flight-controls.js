export function setupPanel(){
 const panelToggle=document.querySelector('#panel-toggle'),panelBody=document.querySelector('#panel-body'),panelAction=document.querySelector('#panel-action');
 const seedEntry=document.querySelector('#seed-entry');
 function expandPanel(expanded){
  seedEntry.hidden=panelBody.hidden=!expanded;
  panelToggle.setAttribute('aria-expanded',String(expanded));
  panelAction.textContent=expanded?'− Collapse':'+ Expand';
 }
 panelToggle.addEventListener('click',()=>expandPanel(panelBody.hidden));
 const compact=window.matchMedia?.('(max-width:560px), (max-width:760px) and (max-height:360px)');
 if(compact){
  const panel=panelToggle.closest('aside');
  const fitPanel=()=>{
   panel.classList.toggle('compact',compact.matches);
   // Keep the whole tab sequence available during a resize, including
   // when focus is on one of the always-visible flight buttons.
   expandPanel(!compact.matches||(!panelBody.hidden&&panel.contains(document.activeElement)));
  };
  fitPanel();
  compact.addEventListener('change',fitPanel);
 }
 return panelToggle;
}

const motionKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e','q',' ','control','shift']);

// Own DOM focus and input lifetimes here. Flight state stays in the controller.
export function bindFlightControls(canvas,panelToggle,keys,actions){
 let drag=null,canvasEngaged=false;
 const {isLocal,scheduleMotion}=actions;
 canvas.addEventListener('pointerdown',e=>{canvas.focus({preventScroll:true});canvasEngaged=true;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{
  if(!drag||!actions.canLook())return;
  actions.look(e.clientX-drag[0],e.clientY-drag[1]);
  drag=[e.clientX,e.clientY];
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null;});
 function releaseControls(){
  keys.clear();
  drag=null;
  canvasEngaged=false;
 }
 canvas.addEventListener('blur',releaseControls);
 window.addEventListener('blur',releaseControls);
 // Global motion shortcuts can be held when entering the console without a canvas blur.
 window.addEventListener('focusin',e=>{if(e.target!==canvas)releaseControls();});
 canvas.addEventListener('wheel',e=>{e.preventDefault();actions.zoom(e.deltaY);},{passive:false});
 window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)return;
  const key=e.key.toLowerCase();
  // Held keys are sampled by navTick. A repeat after blur must not start a new press.
  if(e.repeat){
   if(isLocal()&&motionKeys.has(key))e.preventDefault();
   return;
  }
  if(key==='h'){document.body.classList.toggle('hud-hidden');return;}
  if(actions.contextLost())return;
  if(key==='r'){actions.reset();return;}
  if(key==='c'){actions.startTour();return;}
  if(key==='escape'&&actions.inTour()){actions.endTour();return;}
  if(key==='escape'&&(e.target===canvas||document.body.classList.contains('hud-hidden'))){
   document.body.classList.remove('hud-hidden');
   panelToggle.focus();return;
  }
  if(key==='f'){(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});return;}
  if(key==='p'){
   if(actions.inFlight())actions.startFlight();
   else {drag=null;actions.togglePause();}
   return;
  }
  if(key==='o'&&isLocal()&&actions.inGlobalFlight()){actions.returnToOrbit();return;}
  if(key==='tab'&&!e.shiftKey&&canvasEngaged&&e.target===canvas&&(isLocal()||actions.inOrbit())){
   e.preventDefault();
   if(!isLocal())actions.startFlight();
   else if(!actions.inGlobalFlight())actions.toggleContact();
   return;
  }
  if(!isLocal()||!motionKeys.has(key))return;
  e.preventDefault();keys.add(key);scheduleMotion();
 });
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
}
