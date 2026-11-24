import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './CustomerPortal.css'

type CustomerUser={id:string;name:string;email:string}
type Workshop={id:string;name:string;slug:string}
type ServiceRequest={id:string;title:string;description:string|null;status:string;createdAt:string;workshop:{id:string;name:string};preferredTechnician:{id:string;name:string}|null;workOrder:{id:string;status:string;priority:string;updatedAt:string}|null}

export default function CustomerPortal({user,onLogout}:{user:CustomerUser;onLogout:()=>void}) {
 const [workshops,setWorkshops]=useState<Workshop[]>([])
 const [requests,setRequests]=useState<ServiceRequest[]>([])
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [showForm,setShowForm]=useState(false)
 const [form,setForm]=useState({workshopId:'',title:'',description:'',phone:'',address:''})

 const load=useCallback(async()=>{
  setLoading(true);setError('')
  const [workshopResult,requestResult]=await Promise.allSettled([
   apiRequest<Workshop[]>('/api/public/workshops'),
   apiRequest<ServiceRequest[]>('/api/customer/service-requests')
  ])
  if(workshopResult.status==='fulfilled'){
   const workshopRows=workshopResult.value
   setWorkshops(workshopRows)
   setForm(current=>({...current,workshopId:current.workshopId||workshopRows[0]?.id||''}))
  }else{
   setError(workshopResult.reason instanceof Error?workshopResult.reason.message:'Unable to load available workshops.')
  }
  if(requestResult.status==='fulfilled'){
   setRequests(requestResult.value)
  }else{
   setError(requestResult.reason instanceof Error?requestResult.reason.message:'Unable to load your service requests.')
  }
  setLoading(false)
 },[])
 useEffect(()=>{void load()},[load])

 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setSaving(true);setError('');setNotice('')
  try{
   const submitted=await apiRequest<Omit<ServiceRequest,'workOrder'>>(`/api/customer/workshops/${form.workshopId}/service-requests`,{method:'POST',body:JSON.stringify({title:form.title,description:form.description||undefined,phone:form.phone||undefined,address:form.address||undefined})})
   const visibleRequest:ServiceRequest={...submitted,workOrder:null}
   setRequests(current=>[visibleRequest,...current.filter(request=>request.id!==visibleRequest.id)])
   setForm(v=>({...v,title:'',description:''}));setShowForm(false);setNotice('Your service request has been sent to the workshop.');await load()
  }catch(err){setError(err instanceof Error?err.message:'Unable to submit your service request.')}
  finally{setSaving(false)}
 }
 async function cancel(request:ServiceRequest){
  if(!window.confirm('Cancel this pending service request?'))return
  setSaving(true);setError('')
  try{await apiRequest(`/api/customer/service-requests/${request.id}/cancel`,{method:'POST'});setNotice('Service request cancelled.');await load()}
  catch(err){setError(err instanceof Error?err.message:'Unable to cancel request.')}
  finally{setSaving(false)}
 }

 return <main className="customer-portal">
  <header className="customer-topbar"><div className="customer-brand"><span className="customer-mark">W</span><strong>WorkshopOS</strong><small>CUSTOMER PORTAL</small></div><div className="customer-user"><span>{user.name}</span><button onClick={onLogout}>Sign out</button></div></header>
  <div className="customer-content">
   <section className="customer-welcome"><div><span className="customer-eyebrow">YOUR SERVICE, IN ONE PLACE</span><h1>Welcome, {user.name.split(' ')[0]}.</h1><p>Request a service, keep track of your bookings and follow workshop updates.</p></div><button className="customer-primary" onClick={()=>setShowForm(true)}>＋ Request a service</button></section>
   {error&&<div className="form-error">{error}</div>}{notice&&<div className="customer-notice">{notice}</div>}
   <section className="customer-stats"><article><span>Service requests</span><strong>{requests.length}</strong></article><article><span>Awaiting review</span><strong>{requests.filter(r=>r.status==='PENDING').length}</strong></article><article><span>Accepted</span><strong>{requests.filter(r=>r.status==='ACCEPTED').length}</strong></article></section>
   <section className="customer-card"><div className="customer-card-head"><div><h2>Your service requests</h2><p>Track the latest status from each workshop.</p></div><button onClick={()=>void load()} disabled={loading}>↻ Refresh</button></div>
    {loading?<div className="customer-empty">Loading your requests…</div>:requests.length===0?<div className="customer-empty"><strong>No service requests yet</strong><span>Choose a workshop and send your first request.</span><button className="customer-primary" onClick={()=>setShowForm(true)}>Request a service</button></div>:<div className="customer-request-list">{requests.map(request=><article className="customer-request" key={request.id}><div className="customer-request-heading"><div className="customer-request-identity"><span className="customer-workshop-name">{request.workshop.name}</span><h3>{request.title}</h3></div><span className={`customer-status status-${request.status.toLowerCase()}`}><span className="customer-status-dot" aria-hidden="true" />{request.status.replaceAll('_',' ')}</span></div>{request.description&&<p className="customer-request-description">{request.description}</p>}<div className="customer-request-footer"><div className="customer-request-meta"><span><span className="customer-meta-label">Submitted</span>{new Date(request.createdAt).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}</span>{request.preferredTechnician&&<span><span className="customer-meta-label">Technician</span>{request.preferredTechnician.name}</span>}{request.workOrder&&<span><span className="customer-meta-label">Work order</span>{request.workOrder.status.replaceAll('_',' ')}</span>}</div>{request.status==='PENDING'&&<button className="customer-cancel" disabled={saving} onClick={()=>void cancel(request)}>Cancel request <span aria-hidden="true">→</span></button>}</div></article>)}</div>}
   </section>
   <section className="customer-workshops"><div className="customer-workshops-heading"><span className="customer-workshops-eyebrow">FIND THE RIGHT TEAM</span><h2>Available workshops</h2><p>Choose a workshop to start a service request.</p></div><div className="customer-workshop-grid">{loading?<div className="customer-workshops-empty">Loading available workshops…</div>:workshops.length===0?<div className="customer-workshops-empty"><strong>No workshops available yet</strong><span>Workshops will appear here when they become publicly available.</span></div>:workshops.slice(0,6).map(workshop=><article key={workshop.id}><span className="customer-workshop-icon">⌂</span><strong>{workshop.name}</strong><button onClick={()=>{setForm(v=>({...v,workshopId:workshop.id}));setShowForm(true)}}>Request service <span aria-hidden="true">→</span></button></article>)}</div></section>
  </div>
  {showForm&&<div className="customer-modal-bg"><section className="customer-modal"><div className="customer-card-head"><div><h2>Request a service</h2><p>Tell the workshop what needs attention.</p></div><button onClick={()=>setShowForm(false)}>Close</button></div><form className="customer-form" onSubmit={submit}><label>Choose workshop<select value={form.workshopId} onChange={e=>setForm(v=>({...v,workshopId:e.target.value}))} required><option value="">Select a workshop</option>{workshops.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label><label>Service title<input value={form.title} onChange={e=>setForm(v=>({...v,title:e.target.value}))} minLength={3} maxLength={150} placeholder="e.g. Vehicle inspection" required/></label><label>Describe the issue<textarea value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))} maxLength={2000} placeholder="Share details that will help the workshop prepare."/></label><label>Phone number<input value={form.phone} onChange={e=>setForm(v=>({...v,phone:e.target.value}))} maxLength={30}/></label><label>Address<input value={form.address} onChange={e=>setForm(v=>({...v,address:e.target.value}))} maxLength={300}/></label><div className="customer-form-actions"><button type="button" onClick={()=>setShowForm(false)}>Cancel</button><button className="customer-primary" type="submit" disabled={saving||workshops.length===0}>{saving?'Sending…':'Submit request'}</button></div></form></section></div>}
 </main>
}
