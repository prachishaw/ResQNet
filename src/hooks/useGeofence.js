import { useEffect, useState } from 'react';
import { haversine } from '../services/routing';
export function useGeofence(current, target, radius = 30) {
 const [inside,setInside] = useState(false);
 useEffect(()=>{ if(current&&target) setInside(haversine(current,target)*1000<=radius); else setInside(false); },[current?.lat,current?.lng,target?.lat,target?.lng,radius]);
 return inside;
}
