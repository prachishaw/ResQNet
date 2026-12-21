import {useEffect,useState} from 'react';
export function useDemoLocationChannel(requestId, role, position) {
 const [remotePosition,setRemotePosition]=useState(null);
 useEffect(()=>{
  if(!requestId)return;
  const key=`rq_live_location_${requestId}`;
  let channel;
  try{channel=new BroadcastChannel(`resqnet:${requestId}`);channel.onmessage=e=>{if(e.data?.type==='position')setRemotePosition(e.data.position)}}catch{}
  const onStorage=e=>{if(e.key===key&&e.newValue){try{setRemotePosition(JSON.parse(e.newValue))}catch{}}};
  window.addEventListener('storage',onStorage);
  if((role==='Volunteer'||role==='Requester')&&position){const payload={lat:position.lat,lng:position.lng,updatedAt:Date.now()};try{localStorage.setItem(key,JSON.stringify(payload));channel?.postMessage({type:'position',position:payload})}catch{}}
  return()=>{window.removeEventListener('storage',onStorage);channel?.close()};
 },[requestId,role,position?.lat,position?.lng]);
 return remotePosition;
}
