import React,{useEffect,useMemo,useState} from 'react';
import {MapContainer,TileLayer,Marker,Polyline,Circle,useMap} from 'react-leaflet';
import L from 'leaflet';
import {Compass,Navigation,MapPin,Route,ShieldAlert,Hospital,Flame,ShieldCheck,Phone,LocateFixed} from 'lucide-react';
import {useWatchPosition} from '../../hooks/useWatchPosition';
import {useDeviceOrientation} from '../../hooks/useDeviceOrientation';
import {useGeofence} from '../../hooks/useGeofence';
import {useDemoLocationChannel} from '../../hooks/useDemoLocationChannel';
import {getDrivingRoute,mapLinks,haversine} from '../../services/routing';
import {loadNearbyResources} from '../../services/resources';
import GoldenHourClock from '../GoldenHourClock';
const victimIcon=new L.DivIcon({className:'field-pin',html:'<span>!</span>',iconSize:[30,30],iconAnchor:[15,15]});
const bearingTo=(a,b)=>{const rad=n=>n*Math.PI/180;const y=Math.sin(rad(b.lng-a.lng))*Math.cos(rad(b.lat));const x=Math.cos(rad(a.lat))*Math.sin(rad(b.lat))-Math.sin(rad(a.lat))*Math.cos(rad(b.lat))*Math.cos(rad(b.lng-a.lng));return (Math.atan2(y,x)*180/Math.PI+360)%360;};
const volunteerIcon=new L.DivIcon({className:'volunteer-pin',html:'<span>V</span>',iconSize:[28,28],iconAnchor:[14,14]});
function FitRoute({route,target}){const map=useMap();useEffect(()=>{if(route?.coordinates?.length)map.fitBounds(route.coordinates,{padding:[32,32]});else if(target)map.setView([target.lat,target.lng],15);},[route,target,map]);return null;}
export default function FieldOpsPanel({request,role,onArrived=()=>{},onToggleSharing=()=>{},notify=()=>{}}){
 const {position,status,start}=useWatchPosition(); const {heading,supported,enable}=useDeviceOrientation();
 const [route,setRoute]=useState(null),[resources,setResources]=useState([]),[resourceLayer,setResourceLayer]=useState(false),[resourceSource,setResourceSource]=useState('');
 const accepted=Boolean(request&&request.volunteer==='You'&&request.locationSharing!==false);
 const remotePosition=useDemoLocationChannel(request?.id,role,request?.locationSharing===false?null:position);
 const exact=accepted||role==='Requester'||role==='Admin';
 const target=exact&&request?.lat&&request?.lng?{lat:request.lat,lng:request.lng}:request?{lat:request.lat+0.0018,lng:request.lng-0.0018}:null;
 const incidentPoint=role==='Volunteer'&&accepted&&remotePosition?remotePosition:target;
 const distance=position&&incidentPoint?haversine(position,incidentPoint)*1000:null;
 const arrowHeading=position&&incidentPoint?bearingTo(position,incidentPoint)-(heading||0):heading||0;
 const arrived=useGeofence(position,accepted?incidentPoint:null,30);
 useEffect(()=>{let live=true;if(position&&accepted&&incidentPoint){getDrivingRoute(position,incidentPoint).then(r=>{if(live)setRoute(r)});}return()=>{live=false}},[position?.lat,position?.lng,incidentPoint?.lat,incidentPoint?.lng,accepted,request?.id]);
 useEffect(()=>{let live=true;if(resourceLayer&&position){loadNearbyResources(position,3500).then(r=>{if(live){setResources(r.items);setResourceSource(r.source)}})}return()=>{live=false}},[resourceLayer,position?.lat,position?.lng]);
 const links=target?mapLinks(target):null;
 if(!request)return <section className="field-ops-card"><div className="field-ops-head"><span className="eyebrow">FIELD OPERATIONS</span><b>Location sharing is ready when an assignment is accepted.</b></div><p>Before acceptance, the volunteer workspace should show only a coarse area. Exact incident coordinates are hidden until assignment.</p><span className="privacy-chip"><ShieldCheck size={14}/> Privacy-first reveal · Demo</span></section>;
 return <section className="field-ops-card">
  {(request.category==='Accident'||request.category==='Medical Assistance')&&<GoldenHourClock createdAt={request.createdAt}/>}
  <div className="field-ops-head"><div><span className="eyebrow">VOLUNTEER FIELD VIEW</span><h3>{accepted?'Mission navigation':'Approximate incident area'}</h3><p>{role==='Requester'?'Your incident location is shared with the accepted volunteer in this browser demo.':accepted?'Exact pin revealed because this demo assignment is accepted.':'Exact location, address and landmark are hidden until acceptance.'}</p></div><span className={`gps-chip ${status==='locked'?'is-locked':''}`}><i/>{status==='locked'?`GPS ±${Math.round(position.accuracy)} m`:status==='searching'?'Searching GPS':'GPS not locked'}</span></div>
  <div className="field-map"><MapContainer center={[incidentPoint.lat,incidentPoint.lng]} zoom={accepted?16:14} scrollWheelZoom style={{height:300,width:'100%'}}><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"/><Marker position={[incidentPoint.lat,incidentPoint.lng]} icon={victimIcon}/>{!accepted&&<Circle center={[incidentPoint.lat,incidentPoint.lng]} radius={300} pathOptions={{color:'#e7a94b',fillOpacity:.14,weight:2,dashArray:'5 6'}}/>}{accepted&&position&&<Marker position={[position.lat,position.lng]} icon={volunteerIcon}/ >}{role==='Requester'&&request.locationSharing!==false&&remotePosition&&<Marker position={[remotePosition.lat,remotePosition.lng]} icon={volunteerIcon}/ >}{accepted&&route&&<Polyline positions={route.coordinates} pathOptions={{color:'#31d5b2',weight:5,opacity:.85}}/>}{resourceLayer&&resources.map(r=><Circle key={r.id} center={[r.lat,r.lng]} radius={28} pathOptions={{color:r.type==='hospital'?'#42c6ad':r.type==='police'?'#65a5ff':'#f2ae50',fillOpacity:.8}}/>)}<FitRoute route={route} target={incidentPoint}/></MapContainer></div>
  {!accepted&&role!=='Requester'?<div className="privacy-lock"><ShieldCheck size={17}/><div><b>Approximate zone only · 300 m radius</b><small>Accept this incident from Available Requests to reveal exact pin and directions.</small></div></div>:<>
   <div className="field-meta"><span><MapPin size={15}/>{request.location||'Address not available'}</span><span><Route size={15}/>{route?`${route.distanceKm.toFixed(1)} km · ${Math.max(1,Math.round(route.durationMin))} min`:'Calculating route…'}</span></div>
   <div className="field-actions"><a className="btn secondary" href={links.google} target="_blank" rel="noreferrer">Google Maps</a><a className="btn secondary" href={links.apple} target="_blank" rel="noreferrer">Apple Maps</a><a className="btn secondary" href={links.osm} target="_blank" rel="noreferrer">OpenStreetMap</a></div>
   <div className="compass-panel"><div className="compass-disc" style={{'--heading':`${arrowHeading}deg`}}><Navigation size={27}/></div><div><b>{distance!==null?`Incident is ${Math.round(distance)} m away`:'Enable GPS for live distance'}</b><small>{supported?'Device compass available where permission is granted.':'Compass unsupported. Use the map and navigation links.'}</small><button className="text-action" onClick={async()=>{const ok=await enable();notify(ok?'Compass enabled where supported.':'Compass permission unavailable.')}}><Compass size={14}/> Enable compass</button></div></div>
   <div><small className="muted">Share your current GPS position with this incident's demo channel. Permission is requested by your browser.</small><button className="btn secondary" onClick={start}><LocateFixed size={15}/> Update my GPS position</button></div>
   {arrived&&<div className="arrival-prompt"><b>You're within 30 m of the incident.</b><button className="btn primary" onClick={onArrived}>Mark as Arrived</button></div>}
   <label className="resource-toggle"><input type="checkbox" checked={resourceLayer} onChange={e=>setResourceLayer(e.target.checked)}/> <Hospital size={16}/> Nearby hospitals, police, fire and pharmacy layer</label>{resourceLayer&&<small className="muted">{resourceSource||'Loading resources…'} · Verify availability by phone.</small>}
   {role==='Requester'&&<div className="privacy-lock"><ShieldCheck size={17}/><div><b>Location sharing: {request.locationSharing===false?'OFF':'ON'}</b><small>{remotePosition&&request.locationSharing!==false?`Volunteer is approximately ${Math.max(1,Math.round(haversine(remotePosition,incidentPoint)/25*60))} min away (illustrative).`:'Volunteer live location appears here when their demo device publishes GPS.'}</small></div><button className="btn secondary small-btn" onClick={onToggleSharing}>{request.locationSharing===false?'Turn sharing on':'Turn sharing off'}</button></div>}
  </>}
  <p className="prototype-disclaimer"><ShieldAlert size={14}/> ResQNet is a prototype. In a real emergency call 112.</p>
 </section>;
}
