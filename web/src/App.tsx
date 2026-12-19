import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Search, Sparkles, Bookmark, X, ShieldCheck, RefreshCw, LogIn, Download, UploadCloud, Package, ImagePlus, ExternalLink, Plus, CheckCircle2, Clock3, LogOut, Bell, Send, Check } from 'lucide-react';
import { supabase } from './lib/supabase';

type Project = {
  id: string; name: string; tagline: string; description: string; category: string;
  icon_path?: string | null; iconUrl?: string; accent?: string; status: string;
  version?: string | null; features?: string[]; url?: string | null;
  download_path?: string | null; hasRelease?: boolean; download_name?: string | null;
  file_size?: number | null; downloads?: number;
};
const blankForm = {name:'',tagline:'',description:'',category:'App',url:'',version:'1.0.0',accent:'#8068f5',features:''};
const safeName = (name:string) => name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(-100) || 'file';
const publicUrl = (bucket:string,path?:string|null) => path ? supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl : undefined;

function ProjectMark({project,large=false}:{project:Project;large?:boolean}) {
  return <div className={large?'project-mark large':'project-mark'} style={{'--accent':project.accent || '#8068f5'} as React.CSSProperties}>
    {project.iconUrl ? <img src={project.iconUrl} alt={project.name+' app icon'}/> : <span>{project.name.toLowerCase().includes('dens')?'D':project.name.toLowerCase().includes('emerald')?'E':project.name.toLowerCase().includes('lumio')?'L':project.name.slice(0,1).toUpperCase()}</span>}
  </div>;
}

