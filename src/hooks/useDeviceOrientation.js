import {useCallback,useEffect,useRef,useState} from 'react';
export function useDeviceOrientation() {
 const [heading,setHeading] = useState(null);
 const handlerRef=useRef(null);
 const supported = typeof window !== 'undefined' && ('DeviceOrientationEvent' in window);
 const enable = useCallback(async () => {
  if(!supported)return false;
  try {
   if(typeof DeviceOrientationEvent.requestPermission === 'function') {
    const result = await DeviceOrientationEvent.requestPermission();
    if(result !== 'granted') return false;
   }
   if(handlerRef.current)window.removeEventListener('deviceorientation',handlerRef.current);
   handlerRef.current = e => setHeading(e.webkitCompassHeading ?? (e.alpha == null ? null : 360 - e.alpha));
   window.addEventListener('deviceorientation',handlerRef.current);
   return true;
  } catch { return false; }
 },[supported]);
 useEffect(()=>()=>{if(handlerRef.current)window.removeEventListener('deviceorientation',handlerRef.current)},[]);
 return { heading,supported,enable };
}
