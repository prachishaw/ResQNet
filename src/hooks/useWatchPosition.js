import { useCallback, useEffect, useRef, useState } from 'react';
export function useWatchPosition() {
  const [position,setPosition] = useState(null), [status,setStatus] = useState('idle'), [error,setError] = useState('');
  const watchId = useRef(null);
  const stop = useCallback(() => { if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current); watchId.current = null; },[]);
  const start = useCallback(() => {
    if (!navigator.geolocation) { setStatus('unsupported'); setError('This browser does not support GPS.'); return; }
    stop(); setStatus('searching'); setError('');
    const onSuccess = p => { setPosition({ lat:p.coords.latitude, lng:p.coords.longitude, accuracy:p.coords.accuracy, timestamp:p.timestamp }); setStatus(p.coords.accuracy <= 50 ? 'locked' : 'approximate'); };
    const onError = e => { setStatus(e.code===1?'denied':'error'); setError(e.code===1?'Location permission was denied.':e.code===3?'GPS request timed out.':'Current location is unavailable.'); };
    navigator.geolocation.getCurrentPosition(onSuccess,onError,{enableHighAccuracy:true,maximumAge:0,timeout:15000});
    watchId.current = navigator.geolocation.watchPosition(onSuccess,onError,{ enableHighAccuracy:true, maximumAge:0, timeout:20000 });
  },[stop]);
  useEffect(()=>()=>stop(),[stop]);
  return { position,status,error,start,stop };
}
