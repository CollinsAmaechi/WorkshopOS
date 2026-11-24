import { useCallback,useEffect,useState } from 'react'
import { apiRequest } from './lib/api'
import './ServiceRequestsWorkspace.css'

type Request={id:string;title:string;description:string|null;status:string;createdAt:string;customer:{id:string;name:string;email:string|null;phone:string|null};preferredTechnician:{id:string;name:string}|null;workOrder:{id:string;status:string;assignedToId:string|null}|null}
type Member={userId:string;role:string;user:{id:string;name:string}}
export default function ServiceRequestsWorkspace({workshopId,role}:{workshopId:string;role:string}){
 const [requests,setRequests]=useState<Request[]>([])
 const [technicians,setTechnicians]=useState<Member[]>([])
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [assignment,setAssignment]=useState<Record<string,string>>({})
 const canReview=role==='OWNER'||role==='MANAGER'
 const load=useCallback(async()=>{
  setLoading(true);setError('')
  const [requestResult,memberResult]=await Promise.allSettled([
   apiRequest<Request[]>(`/api/staff/workshops/${workshopId}/service-requests`),
   apiRequest<Member[]>(`/api/staff/workshops/${workshopId}/members`)
  ])
  if(requestResult.status==='fulfilled'){
   setRequests(requestResult.value)
  }else{
   setError(requestResult.reason instanceof Error?requestResult.reason.message:'Unable to load service requests.')
  }
  if(memberResult.status==='fulfilled'){
   setTechnicians(memberResult.value.filter(member=>member.role==='TECHNICIAN'))
  }else{
   setTechnicians([])
  }
  setLoading(false)
 },[workshopId])
 useEffect(()=>{void load()},[load])
 async function review(item:Request,decision:'ACCEPTED'|'REJECTED'){
  if(!canReview)return
  if(decision==='REJECTED'&&!window.confirm(`Reject service request "${item.title}"?`))return
  setSaving(true);setError('');setNotice('')
  try{await apiRequest(`/api/staff/workshops/${workshopId}/service-requests/${item.id}/review`,{method:'PATCH',body:JSON.stringify({decision,...(decision==='ACCEPTED'&&assignment[item.id]?{assignedTechnicianId:assignment[item.id]}:{})})});setNotice(decision==='ACCEPTED'?'Request accepted and a work order was created.':'Service request rejected.');await load()}
  catch(err){setError(err instanceof Error?err.message:'Unable to review request.')}
  finally{setSaving(false)}
 }
 return <section className="sr-page"><header className="sr-heading"><div><span className="sr-eyebrow">WORKSPACE / CUSTOMER SERVICE</span><h1>Service requests</h1><p>Review customer requests and turn accepted requests into work orders.</p></div><button className="sr-refresh" onClick={()=>void load()} disabled={loading}>↻ Refresh</button></header>
 {error&&<div className="form-error">{error}</div>}{notice&&<div className="sr-notice">{notice}</div>}
 <div className="sr-summary"><article><span>Total requests</span><strong>{requests.length}</strong></article><article><span>Pending review</span><strong>{requests.filter(r=>r.status==='PENDING').length}</strong></article><article><span>Accepted</span><strong>{requests.filter(r=>r.status==='ACCEPTED').length}</strong></article><article><span>Rejected</span><strong>{requests.filter(r=>r.status==='REJECTED').length}</strong></article></div>
 <div className="sr-list">{loading?<div className="sr-empty">Loading service requests…</div>:requests.length===0?<div className="sr-empty">No customer service requests have been submitted.</div>:requests.map(item=><article className="sr-card" key={item.id}><div className="sr-card-top"><div><span className="sr-customer">{item.customer.name} · {item.customer.email??item.customer.phone??'Customer'}</span><h2>{item.title}</h2></div><span className={`sr-status sr-${item.status.toLowerCase()}`}>{item.status.replaceAll('_',' ')}</span></div>{item.description&&<p className="sr-description">{item.description}</p>}<div className="sr-meta"><span>Submitted {new Date(item.createdAt).toLocaleDateString()}</span>{item.preferredTechnician&&<span>Preferred: {item.preferredTechnician.name}</span>}{item.workOrder&&<span>Work order: {item.workOrder.status.replaceAll('_',' ')}</span>}</div>{canReview&&item.status==='PENDING'&&<div className="sr-actions"><label>Assign technician<select value={assignment[item.id]??item.preferredTechnician?.id??''} onChange={e=>setAssignment(v=>({...v,[item.id]:e.target.value}))}><option value="">No assignment yet</option>{technicians.map(t=><option key={t.userId} value={t.userId}>{t.user.name}</option>)}</select></label><div><button className="sr-reject" disabled={saving} onClick={()=>void review(item,'REJECTED')}>Reject</button><button className="sr-accept" disabled={saving} onClick={()=>void review(item,'ACCEPTED')}>Accept & create work order</button></div></div>}</article>)}</div>
 </section>
}
