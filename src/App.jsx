import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {Activity,AlertTriangle,Ambulance,ArrowUpRight,Bell,CheckCircle2,ChevronDown,Command,Flame,HeartHandshake,LayoutDashboard,LifeBuoy,LogOut,MapPin,Menu,Mic,Moon,Plus,Radio,Search,ShieldCheck,Siren,Sun,Users,Volume2,VolumeX,X,Phone,Clock3,ClipboardList,Settings,UserRound,Navigation, Sparkles} from 'lucide-react';
import {useLocalStorage} from './hooks/useLocalStorage';import {useOnlineStatus} from './hooks/useOnlineStatus';import {useHotkeys} from './hooks/useHotkeys';
import {categories,initialRequests,initialVolunteers} from './data/demo';import {Card,Badge,EmptyState,ProgressRing} from './components/UI';import CommandPalette from './components/CommandPalette';import RadarMap from './features/RadarMap';import LocationPicker from './features/location/LocationPicker';import FieldOpsPanel from './features/location/FieldOpsPanel';import SafeJourney from './features/SafeJourney';import GoldenHourClock from './features/GoldenHourClock';import EscalationLadder from './features/EscalationLadder';import IncidentReplay from './features/IncidentReplay';import MissionRoom from './features/MissionRoom';import {supabase} from './supabase';
const steps = ['Reported', 'Volunteer Assigned', 'On The Way', 'Arrived', 'In Progress', 'Resolved'];
const severityFor=c=>c==='Fire'||c==='Accident'?'High':c==='Medical Assistance'?'Medium':'Low';
const tips={'Medical Assistance':['Keep the person comfortable and monitor their condition.','Do not give food, drink or medication unless directed by a professional.','Contact emergency medical services for urgent symptoms.'],'Accident':['Keep a safe distance from traffic and hazards.','Do not move an injured person unless there is immediate danger.','Share the exact location with emergency services.'],'Fire':['Move away from smoke and flames immediately.','Do not use lifts during a fire.','Call the fire service from a safe location.'],'Rescue':['Do not enter unstable structures or hazardous areas.','Keep access routes clear for trained responders.','Share hazards and last-known location.'],'Lost Person':['Share last-known location and a recent description.','Preserve relevant messages or contact details.','Contact local authorities if someone may be at risk.'],'General Emergency':['Move to a safer location if possible.','Avoid creating additional risks for yourself or others.','Contact the appropriate professional service.']};
function App({ user, profile }) {
 const role = profile.role.charAt(0).toUpperCase() + profile.role.slice(1);
 const currentHour = new Date().getHours();

 const greeting =
  currentHour < 12
    ? 'Good morning'
    : currentHour < 17
    ? 'Good afternoon'
    : 'Good evening';

 const displayName =
  profile?.full_name ||
  user?.user_metadata?.full_name ||
  'User';

 const userInitial = displayName.charAt(0).toUpperCase();
 const [page,setPage]=useState('Overview'),[requests,setRequests]=useLocalStorage('rq_requests',initialRequests),[volunteers,setVolunteers]=useLocalStorage('rq_volunteers',initialVolunteers),[theme,setTheme]=useLocalStorage('rq_theme','dark'),[availability,setAvailability]=useLocalStorage('rq_available',true);
 const [query,setQuery]=useState(''),[toast,setToast]=useState(''),[palette,setPalette]=useState(false),[drawer,setDrawer]=useState(false),[showRequest,setShowRequest]=useState(false),[step,setStep]=useState(0),[selected,setSelected]=useState(null),[showTips,setShowTips]=useState(false),[showNotices,setShowNotices]=useState(false),[sound,setSound]=useLocalStorage('rq_sound',false),[holding,setHolding]=useState(false),[holdProgress,setHoldProgress]=useState(0),[form,setForm]=useState({category:categories[0],description:'',location:'',priority:'Medium',lat:22.5726,lng:88.3639,accuracy:null,plusCode:'',landmark:'',highway:'',locationSource:'manual'}),[offlineQueue,setOfflineQueue]=useLocalStorage('rq_queue',[]),[expandedMatch,setExpandedMatch]=useState(''),[photoPreview,setPhotoPreview]=useState(''),[photoName,setPhotoName]=useState(''),[blurEvidence,setBlurEvidence]=useState(false);const logoTap=React.useRef({count:0,at:0});
 const online=useOnlineStatus();
 const [cloudRequests, setCloudRequests] = useState([]);
 const [myCloudAssignments, setMyCloudAssignments] = useState([]);
 const [myCloudRequests, setMyCloudRequests] = useState([]);
 const [notifications, setNotifications] = useState([]);
 const [cloudLoading, setCloudLoading] = useState(false);

 const loadCloudRequests = async () => {
  if (!supabase || role !== 'Volunteer') return;

  setCloudLoading(true);

  const { data, error } = await supabase.rpc('get_available_requests');

  if (error) {
    notify(`Could not load requests: ${error.message}`);
  } else {
    setCloudRequests(data || []);
  }

  setCloudLoading(false);
 };

 const loadMyAssignments = async () => {
  if (!supabase || role !== 'Volunteer') return;

  setCloudLoading(true);

  const { data, error } = await supabase.rpc('get_my_assignments');

  if (error) {
    notify(`Could not load assignments: ${error.message}`);
  } else {
    setMyCloudAssignments(data || []);
  }

  setCloudLoading(false);
 };

 const loadMyRequests = async () => {
  if (!supabase || role !== 'Requester') return;

  const { data, error } = await supabase
    .from('emergency_requests')
    .select('*')
    .eq('requester_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    notify(`Could not load your requests: ${error.message}`);
    return;
  }

  setMyCloudRequests(data || []);
 };

 const loadNotifications = async () => {
  if (!supabase || !user?.id) return;

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  console.log('Notifications fetched:', data);
  if (error) {
    console.error('Notification loading failed:', error.message);
    return;
  }

  setNotifications(data || []);
 };

 useEffect(() => {
  if (role === 'Volunteer') {
    loadCloudRequests();
    loadMyAssignments();
  }

  if (role === 'Requester') {
    loadMyRequests();
  }
 }, [role, user.id]);

 useEffect(() => {
  if (role === 'Requester' && user?.id) {
    loadNotifications();
  }
 }, [role, user?.id]);

 useEffect(() => {
  if (!supabase || role !== 'Requester' || !user?.id) {
    return;
  }

  const channel = supabase
    .channel(`request-updates-${user.id}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'emergency_requests',
        filter: `requester_id=eq.${user.id}`
      },
      (payload) => {
        console.log('Emergency request updated:', payload);
        loadMyRequests();
      }
    )
    .subscribe((status) => {
      console.log('Realtime connection:', status);
    });

  return () => {
    supabase.removeChannel(channel);
  };
 }, [role, user.id]);
 useEffect(() => {
  if (window.location.pathname === '/report') {
    setShowRequest(true);
  }
}, []);
 useEffect(()=>{document.documentElement.dataset.theme=theme},[theme]);
 useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(''),3200);return()=>clearTimeout(t)}},[toast]);
 useEffect(()=>{const expire=()=>setRequests(prev=>{let changed=false;const next=prev.map(r=>{if(r.locationSharing&&r.locationSharingExpiresAt&&Date.now()>=new Date(r.locationSharingExpiresAt).getTime()){changed=true;return {...r,locationSharing:false,audit:[...(r.audit||[]),{event:'Location sharing expired automatically',at:new Date().toISOString()}]};}return r;});return changed?next:prev;});expire();const timer=setInterval(expire,10000);return()=>clearInterval(timer);},[setRequests]);
 const notify=useCallback(s=>setToast(s),[]);
 const openPalette=useCallback(()=>setPalette(true),[]);useHotkeys('k',openPalette);useEffect(()=>{const esc=e=>{if(e.key==='Escape'){setPalette(false);setShowRequest(false);setSelected(null);setDrawer(false)}};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc)},[]);
 const active=requests.filter(r=>r.status!=='Resolved'&&r.status!=='Completed'),mine=requests.filter(r=>r.requester==='You');
 const filtered=requests.filter(r=>(role!=='Volunteer'||r.status!=='Resolved')&&(r.id+' '+r.category+' '+r.location+' '+r.status).toLowerCase().includes(query.toLowerCase()));
 const visibleRequests =
  role === 'Volunteer' && page === 'Available Requests'
    ? cloudRequests.map(r => ({
        id: r.request_code,
        category: r.category,
        description: r.description,
        priority: r.priority || 'Medium',
        status: r.status,
        created: new Date(r.created_at).toLocaleString(),
        location: r.location_text || 'Approximate location unavailable',
        volunteer: null
      })).filter(r =>
        (r.id + ' ' + r.category + ' ' + r.status)
          .toLowerCase()
          .includes(query.toLowerCase())
      )
    : role === 'Volunteer' && page === 'My Assignments'
    ? myCloudAssignments.map(r => ({
        id: r.request_code,
        category: r.category,
        description: r.description,
        priority: r.priority || 'Medium',
        status: r.status,
        created: new Date(r.created_at).toLocaleString(),
        location: r.location_text || 'Location unavailable',
        volunteer: 'You'
      })).filter(r =>
        (r.id + ' ' + r.category + ' ' + r.status)
          .toLowerCase()
          .includes(query.toLowerCase())
      )
    : role === 'Requester' && page === 'My Requests'
    ? myCloudRequests.map(r => ({
        id: r.request_code,
        category: r.category,
        description: r.description,
        priority: r.priority || 'Medium',
        status: r.status,
        created: new Date(r.created_at).toLocaleString(),
        location: r.location_text || 'Location unavailable',
        volunteer: null
      })).filter(r =>
        (r.id + ' ' + r.category + ' ' + r.status + ' ' +
         (r.location || '') + ' ' + (r.description || ''))
          .toLowerCase()
          .includes(query.toLowerCase())
      )
    : filtered;
 const nav=role==='Requester'?[['Overview',LayoutDashboard],['Request Assistance',Plus],['My Requests',ClipboardList],['Nearby Services',MapPin],['Notifications',Bell],['My Profile',UserRound]]:role==='Volunteer'?[['Overview',LayoutDashboard],['Available Requests',LifeBuoy],['My Assignments',ClipboardList],['Availability',Activity],['Activity History',Clock3],['My Profile',UserRound]]:[['Overview',LayoutDashboard],['Emergency Requests',Siren],['Volunteer Verification',ShieldCheck],['User Management',Users],['Service Directory',MapPin],['Reports',Activity],['Audit Logs',ClipboardList]];
 const createRequest=async e=>{e.preventDefault();const id=`RQ-${1050+requests.length}`;const item={id,...form,location:form.location||'Address unavailable · Plus Code available',status:'Reported',requester:'You',created:'Just now',createdAt:new Date().toISOString(),volunteer:null,locationSharing:true,photoName,photoPreview,blurEvidence,audit:[{event:'Location sharing enabled',at:new Date().toISOString()}]};setRequests(p=>[item,...p]);if(!online)setOfflineQueue(p=>[id,...p]);if(supabase&&online){const { error } = await supabase
  .from('emergency_requests')
  .insert({
    requester_id: user.id,
    request_code: id,
    category: item.category,
    description: item.description,
    location_text: item.location,
    priority: item.priority,
    status: 'Reported'
  });notify(error?'Saved to this browser. Cloud sync needs attention.':'Request saved to demo database.')}else notify(online?'Request added to your demo workspace.':'Request queued on this device while offline.');setShowRequest(false);setStep(0);setForm({category:categories[0],description:'',location:'',priority:'Medium',lat:22.5726,lng:88.3639,accuracy:null,plusCode:'',landmark:'',highway:'',locationSource:'manual'});setPhotoPreview('');setPhotoName('');setBlurEvidence(false);setPage('My Requests')};
 const accept = async (r) => {
  const { data, error } = await supabase.rpc(
    'accept_emergency_request',
    { p_request_code: r.id }
  );

  if (error) {
    notify(`Could not accept request: ${error.message}`);
    return;
  }

  if (!data) {
    notify('This request has already been accepted by another volunteer.');
    await loadCloudRequests();
    return;
  }

  notify(`${r.id} successfully assigned to you.`);
  await loadCloudRequests();
  await loadMyAssignments();
};
 const advance = async (r) => {
  if (role === 'Volunteer' && supabase) {
    const { data, error } = await supabase.rpc(
      'advance_emergency_status',
      { p_request_code: r.id }
    );

    if (error) {
      notify(`Could not update status: ${error.message}`);
      return;
    }

    notify(`${r.id} updated to ${data}.`);

    await loadMyAssignments();
    return;
  }

  const i = steps.indexOf(r.status);
  const next = steps[Math.min(i + 1, steps.length - 1)];

  setRequests(p =>
    p.map(x =>
      x.id === r.id
        ? { ...x, status: next }
        : x
    )
  );

  notify(`${r.id} updated: ${next}`);
};
 const verify=id=>{setVolunteers(p=>p.map(v=>v.id===id?{...v,verified:true}:v));notify('Volunteer marked as verified in this demo.')};
 const toggleTheme=()=>setTheme(t=>t==='dark'?'light':'dark');
 const commands=[...nav.map(([name])=>({label:`Go to ${name}`,icon:<LayoutDashboard size={16}/>,run:()=>setPage(name)})),{label:'Create emergency request',icon:<Plus size={16}/>,run:()=>setShowRequest(true)},{label:'Toggle appearance',icon:<Sun size={16}/>,run:toggleTheme}];
 const startHold=()=>{setHolding(true);setHoldProgress(0);let start=Date.now();const tick=()=>{const p=Math.min(100,((Date.now()-start)/2000)*100);setHoldProgress(p);if(p<100&&window.__rqHold){window.__rqFrame=requestAnimationFrame(tick)}else if(p>=100){setHolding(false);window.__rqHold=false;setHoldProgress(0);setShowRequest(true);notify('SOS demo activated. Review the request before submitting.')}};window.__rqHold=true;window.__rqFrame=requestAnimationFrame(tick)};
 const stopHold=()=>{window.__rqHold=false;cancelAnimationFrame(window.__rqFrame);setHolding(false);setHoldProgress(0)};
 const dictate=()=>{const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech){notify('Voice input is not supported in this browser.');return}const rec=new Speech();rec.lang='en-IN';rec.onresult=e=>setForm(f=>({...f,description:f.description+' '+e.results[0][0].transcript}));rec.onerror=()=>notify('Voice input could not be completed.');rec.start();notify('Listening. Speak your incident description.')};
 const stats=role==='Admin'?[['Open incidents',active.length,Siren],['Volunteers',volunteers.length,Users],['Awaiting review',volunteers.filter(v=>!v.verified).length,ShieldCheck],['Resolved today',requests.filter(r=>r.status==='Resolved').length,CheckCircle2]]:role==='Volunteer'?[['Available requests',requests.filter(r=>r.status==='Reported'||r.status==='Submitted').length,LifeBuoy],['My assignments',requests.filter(r=>r.volunteer==='You').length,ClipboardList],['Completed',8,CheckCircle2],['Availability',availability?'ON':'OFF',Activity]]:[['My requests',mine.length,ClipboardList],['Active incidents',active.length,Activity],['Nearby volunteers',volunteers.filter(v=>v.available&&v.verified).length,Users],['Network status',online?'ONLINE':'OFFLINE',Radio]];
 const matches=volunteers.filter(v=>v.available&&v.verified).sort((a,b)=>b.match-a.match);
 return <div className="app-shell">
  {!online&&<div className="offline-banner"><AlertTriangle size={16}/> You're offline. New demo requests will be queued on this device. <b>{offlineQueue.length} queued</b></div>}
  <aside className="sidebar"><div className="brand" onClick={()=>{const now=Date.now();logoTap.current=now-logoTap.current.at<1500?{count:logoTap.current.count+1,at:now}:{count:1,at:now};if(logoTap.current.count>=3){logoTap.current={count:0,at:0};setForm(f=>({...f,category:'General Emergency',priority:'High',description:'Silent SOS initiated. Please review this request.'}));setShowRequest(true);}}} title="ResQNet"><div className="brand-icon"><HeartHandshake/></div><div><b>ResQNet</b><small>COMMUNITY RESPONSE</small></div></div><div className="side-caption">WORKSPACE</div><div className="role-select">
  Viewing as <strong>{role}</strong>
</div><nav>{nav.map(([name,Icon])=><button key={name} className={`nav-link ${page===name?'active':''}`} onClick={()=>setPage(name)}><Icon size={17}/>{name}{name === 'Notifications' && notifications.some(n => !n.is_read) && (
  <i className="unread"/>
)}</button>)}</nav><div className="sidebar-bottom"><div className="safety-mini"><ShieldCheck size={18}/><b>Safety first</b><p>ResQNet is a prototype, not an emergency dispatch service.</p><button onClick={()=>setShowTips(true)}>Open safety guide <ArrowUpRight size={13}/></button></div><div className="user-mini">
  <div className="avatar">
    {(profile.full_name || user.email || 'U').charAt(0).toUpperCase()}
  </div>

  <div>
    <b>{profile.full_name || user.email}</b>
    <small>{role}</small>
  </div>

  <button
    className="icon-button"
    title="Sign out"
    onClick={async () => {
      const { error } = await supabase.auth.signOut();
      if (error) notify(error.message);
    }}
  >
    <LogOut size={16}/>
  </button>
</div></div></aside>
  <main className="main"><header className="topbar"><button className="icon-button mobile-menu" onClick={()=>setDrawer(v=>!v)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{page}</b></div><div className="top-right"><span className="system-pill"><i/> Prototype environment</span><button className="icon-button" title="Command palette" onClick={openPalette}><Command size={17}/></button><button
  className="icon-button notice-button"
  onClick={() => setShowNotices(v => !v)}
>
  <Bell size={18}/>
  {notifications.some(n => !n.is_read) && <i/>}
</button><button className="icon-button" title="Toggle theme" onClick={toggleTheme}>{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button><div className="avatar small">{userInitial}</div></div></header>
  <div className="content"><div className="page-head"><div><div className="eyebrow">{role==='Admin'?'OPERATIONS CENTRE':role==='Volunteer'?'VOLUNTEER NETWORK':'COMMUNITY DASHBOARD'}</div><h1>
  {page === 'Overview' ? (
    <>{greeting}, <em>{displayName}.</em></>
  ) : page}
</h1><p>{page==='Overview'?'A clearer view of community activity, requests and available support.':'Manage activity and stay connected with your community.'}</p></div><div className="head-actions"><button className="btn secondary" onClick={openPalette}><Command size={15}/> Quick actions <kbd>⌘ K</kbd></button>{role==='Requester'&&<><button className="btn secondary" onClick={()=>{window.history.pushState({},'', '/report');setShowRequest(true)}}><MapPin size={15}/> Bystander report</button><button className="btn primary" onClick={()=>setShowRequest(true)}><Plus size={17}/> New request</button></>}</div></div>
  {page==='Overview'&&<>
   <section className="hero-card"><div className="hero-particles">{Array.from({length:14},(_,i)=><i key={i}/>)}</div><div className="hero-copy"><div className="hero-tag"><span className="live-dot"/> COMMUNITY NETWORK · DEMO</div><h2>When communities connect,<br/><em>help moves forward.</em></h2><p>One place to raise a request, find nearby volunteers and follow each step.</p><div className="hero-actions"><button className="btn primary" onClick={()=>role==='Requester'?setShowRequest(true):setPage('Available Requests')}>{role==='Requester'?'Request assistance':'Explore requests'} <ArrowUpRight size={16}/></button><button className="btn glass" onClick={()=>setPage(role==='Admin'?'Emergency Requests':'Nearby Services')}>Explore network</button></div></div><div className="hero-orbit"><div className="orbit o1"/><div className="orbit o2"/><div className="orbit-core"><HeartHandshake size={44}/></div><span className="orbit-pin p1"><Siren size={15}/></span><span className="orbit-pin p2"><Users size={15}/></span><span className="orbit-pin p3"><MapPin size={15}/></span></div></section>
   <div className="stats-grid">{stats.map(([label,value,Icon],i)=><Card className="stat-card" key={label}><div className="stat-top"><span>{label}</span><i><Icon size={17}/></i></div><b className="stat-value">{value}</b><small>{i===3&&role==='Requester'?'Status of local demo': 'Illustrative prototype data'}</small></Card>)}</div>
   <div className="dashboard-grid"><Card className="map-card"><div className="section-head"><div><span className="eyebrow">LOCATION INTELLIGENCE</span><h3>Incident radar</h3><p>Illustrative incidents around Howrah</p></div><Badge tone="info">DEMO MAP</Badge></div><RadarMap requests={requests}/></Card><Card className="activity-card"><div className="section-head"><div><span className="eyebrow">NETWORK PULSE</span><h3>Live activity feed</h3><p>Recent prototype events</p></div><span className="pulse-label"><i/> LIVE</span></div><div className="feed">{[{icon:<Siren/>,title:'New medical request reported',meta:'Shibpur · 2 min ago',tone:'red'},{icon:<Users/>,title:'Volunteer network available',meta:'3 verified profiles · 8 min ago',tone:'teal'},{icon:<CheckCircle2/>,title:'Community request resolved',meta:'Bally · Yesterday',tone:'green'},{icon:<ShieldCheck/>,title:'Volunteer profile verified',meta:'Admin action · Yesterday',tone:'blue'}].map((x,i)=><div className="feed-item" key={i}><span className={`feed-icon ${x.tone}`}>{x.icon}</span><div><b>{x.title}</b><small>{x.meta}</small></div><span className="feed-line"/></div>)}</div></Card>
   <Card className="sos-card"><div><span className="eyebrow">QUICK ACTION</span><h3>Need urgent assistance?</h3><p>Press and hold for two seconds to open the SOS request form. Nothing is sent automatically.</p></div><button className={`sos-button ${holding?'holding':''}`} onPointerDown={startHold} onPointerUp={stopHold} onPointerLeave={stopHold} onContextMenu={e=>e.preventDefault()} aria-label="Press and hold for two seconds to open SOS request form"><span className="sos-progress" style={{'--p':`${holdProgress*3.6}deg`}}/><span className="sos-inner"><Siren size={27}/><b>SOS</b><small>{holding?'HOLD…':'HOLD 2 SEC'}</small></span></button><div className="sos-foot"><ShieldCheck size={14}/> Review before submitting · Demo only</div></Card>
   <Card className="matches-card"><div className="section-head"><div><span className="eyebrow">SMART SUGGESTIONS</span><h3>Volunteer matches</h3><p>Illustrative ranking based on skills and proximity</p></div><Badge tone="teal">AI-ASSISTED DEMO</Badge></div>{matches.slice(0,3).map(v=><div className="match-row" key={v.id}><div className="avatar">{v.name.split(' ').map(n=>n[0]).join('')}</div><div className="match-main"><b>{v.name}</b><small>{v.distance} away · ETA {v.eta}</small><div className="skill-tags">{(v.skills || []).map(s=><span key={s}>{s}</span>)}</div>{expandedMatch===v.id&&<p className="why-match">Matched on verified profile, current availability, skill tags and illustrative distance.</p>}</div><ProgressRing value={v.match}/><button className="why-button" onClick={()=>setExpandedMatch(expandedMatch===v.id?'':v.id)}>Why?</button></div>)}</Card>
   {role==='Admin'&&<Card className="heat-card"><div className="section-head"><div><span className="eyebrow">ADMIN ANALYTICS</span><h3>Request heatmap</h3><p>Illustrative incident concentration by area</p></div><Badge tone="warning">SAMPLE DATA</Badge></div><div className="heat-grid">{['Shibpur','Santragachi','Bally','Howrah Maidan','Liluah','Salkia'].map((area,i)=><div key={area}><span>{area}</span><b style={{'--heat':`${[88,66,42,73,30,54][i]}%`}}/></div>)}</div><div className="trend"><span>7-day activity trend</span><svg viewBox="0 0 300 54" role="img" aria-label="Illustrative seven day incident trend"><path d="M0 42 L42 34 L84 39 L126 16 L168 28 L210 9 L252 20 L300 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/><path d="M0 42 L42 34 L84 39 L126 16 L168 28 L210 9 L252 20 L300 5 L300 54 L0 54Z" fill="currentColor" opacity=".08"/></svg></div></Card>}
   </div>
   {role==='Requester'&&<div className="ops-grid"><SafeJourney onPossibleCrash={()=>{setForm(f=>({...f,category:'Accident',priority:'High',description:'Possible crash / fall detected in Safe Journey test. Please review this demo report.'}));setShowRequest(true);}} notify={notify}/><EscalationLadder onCall={()=>{window.location.href='tel:112'}}/></div>}
   {role==='Volunteer'&&<MissionRoom/>}
   {role==='Volunteer'&&<FieldOpsPanel request={requests.find(r=>r.volunteer==='You'&&r.status!=='Resolved')||requests.find(r=>!r.volunteer&&r.status!=='Resolved')} role={role} notify={notify} onArrived={()=>{const r=requests.find(x=>x.volunteer==='You'&&x.status!=='Resolved');if(r){setRequests(p=>p.map(x=>x.id===r.id?{...x,status:'Arrived'}:x));notify('Arrival recorded in this demo.');}}}/>}
   {role==='Requester'&&mine[0]&&<FieldOpsPanel request={mine[0]} role={role} notify={notify} onToggleSharing={()=>setRequests(p=>p.map(x=>x.id===mine[0].id?{...x,locationSharing:!x.locationSharing,audit:[...(x.audit||[]),{event:`Location sharing ${x.locationSharing===false?'enabled':'disabled'} by requester`,at:new Date().toISOString()}]}:x))}/> }
   {role==='Admin'&&<IncidentReplay request={requests[0]}/>}
  </>}
  {['My Requests','Available Requests','My Assignments','Emergency Requests'].includes(page)&&<Card className="table-card"><div className="section-head"><div><span className="eyebrow">REQUEST MANAGEMENT</span><h3>{page}</h3><p>Search, review and update demonstration incidents.</p></div><div className="search-field"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search requests"/></div></div>{(role === 'Volunteer' && page === 'Available Requests' && cloudLoading)
  ? <EmptyState title="Loading requests" detail="Fetching available requests from Supabase."/>
  : visibleRequests.length ? visibleRequests.map(r =><div className="request-row" key={r.id}><div className="request-symbol"><Siren size={17}/></div><div className="request-copy"><b>{r.category}</b><small>{r.id} · {role==='Volunteer'&&!r.volunteer?'Approximate area · accept to reveal exact location':r.location}</small></div><Badge tone={r.priority.toLowerCase()}>{r.priority}</Badge><Badge tone={r.status==='Resolved'?'success':r.status==='Volunteer Assigned'?'info':'warning'}>{r.status}</Badge><small className="request-time">{r.created}</small>{role!=='Admin'&&<button className="text-action" onClick={()=>{setRequests(p=>p.map(x=>x.id===r.id?{...x,verificationScore:Math.min(100,(x.verificationScore||0)+10),confirmations:(x.confirmations||0)+1}:x));notify('Your sighting confirmation was added to this demo trust meter.')}}>Confirm I see this · {r.verificationScore||0}%</button>}<div className="row-actions">{role==='Volunteer'&&r.status!=='Resolved'&&!r.volunteer?<button className="btn primary small-btn" onClick={()=>accept(r)}>Accept</button>:role==='Volunteer'&&r.volunteer==='You'?<button className="btn secondary small-btn" onClick={()=>advance(r)}>Advance</button>:<button className="icon-button" onClick={()=>setSelected(r)}><ArrowUpRight size={17}/></button>}</div></div>):<EmptyState title="No matching requests" detail="Try another search term or check back later."/>}</Card>}
  {page==='Volunteer Verification'&&<Card className="table-card"><div className="section-head"><div><span className="eyebrow">TRUST & SAFETY</span><h3>Volunteer verification</h3><p>Review sample volunteer profiles.</p></div></div>{volunteers.map(v=><div className="request-row" key={v.id}><div className="avatar">{v.name.split(' ').map(n=>n[0]).join('')}</div><div className="request-copy"><b>{v.name}</b><small>{v.id} · {v.skill} · {v.area}</small></div><Badge tone={v.verified?'success':'warning'}>{v.verified?'Verified':'Pending'}</Badge>{!v.verified&&<button className="btn primary small-btn" onClick={()=>verify(v.id)}>Verify demo</button>}</div>)}</Card>}
  {(page==='Nearby Services'||page==='Service Directory')&&<Card className="table-card"><div className="section-head"><div><span className="eyebrow">RESOURCE DIRECTORY</span><h3>Nearby services</h3><p>Illustrative entries only. Verify details independently.</p></div></div><div className="service-grid">{[['🏥','Howrah District Hospital','Hospital / emergency care'],['🚒','Howrah Fire Station','Fire and rescue service'],['🚓','Police assistance','Police service directory']].map(s=><div className="service-tile"><span>{s[0]}</span><div><b>{s[1]}</b><small>{s[2]}</small></div><MapPin size={16}/></div>)}</div></Card>}
  {page === 'Notifications' && (
  <Card className="table-card">
    <div className="section-head">
      <div>
        <span className="eyebrow">YOUR UPDATES</span>
        <h3>Notifications</h3>
        <small>
          {notifications.filter(n => !n.is_read).length} unread notifications
        </small>
      </div>

      <button
        className="btn-secondary"
        onClick={async () => {
          const unreadIds = notifications
            .filter(n => !n.is_read)
            .map(n => n.id);

          if (!unreadIds.length) return;

          const { error } = await supabase
            .from('notifications')
            .update({ is_read: true })
            .in('id', unreadIds);

          if (!error) {
            setNotifications(prev =>
              prev.map(n => ({ ...n, is_read: true }))
            );
          }
        }}
      >
        Mark all as read
      </button>
    </div>

    {notifications.length === 0 ? (
      <EmptyState
        title="No notifications yet"
        detail="Updates about your emergency requests will appear here."
      />
    ) : (
      notifications.map(n => (
        <div className="feed-item" key={n.id}>
          <span className="feed-icon green">
            <CheckCircle2 />
          </span>

          <div>
            <b>{n.message}</b>
            <small>
              Request: {n.request_code} · Status: {n.status}
            </small>
            <small>
              {new Date(n.created_at).toLocaleString()}
            </small>
          </div>

          {!n.is_read && (
            <button
              onClick={async () => {
                const { error } = await supabase
                  .from('notifications')
                  .update({ is_read: true })
                  .eq('id', n.id);

                if (!error) {
                  setNotifications(prev =>
                    prev.map(item =>
                      item.id === n.id
                        ? { ...item, is_read: true }
                        : item
                    )
                  );
                }
              }}
            >
              Mark read
            </button>
          )}
        </div>
      ))
    )}
  </Card>
)}
  {page==='Availability'&&<Card className="table-card"><h3>Volunteer availability</h3><p>Control whether your demo profile appears as available.</p><button className={`btn ${availability?'primary':'secondary'}`} onClick={()=>setAvailability(v=>!v)}>{availability?'Available · Turn off':'Unavailable · Turn on'}</button></Card>}
  {['User Management','Reports','Audit Logs','Activity History','My Profile'].includes(page)&&<Card className="table-card"><span className="eyebrow">{role.toUpperCase()} WORKSPACE</span><h3>{page}</h3><p>This section is represented as a prototype placeholder. Connect authenticated data and permissions before production use.</p><EmptyState title="Module scaffolded" detail="The current demo focuses on request creation, volunteer matching and status updates."/></Card>}
  </div><footer className="app-footer"><span>© 2026 ResQNet · Academic prototype</span><span><i/> Prototype only · In a real emergency call 112</span></footer></main>
  <div className="quick-dial"><span className="dial-label">QUICK DIAL</span>{[['112','Emergency'],['108','Ambulance'],['101','Fire'],['100','Police'],['1091','Women helpline']].map(([n,l])=><a href={`tel:${n}`} title={`${l} · ${n}`} key={n}><Phone size={15}/><b>{n}</b><small>{l}</small></a>)}</div>
  <CommandPalette open={palette} onClose={()=>setPalette(false)} actions={commands}/>
  {showRequest&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setShowRequest(false)}><div className="modal card"><button className="close-modal icon-button" onClick={()=>setShowRequest(false)}><X/></button><span className="eyebrow">NEW INCIDENT · STEP {step+1} OF 2</span><h2>{step===0?'Request assistance':'Review your request'}</h2><div className="form-progress"><i style={{width:step?'100%':'50%'}}/></div>{step===0?<form onSubmit={e=>{e.preventDefault();setStep(1)}}><label>Emergency category<select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value,priority:severityFor(e.target.value)}))}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Priority<select value={form.priority} onChange={e=>setForm(f=>({...f,priority:e.target.value}))}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label><label>Describe what happened<div className="voice-field"><textarea required minLength={10} rows={4} value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} placeholder="Share the key details..."/><button type="button" className="icon-button" onClick={dictate} title="Dictate description"><Mic size={17}/></button></div></label><LocationPicker value={form} onChange={location=>setForm(f=>({...f,...location}))} notify={notify}/><div className="evidence-panel"><label>Optional photo evidence<input type="file" accept="image/*" capture="environment" onChange={e=>{const file=e.target.files?.[0];if(!file)return;setPhotoName(file.name);const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');const scale=Math.min(1,1200/Math.max(img.width,img.height));canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);setPhotoPreview(canvas.toDataURL('image/jpeg',0.72));};img.src=reader.result;};reader.readAsDataURL(file);}}/></label>{photoPreview&&<div className={`evidence-preview ${blurEvidence?'blurred':''}`}><img src={photoPreview} alt="Evidence preview with location overlay"/><span>{new Date().toLocaleString()} · {form.lat.toFixed(5)}, {form.lng.toFixed(5)}</span></div>}<label className="blur-option"><input type="checkbox" checked={blurEvidence} onChange={e=>setBlurEvidence(e.target.checked)}/> Blur entire image · privacy demo only (not face or number-plate detection)</label>{photoName&&<small>{photoName} · resized for local demo storage</small>}</div><div className="ai-panel"><Sparkles size={17}/><div><b>AI triage · Decision support (demo)</b><small>Suggested category: {form.category} · Severity estimate: {form.priority} · Confidence: illustrative 87%</small><div className="confidence"><i/></div></div></div><button className="btn primary full" type="submit">Continue to review <ArrowUpRight size={16}/></button></form>:<div className="review"><p><b>{form.category}</b> · <Badge tone={form.priority.toLowerCase()}>{form.priority}</Badge></p><p>{form.description}</p><p><MapPin size={15}/> {form.location}</p><div className="safety-note"><AlertTriangle size={16}/> This is a community prototype. For immediate danger, call the appropriate emergency service.</div><button className="btn primary full" onClick={createRequest}>Confirm and create demo request</button><button className="btn secondary full" onClick={()=>setStep(0)}>Back to edit</button></div>}</div></div>}
  {selected&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setSelected(null)}><div className="modal card"><button className="close-modal icon-button" onClick={()=>setSelected(null)}><X/></button><span className="eyebrow">{selected.id}</span><h2>{selected.category}</h2><p>{selected.description}</p><p><MapPin size={15}/> {selected.location}</p>{selected.plusCode&&<p><b>Plus Code:</b> {selected.plusCode} · <b>Landmark:</b> {selected.landmark||'Not provided'}</p>}<GoldenHourClock createdAt={selected.createdAt}/><div className="trust-meter"><b>Community verification · Demo</b><span>{selected.confirmations||0} confirmations</span><i><em style={{width:`${selected.verificationScore||0}%`}}/></i></div>{selected.photoPreview&&<div className={`evidence-preview ${selected.blurEvidence?'blurred':''}`}><img src={selected.photoPreview} alt="Submitted incident evidence"/><span>Submitted photo · {selected.photoName||'Evidence'}</span></div>}<h3>Incident timeline</h3><div className="stepper">{steps.map((s,i)=><div className={`step ${steps.indexOf(selected.status)>=i?'done':''}`} key={s}><i>{steps.indexOf(selected.status)>=i?'✓':i+1}</i><span>{s}</span><small>{steps.indexOf(selected.status)>=i?(i===steps.indexOf(selected.status)?'Current status':'Recorded in demo'):'Pending'}</small></div>)}</div><button className="btn primary full" onClick={()=>{if(role==='Volunteer')advance(selected);setSelected(null)}}>{role==='Volunteer'?'Advance status':'Close details'}</button></div></div>}
  {showTips&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setShowTips(false)}><aside className="drawer card"><button className="close-modal icon-button" onClick={()=>setShowTips(false)}><X/></button><span className="eyebrow">SAFETY COMPANION</span><h2>Safety checklist</h2><p>General reminders for the selected incident category. Not professional first-aid guidance.</p><label>Incident category<select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><ul className="tips-list">{(tips[form.category] || []).map(t=><li key={t}><ShieldCheck size={17}/>{t}</li>)}</ul><div className="safety-note"><AlertTriangle size={16}/> Call 112 in India for immediate emergency assistance.</div></aside></div>}
  {showNotices && (
  <div className="notice-pop card">
    <div className="section-head">
      <b>Notifications</b>
      <small>
        {notifications.filter(n => !n.is_read).length} unread
      </small>
    </div>

    {notifications.length === 0 ? (
      <p>No new notifications.</p>
    ) : (
      notifications.slice(0, 4).map(n => (
        <button
          key={n.id}
          className="notice-item"
          onClick={() => {
            setShowNotices(false);
            setPage('Notifications');
          }}
        >
          <CheckCircle2 size={15}/>
          <span>
            <b>{n.message}</b>
            <small>
              {n.request_code} · {n.status}
            </small>
          </span>
          {!n.is_read && <i className="unread"/>}
        </button>
      ))
    )}

    <button
      className="btn secondary full"
      onClick={() => {
        setShowNotices(false);
        setPage('Notifications');
      }}
    >
      View all notifications
    </button>
  </div>
)}
  {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}<i/></div>}
 </div>
}
export default App;