function App() {
  const [projects,setProjects]=useState<Project[]>([]);
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState<Project|null>(null);
  const [filter,setFilter]=useState('All');
  const [saved,setSaved]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('appngames-saved')||'[]')}catch{return[]}});
  const [lastSync,setLastSync]=useState<Date|null>(null);
  const [syncing,setSyncing]=useState(false);
  const [user,setUser]=useState<any>(null);
  const [role,setRole]=useState('user');
  const [adminOpen,setAdminOpen]=useState(false);
  const [authOpen,setAuthOpen]=useState(false);
  const [authMode,setAuthMode]=useState<'signin'|'signup'>('signin');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [recoveryMode,setRecoveryMode]=useState(false);
  const [newPassword,setNewPassword]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [downloadingId,setDownloadingId]=useState<string|null>(null);
  const [targetId,setTargetId]=useState('official_lumio');
  const [iconFile,setIconFile]=useState<File|null>(null);
  const [releaseFile,setReleaseFile]=useState<File|null>(null);
  const [form,setForm]=useState(blankForm);
  const [editForm,setEditForm]=useState({name:'',tagline:'',description:'',category:'App',version:'1.0.0',url:'',accent:'#8068f5',features:''});
  const [notifications,setNotifications]=useState<any[]>([]);
  const [notificationsOpen,setNotificationsOpen]=useState(false);
  const [notificationForm,setNotificationForm]=useState({title:'',body:'',kind:'announcement'});

  async function refreshProjects() {
    setSyncing(true);
    try {
      const {data,error}=await supabase.from('app_projects').select('*').eq('is_official',true).eq('is_published',true).order('name');
      if(error) throw error;
      const loaded=(data||[]).map((p:any)=>({...p,iconUrl:publicUrl('app-icons',p.icon_path),hasRelease:Boolean(p.download_path)}));
      setProjects(loaded);
      if(loaded.length&&!loaded.some((p:any)=>p.id===targetId)) setTargetId(loaded[0].id);
      setLastSync(new Date());
    } catch(err:any) { setNotice(err?.message||'Could not refresh the library.'); }
    finally { setSyncing(false); }
  }
  async function refreshRole(current:any) {
    if(!current){setRole('user');return;}
    try {
      // Roles are provisioned by the owner; public sign-up never grants privileges.
      const {data}=await supabase.from('user_roles').select('role').eq('user_id',current.id).maybeSingle();
      setRole(data?.role||'user');
    } catch { setRole('user'); }
  }
  useEffect(()=>{
    refreshProjects();
    const timer=window.setInterval(refreshProjects,30000);
    supabase.auth.getUser().then(({data})=>{setUser(data.user);refreshRole(data.user);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
      setUser(session?.user||null);
      if(event==='PASSWORD_RECOVERY'){
        setRecoveryMode(true);
        setAuthMode('signin');
        setAuthOpen(true);
        setNotice('Choose a new password for your owner account.');
      }
      window.setTimeout(()=>refreshRole(session?.user),0);
    });
    return ()=>{window.clearInterval(timer);subscription.unsubscribe();};
  },[]);
  useEffect(()=>{const p=projects.find(item=>item.id===targetId);if(p)setEditForm({name:p.name,tagline:p.tagline,description:p.description,category:p.category||'App',version:p.version||'1.0.0',url:p.url||'',accent:p.accent||'#8068f5',features:(p.features||[]).join(', ')});},[projects,targetId]);
  async function refreshNotifications(){
    if(!user){setNotifications([]);return;}
    const {data,error}=await supabase.from('notifications').select('id,title,body,kind,created_at').order('created_at',{ascending:false}).limit(30);
    if(error) return;
    const {data:reads}=await supabase.from('notification_reads').select('notification_id').eq('user_id',user.id);
    const readIds=new Set((reads||[]).map((r:any)=>r.notification_id));
    setNotifications((data||[]).map((n:any)=>({...n,read:readIds.has(n.id)})));
  }
  async function publishNotification(title:string,body:string,kind:string='update'){
    if(!user||!(role==='owner'||role==='admin')) return;
    const {error}=await supabase.from('notifications').insert({title:title.slice(0,100),body:body.slice(0,500),kind,created_by:user.id});
    if(error) throw error;
    await refreshNotifications();
  }
  async function markNotificationRead(id:string){
    if(!user) return;
    const {error}=await supabase.from('notification_reads').insert({notification_id:id,user_id:user.id});
    if(error&&error.code!=='23505') setNotice(error.message);
    await refreshNotifications();
  }
  async function sendNotification(e:React.FormEvent){
    e.preventDefault();setBusy(true);setNotice('');
    try{
      const title=notificationForm.title.trim(),body=notificationForm.body.trim();
      if(!title||!body) throw new Error('Add a title and message first.');
      await publishNotification(title,body,notificationForm.kind);
      setNotificationForm({title:'',body:'',kind:'announcement'});
      setNotice('Studio notification sent to all signed-in users.');
    }catch(err:any){setNotice(err?.message||'Could not send notification.');}
    finally{setBusy(false);}
  }
  useEffect(()=>{
    if(!user){setNotifications([]);return;}
    refreshNotifications();
    const channel=supabase.channel('studio-notifications-'+user.id)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications'},()=>refreshNotifications())
      .subscribe();
    return ()=>{supabase.removeChannel(channel);};
  },[user]);
  const visible=useMemo(()=>projects.filter(p=>{
    const matches=(p.name+' '+p.tagline+' '+p.category+' '+p.description).toLowerCase().includes(query.toLowerCase());
    const kind=filter==='All'||(filter==='Social'&&/social|video|live|game/i.test(p.category))||(filter==='AI'&&/ai|artificial/i.test(p.category))||(filter==='Tools'&&/search|browser|tool/i.test(p.category));
    return matches&&kind;
  }),[projects,query,filter]);
  function toggleSaved(id:string){const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];setSaved(next);localStorage.setItem('appngames-saved',JSON.stringify(next));}
  async function openAdmin(){
    setNotice('');
    if(!user){setAuthOpen(true);return;}
    await refreshRole(user);
    setAdminOpen(true);
  }
  async function signIn(e:React.FormEvent){
    e.preventDefault();setBusy(true);setNotice('');
    try {
      const result=authMode==='signin'
        ? await supabase.auth.signInWithPassword({email:email.trim(),password})
        : await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin}});
      if(result.error) throw result.error;
      if(authMode==='signup'&&!result.data.session){setNotice('Account created. Check your email to confirm it, then sign in.');setAuthMode('signin');}
      else {await refreshRole(result.data.user);setAuthOpen(false);setPassword('');setNotice('Signed in successfully.');setAdminOpen(true);}
    } catch(err:any){setNotice(err?.message||'Authentication failed.');}
    finally {setBusy(false);}
  }
  async function requestPasswordReset(e:React.FormEvent){
    e.preventDefault();setBusy(true);setNotice('');
    try{
      const address=email.trim();
      if(!address) throw new Error('Enter the email address for your owner account.');
      const {error}=await supabase.auth.resetPasswordForEmail(address,{redirectTo:window.location.origin});
      if(error) throw error;
      setNotice('If that account exists, a password-reset email has been sent. Check your inbox and spam folder.');
    }catch(err:any){setNotice(err?.message||'Could not request a password reset.');}
    finally{setBusy(false);}
  }
  async function saveNewPassword(e:React.FormEvent){
    e.preventDefault();setBusy(true);setNotice('');
    try{
      if(newPassword.length<8) throw new Error('Use at least 8 characters for your new password.');
      const {error}=await supabase.auth.updateUser({password:newPassword});
      if(error) throw error;
      setPassword('');setNewPassword('');setRecoveryMode(false);setAuthOpen(false);
      setNotice('Password updated. You can now sign in with your new password.');
    }catch(err:any){setNotice(err?.message||'Could not update your password.');}
    finally{setBusy(false);}
  }
  async function uploadAsset(bucket:string,file:File,projectId:string){
    const max=bucket==='app-icons'?2*1024*1024:100*1024*1024;
    if(file.size<1||file.size>max) throw new Error(bucket==='app-icons'?'App icons must be 2 MB or smaller.':'Release packages must be 100 MB or smaller.');
    const allowed=bucket==='app-icons'?['image/png','image/jpeg','image/webp']:['application/zip','application/vnd.android.package-archive','application/octet-stream','application/x-msdownload','application/x-msi','application/x-apple-diskimage'];
    const ext=file.name.split('.').pop()?.toLowerCase()||'';
    if(bucket==='app-icons'&&!allowed.includes(file.type)) throw new Error('Use a PNG, JPG or WebP icon.');
    if(bucket==='app-releases'&&!allowed.includes(file.type)&&!['apk','aab','zip','exe','msi','dmg','appimage'].includes(ext)) throw new Error('Unsupported release file type.');
    const path=projectId+'/'+crypto.randomUUID()+'-'+safeName(file.name);
    const {error}=await supabase.storage.from(bucket).upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream',cacheControl:'3600'});
    if(error) throw error;
    return path;
  }
  async function downloadProject(project:Project){
    if(!project.download_path){setNotice('This project does not have a release file yet.');return;}
    setDownloadingId(project.id);setNotice('');
    try{
      const {data,error}=await supabase.rpc('record_app_download',{p_project_id:project.id});
      if(error) throw error;
      const url=publicUrl('app-releases',project.download_path);
      if(!url) throw new Error('The release link is unavailable.');
      setProjects(current=>current.map(item=>item.id===project.id?{...item,downloads:Number(data)||item.downloads||0}:item));
      window.location.assign(url);
    }catch(err:any){setNotice(err?.message||'Download could not start.');}
    finally{setDownloadingId(null);}
  }
  async function publishProject(e:React.FormEvent){
    e.preventDefault();setBusy(true);setNotice('');
    const id='app_'+crypto.randomUUID().replace(/-/g,'').slice(0,20);
    try{
      if(!user) throw new Error('Sign in before publishing.');
      let iconPath:string|undefined,downloadPath:string|undefined;
      if(iconFile) iconPath=await uploadAsset('app-icons',iconFile,id);
      if(releaseFile) downloadPath=await uploadAsset('app-releases',releaseFile,id);
      const payload={
        id,name:form.name.trim(),tagline:form.tagline.trim(),description:form.description.trim(),
        category:form.category.trim()||'App',developer:user.email||'Studio',icon_path:iconPath||null,
        accent:/^#[0-9a-fA-F]{6}$/.test(form.accent)?form.accent:'#8068f5',
        url:form.url.trim()||null,status:downloadPath?'Released':'In development',
        version:form.version.trim()||'1.0.0',features:form.features.split(',').map(x=>x.trim()).filter(Boolean).slice(0,12),
        download_path:downloadPath||null,download_name:releaseFile?.name||null,file_size:releaseFile?.size||null,
        owner_id:user.id,is_official:true,is_published:true
      };
      const {error}=await supabase.from('app_projects').insert(payload);
      if(error) throw error;
      setForm(blankForm);setIconFile(null);setReleaseFile(null);setNotice('Project published to the official library.');await publishNotification('New app added',form.name.trim()+' is now available in the official library.','release').catch(()=>{});await refreshProjects();
    }catch(err:any){setNotice(err?.message||'Could not publish this project.');}
    finally{setBusy(false);}
  }
  async function updateDetails(e:React.FormEvent){
    e.preventDefault();setBusy(true);setNotice('');
    try{
      if(!user) throw new Error('Sign in before editing projects.');
      const project=projects.find(p=>p.id===targetId);
      if(!project) throw new Error('Choose a project.');
      const name=editForm.name.trim(),tagline=editForm.tagline.trim(),description=editForm.description.trim();
      if(!name||!tagline||!description) throw new Error('Name, short description, and full description are required.');
      const accent=/^#[0-9a-fA-F]{6}$/.test(editForm.accent)?editForm.accent:'#8068f5';
      const {error}=await supabase.from('app_projects').update({
        name,tagline,description,category:editForm.category.trim()||'App',version:editForm.version.trim()||'1.0.0',url:editForm.url.trim()||null,accent,features:editForm.features.split(',').map(x=>x.trim()).filter(Boolean).slice(0,12),updated_at:new Date().toISOString()
      }).eq('id',targetId);
      if(error) throw error;
      setNotice('App details saved.');await publishNotification('App updated',name+' has updated information in the official library.','update').catch(()=>{});await refreshProjects();
      setSelected(current=>current?.id===targetId?{...current,name,tagline,description}:current);
    }catch(err:any){setNotice(err?.message||'Could not save app details.');}
    finally{setBusy(false);}
  }
  async function updateAssets(e:React.FormEvent){
    e.preventDefault();setBusy(true);setNotice('');
    try{
      if(!iconFile&&!releaseFile) throw new Error('Choose an app icon, a release file, or both.');
      const project=projects.find(p=>p.id===targetId);
      if(!project) throw new Error('Choose a project.');
      const changes:any={updated_at:new Date().toISOString()};
      if(iconFile) changes.icon_path=await uploadAsset('app-icons',iconFile,targetId);
      if(releaseFile){
        changes.download_path=await uploadAsset('app-releases',releaseFile,targetId);
        changes.download_name=releaseFile.name;changes.file_size=releaseFile.size;changes.status='Released';
      }
      const {error}=await supabase.from('app_projects').update(changes).eq('id',targetId);
      if(error) throw error;
      setNotice('Project artwork and release files updated.');await publishNotification('App release updated',project.name+' has new app files available.','release').catch(()=>{});setIconFile(null);setReleaseFile(null);await refreshProjects();
    }catch(err:any){setNotice(err?.message||'Could not update project files.');}
    finally{setBusy(false);}
  }
  const canManage=role==='admin'||role==='owner';
  const unreadCount=notifications.filter(n=>!n.read).length;
  function openNotifications(){if(!user){setAuthOpen(true);return;}setNotificationsOpen(v=>!v);if(!notificationsOpen)refreshNotifications();}
  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={()=>setSelected(null)}><span className="brand-icon"><Sparkles size={19}/></span><span>app <b>n</b> games</span></button>
      <div className="top-note"><span className="live-dot"/> OFFICIAL STUDIO LIBRARY</div>
      <div className="top-right">{user&&<button className="notification-button" onClick={openNotifications} aria-label="Notifications"><Bell size={17}/>{unreadCount>0&&<span className="notification-count">{unreadCount>9?'9+':unreadCount}</span>}</button>}<span className="private-pill"><ShieldCheck size={14}/> First-party apps</span><button className="manage-button" onClick={openAdmin}>{user?<ShieldCheck size={15}/>:<LogIn size={15}/>} Manage</button></div>
    </header>
    <main className="main">
      <section className="hero">
        <div className="hero-copy"><div className="kicker"><span className="kicker-line"/> THE STUDIO COLLECTION</div>
          <h1>Our apps.<br/><em>All in one place.</em></h1>
          <p>A dedicated home for the apps and games we create. Explore each project, check its release status, and download it when it's ready.</p>
          <div className="hero-meta"><span>{String(projects.length).padStart(2,'0')} OFFICIAL PROJECTS</span><i/><span>BUILT BY OUR STUDIO</span></div>
        </div>
        <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-card hero-card-back"><span>PLAY</span><b>01</b></div><div className="hero-card hero-card-front"><span>CREATE</span><b>02</b></div><div className="hero-star">✳</div></div>
      </section>
      <section className="collection">
        <div className="section-heading"><div><div className="kicker">THE LIBRARY</div><h2>Explore projects</h2><p>Only official projects from our studio appear here.</p></div><div className="project-count"><strong>{String(projects.length).padStart(2,'0')}</strong><span>PROJECTS</span></div></div>
        <div className="toolbar"><label className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search our projects..."/></label><div className="filters">{['All','Social','AI','Tools'].map(x=><button key={x} className={filter===x?'filter active':'filter'} onClick={()=>setFilter(x)}>{x}</button>)}</div></div>
        <div className="project-grid">{visible.map((p,i)=><article className="project-card" key={p.id} style={{animationDelay:(i*90)+'ms'}}>
          <div className="card-topline"><span className={'status '+(p.status==='Released'?'released':'')}><span/>{p.status}</span><button className={saved.includes(p.id)?'save saved':'save'} onClick={()=>toggleSaved(p.id)} aria-label="Save project"><Bookmark size={17} fill={saved.includes(p.id)?'currentColor':'none'}/></button></div>
          <div className="project-identity"><ProjectMark project={p}/><div><div className="project-category">{p.category}</div><h3>{p.name}</h3></div></div>
          <p className="project-short">{p.tagline}</p>
          <div className="card-bottom"><span className="version">{p.version||'Version details soon'}</span><button className="details-button" onClick={()=>setSelected(p)}>View details <ArrowUpRight size={16}/></button></div>
        </article>)}{visible.length===0&&<div className="empty-state">{projects.length===0?'No projects have been published yet.':'No projects match that search.'}</div>}</div>
      </section>
      <section className="coming-strip"><div className="coming-icon"><Package size={19}/></div><div><strong>Releases stay up to date</strong><p>The library checks for new projects and releases automatically every 30 seconds.</p></div><button className="sync-button" onClick={refreshProjects} title="Refresh library"><RefreshCw size={17} className={syncing?'spin':''}/></button></section>
      <div className="sync-caption">{syncing?'Checking for updates…':lastSync?'Last checked '+lastSync.toLocaleTimeString():'Waiting for first sync'} · automatic refresh enabled</div>
    </main>
    <footer><span>APP N GAMES</span><span>OUR STUDIO. OUR PROJECTS.</span><span>© 2026</span></footer>
    {notificationsOpen&&<section className="notification-panel"><div className="notification-panel-head"><div><div className="kicker">STUDIO UPDATES</div><h3>Notifications</h3></div><button className="close-modal" onClick={()=>setNotificationsOpen(false)}><X size={18}/></button></div>
      {canManage&&<form className="notification-compose" onSubmit={sendNotification}><strong><Send size={15}/> Send a studio notification</strong><input required maxLength={100} value={notificationForm.title} onChange={e=>setNotificationForm({...notificationForm,title:e.target.value})} placeholder="Notification title"/><textarea required maxLength={500} value={notificationForm.body} onChange={e=>setNotificationForm({...notificationForm,body:e.target.value})} placeholder="Write an update for everyone…"/><select value={notificationForm.kind} onChange={e=>setNotificationForm({...notificationForm,kind:e.target.value})}><option value="announcement">Announcement</option><option value="release">New release</option><option value="update">App update</option></select><button className="publish-button" disabled={busy}><Send size={15}/>{busy?'Sending…':'Send to everyone'}</button></form>}
      <div className="notification-list">{notifications.length===0?<p className="notification-empty">You're all caught up. New studio updates will appear here.</p>:notifications.map(n=><article className={'notification-item '+(n.read?'read':'unread')} key={n.id}><div className="notification-item-top"><span className="notification-kind">{n.kind==='release'?'RELEASE':n.kind==='announcement'?'ANNOUNCEMENT':'UPDATE'}</span><span>{new Date(n.created_at).toLocaleString()}</span></div><strong>{n.title}</strong><p>{n.body}</p>{!n.read&&<button onClick={()=>markNotificationRead(n.id)}><Check size={14}/> Mark read</button>}</article>)}</div>
    </section>}
    {selected&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><section className="detail-modal">
      <button className="close-modal" onClick={()=>setSelected(null)}><X size={20}/></button>
      <div className="detail-heading"><ProjectMark project={selected} large/><div><div className="project-category">{selected.category}</div><h2>{selected.name}</h2><span className={'status '+(selected.status==='Released'?'released':'')}><span/>{selected.status}</span></div></div>
      <p className="detail-description">{selected.description}</p><div className="feature-label">PROJECT FEATURES</div><div className="feature-list">{(selected.features||[]).map(f=><span key={f}>{f}</span>)}</div>
      <div className="release-panel"><div className="release-info"><strong>{selected.version||'Version coming soon'}</strong><span>{selected.download_name?selected.download_name+(selected.file_size?' · '+(selected.file_size/1048576).toFixed(1)+' MB':''):'No downloadable release file yet'}</span></div>
        {selected.hasRelease?<button className="download-button" type="button" onClick={()=>downloadProject(selected)} disabled={downloadingId===selected.id}><Download size={17}/>{downloadingId===selected.id?'Preparing…':'Download release'}</button>:<button className="download-button disabled" disabled><Clock3 size={16}/> Not released</button>}
      </div>
      {typeof selected.downloads==='number'&&<p className="download-count">{selected.downloads.toLocaleString()} downloads</p>}
      {selected.url&&<a className="launch-link" href={selected.url} target="_blank" rel="noreferrer">Open project website <ExternalLink size={14}/></a>}
    </section></div>}
    {authOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setAuthOpen(false)}}><section className="admin-modal auth-modal">
      <button className="close-modal" onClick={()=>setAuthOpen(false)}><X size={20}/></button><div className="kicker"><LogIn size={14}/> STUDIO ACCOUNT</div><h2>{authMode==='signin'?'Sign in':'Create account'}</h2>
      {recoveryMode?
        <form className="publish-form" onSubmit={saveNewPassword}>
          <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="At least 8 characters"/></label>
          <button className="publish-button" disabled={busy}>{busy?'Saving…':'Update password'}</button>
        </form>
        :<>
          <form className="publish-form" onSubmit={signIn}>
            <label>Email address<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
            <label>Password<input type="password" required minLength={8} autoComplete={authMode==='signin'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
            <button className="publish-button" disabled={busy}>{busy?'Please wait…':authMode==='signin'?'Sign in':'Create account'}</button>
          </form>
          {authMode==='signin'&&<p className="auth-switch"><button onClick={requestPasswordReset} disabled={busy}>Forgot password?</button></p>}
          <p className="auth-switch">{authMode==='signin'?'New to App N Games?':'Already have an account?'} <button onClick={()=>{setAuthMode(authMode==='signin'?'signup':'signin');setNotice('')}}>{authMode==='signin'?'Create an account':'Sign in'}</button></p>
        </>}
      {notice&&<p className="notice">{notice}</p>}
    </section></div>}
    {adminOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setAdminOpen(false)}}><section className="admin-modal">
      <button className="close-modal" onClick={()=>setAdminOpen(false)}><X size={20}/></button><div className="kicker"><ShieldCheck size={14}/> STUDIO MANAGEMENT</div><h2>{role==='owner'?'Owner Control Center':'Studio Management'}</h2>
      {canManage?<div className="admin-content">
        <div className="admin-account"><span>Signed in as {user?.email}</span><span className="role-pill">{role==='owner'?'OWNER':role.toUpperCase()}</span><button onClick={()=>supabase.auth.signOut().then(()=>{setAdminOpen(false);setNotice('Signed out.')})}><LogOut size={14}/> Sign out</button></div>
        <div className="publish-form">
          <div className="admin-section-title"><ImagePlus size={16}/> Update an existing app</div>
          <label>Project<select value={targetId} onChange={e=>{const id=e.target.value;setTargetId(id);const p=projects.find(item=>item.id===id);if(p)setEditForm({name:p.name,tagline:p.tagline,description:p.description,category:p.category||'App',version:p.version||'1.0.0',url:p.url||'',accent:p.accent||'#8068f5',features:(p.features||[]).join(', ')});}}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <form onSubmit={updateDetails} className="publish-form edit-details-form">
            <div className="admin-section-title"><Package size={16}/> Edit app details</div>
            <label>App name<input required maxLength={50} value={editForm.name} onChange={e=>setEditForm({...editForm,name:e.target.value})} placeholder="App name"/></label>
            <label>Short description<input required maxLength={100} value={editForm.tagline} onChange={e=>setEditForm({...editForm,tagline:e.target.value})} placeholder="Short description"/></label>
            <label>Full description<textarea required maxLength={1500} value={editForm.description} onChange={e=>setEditForm({...editForm,description:e.target.value})} placeholder="Describe this app..."/></label>
            <div className="form-row"><label>Category<input value={editForm.category} onChange={e=>setEditForm({...editForm,category:e.target.value})}/></label><label>Version<input value={editForm.version} onChange={e=>setEditForm({...editForm,version:e.target.value})}/></label></div>
            <label>Website URL<input type="url" value={editForm.url} onChange={e=>setEditForm({...editForm,url:e.target.value})} placeholder="https://..."/></label>
            <label>Accent color<input type="color" value={editForm.accent} onChange={e=>setEditForm({...editForm,accent:e.target.value})}/></label>
            <label>Feature tags<input value={editForm.features} onChange={e=>setEditForm({...editForm,features:e.target.value})} placeholder="Feature one, Feature two"/></label>
            <button className="publish-button" type="submit" disabled={busy}><CheckCircle2 size={17}/>{busy?'Saving…':'Save all app details'}</button>
          </form>
          <form onSubmit={updateAssets} className="publish-form">
          <label className="file-field"><span>Original app icon <small>PNG, JPG or WebP · up to 2 MB</small></span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setIconFile(e.target.files?.[0]||null)}/>{iconFile&&<small className="file-picked"><CheckCircle2 size={13}/>{iconFile.name}</small>}</label>
          <label className="file-field"><span>Release package <small>APK, AAB, ZIP, EXE, MSI, DMG or AppImage · up to 100 MB</small></span><input type="file" accept=".apk,.aab,.zip,.exe,.msi,.dmg,.appimage,application/zip,application/vnd.android.package-archive" onChange={e=>setReleaseFile(e.target.files?.[0]||null)}/>{releaseFile&&<small className="file-picked"><CheckCircle2 size={13}/>{releaseFile.name}</small>}</label>
          <button className="publish-button" type="submit" disabled={busy}><UploadCloud size={17}/>{busy?'Uploading…':'Save icon / release files'}</button>
          </form>
        </div>
        <div className="form-divider"><span>OR ADD A NEW APP</span></div>
        <form onSubmit={publishProject} className="publish-form">
          <div className="admin-section-title"><Plus size={16}/> Publish a new project</div>
          <label>Project name<input required maxLength={50} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Project name"/></label>
          <label>Short description<input required maxLength={100} value={form.tagline} onChange={e=>setForm({...form,tagline:e.target.value})} placeholder="A quick introduction"/></label>
          <label>Full description<textarea required maxLength={1500} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Describe the app..."/></label>
          <div className="form-row"><label>Category<input value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label><label>Version<input value={form.version} onChange={e=>setForm({...form,version:e.target.value})}/></label></div>
          <label>Project website (optional HTTPS)<input type="url" value={form.url} onChange={e=>setForm({...form,url:e.target.value})} placeholder="https://..."/></label>
          <label>Accent color<input type="color" value={form.accent} onChange={e=>setForm({...form,accent:e.target.value})}/></label>
          <label>Feature tags<input value={form.features} onChange={e=>setForm({...form,features:e.target.value})} placeholder="Feature one, Feature two"/></label>
          <label className="file-field"><span>App icon <small>PNG, JPG or WebP · up to 2 MB</small></span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setIconFile(e.target.files?.[0]||null)}/></label>
          <label className="file-field"><span>Release package <small>Optional · up to 100 MB</small></span><input type="file" accept=".apk,.aab,.zip,.exe,.msi,.dmg,.appimage,application/zip,application/vnd.android.package-archive" onChange={e=>setReleaseFile(e.target.files?.[0]||null)}/></label>
          <button className="publish-button" type="submit" disabled={busy}><Plus size={17}/>{busy?'Publishing…':'Publish project'}</button>
        </form>
      </div>:<div className="admin-denied"><ShieldCheck size={28}/><strong>Studio manager access required</strong><p>You're signed in, but this account does not have the Owner or Admin role.</p><button className="launch-button" onClick={()=>supabase.auth.signOut().then(()=>{setUser(null);setRole('user');setAdminOpen(false)})}>Sign out</button></div>}
      {notice&&<p className="notice">{notice}</p>}
    </section></div>}
    {notice&&!authOpen&&!adminOpen&&<div className="toast-notice" role="status">{notice}<button onClick={()=>setNotice('')}><X size={14}/></button></div>}
  </div>;
}
export default App;
