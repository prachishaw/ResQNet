import { useEffect, useRef, useState } from 'react';
export function useCrashDetection({ enabled=false, sensitivity=2.8, onPossibleCrash }={}) {
 const [countdown,setCountdown] = useState(0);
 const lastMovementAt=useRef(0), fired=useRef(false), stillTimer=useRef(null);
 useEffect(()=>{
  if(!enabled || !('DeviceMotionEvent' in window)) return;
  fired.current=false;
  const handler=e=>{
   const gravity=e.accelerationIncludingGravity;
   if(!gravity)return;
   const g=Math.sqrt((gravity.x||0)**2+(gravity.y||0)**2+(gravity.z||0)**2)/9.80665;
   const linear=e.acceleration;
   const movement=linear?Math.sqrt((linear.x||0)**2+(linear.y||0)**2+(linear.z||0)**2):0;
   if(movement>1.2)lastMovementAt.current=Date.now();
   if(g>=sensitivity){
    lastMovementAt.current=Date.now();
    clearTimeout(stillTimer.current);
    stillTimer.current=setTimeout(()=>{
      if(Date.now()-lastMovementAt.current>=1200&&!fired.current){fired.current=true;setCountdown(10);onPossibleCrash?.();}
    },1400);
   }
  };
  window.addEventListener('devicemotion',handler);
  return()=>{window.removeEventListener('devicemotion',handler);clearTimeout(stillTimer.current)};
 },[enabled,sensitivity,onPossibleCrash]);
 useEffect(()=>{if(!countdown)return;const id=setInterval(()=>setCountdown(v=>Math.max(0,v-1)),1000);return()=>clearInterval(id)},[countdown]);
 return { countdown,setCountdown,unsupported:typeof window!=='undefined'&&!('DeviceMotionEvent'in window) };
}
