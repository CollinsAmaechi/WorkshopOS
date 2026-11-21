import { useCallback,useEffect,useState } from 'react'
import { apiRequest } from './lib/api'
import './AdditionalWorkspace.css'
import './AdditionalWorkspace.css'

type Dashboard={workOrders?:{total:number;overdue:number;byStatus:{status:string;count:number}[]}|{status:string;count:number}[];inventory?:{totalItems:number;totalQuantity:number;lowStock:number;outOfStock:number;totalValue:number};maintenance?:{byStatus:{status:string;count:number}[]|{status:string;count:number}[];overdue:number};customers?:number;suppliers?:number;technicians?:number}
type WorkOrder={id:string;title:string;status:string;priority:string;dueDate?:string|null;assignedTo?:{name:string}|null}
type Maintenance={id:string;title:string;status:string;scheduledDate?:string|null;asset:{name:string}}
type Workshop={id:string;name:string;slug:string;ownerId:string;createdAt:string;members:{id:string;role:string;user:{id:string;name:string;email:string}}[]}

export function ScheduleWorkspace({workshopId}:{workshopId:string}){
 const [items,setItems]=useState<{id:string;title:string;type:string;status:string;date:string;detail:string}[]>([])
 const [loading,setLoading]=useState(true);const [error,setError]=useState('')
 const load=useCallback(async()=>{setLoading(true);setError('');try{
  const [orders,maintenance]=await Promise.all([apiRequest<WorkOrder[]>(`/api/staff/workshops/${workshopId}/work-orders`),apiRequest<Maintenance[]>(`/api/staff/workshops/${workshopId}/maintenance`)])
  const events=[...orders.filter(o=>o.dueDate).map(o=>({id:o.id,title:o.title,type:'Work order',status:o.status,date:o.dueDate!,detail:o.assignedTo?.name??'Unassigned'})),...maintenance.filter(m=>m.scheduledDate).map(m=>({id:m.id,title:m.title,type:'Maintenance',status:m.status,date:m.scheduledDate!,detail:m.asset?.name??'Asset'}))]
  setItems(events.sort((a,b)=>new Date(a.date).getTime()-new Date(b.date).getTime()))
 }catch(err){setError(err instanceof Error?err.message:'Unable to load schedule.')}finally{setLoading(false)}},[workshopId])
 useEffect(()=>{void load()},[load])
 return <section className="extra-page"><header className="extra-heading"><div><span className="extra-eyebrow">WORKSPACE / PLANNING</span><h1>Schedule</h1><p>Upcoming work orders and planned maintenance.</p></div><button onClick={()=>void load()} disabled={loading}>↻ Refresh</button></header>{error&&<div className="form-error">{error}</div>}<article className="extra-card"><div className="extra-card-head"><div><h2>Scheduled work</h2><p>{items.length} scheduled items</p></div></div>{loading?<div className="extra-empty">Loading schedule…</div>:items.length===0?<div className="extra-empty">No due dates or scheduled maintenance yet.</div>:<div className="extra-list">{items.map(item=><div className="extra-row" key={item.type+item.id}><div className="extra-date"><strong>{new Date(item.date).getDate()}</strong><span>{new Date(item.date).toLocaleDateString(undefined,{month:'short'})}</span></div><div className="extra-main"><strong>{item.title}</strong><span>{item.type} · {item.detail}</span></div><span className="extra-tag">{item.status.replaceAll('_',' ')}</span></div>)}</div>}</article></section>
}

export function ReportsWorkspace({dashboard}:{dashboard:Dashboard|null}){
 const workOrders=Array.isArray(dashboard?.workOrders)?dashboard.workOrders.reduce((n,x)=>n+x.count,0):dashboard?.workOrders?.total??0
 const statuses=Array.isArray(dashboard?.workOrders)?dashboard.workOrders:dashboard?.workOrders?.byStatus??[]
 const max=Math.max(1,...statuses.map(s=>s.count))
 return <section className="extra-page"><header className="extra-heading"><div><span className="extra-eyebrow">WORKSPACE / INSIGHTS</span><h1>Reports</h1><p>A snapshot of operational activity in this workshop.</p></div></header><div className="extra-report-grid"><article><span>Total work orders</span><strong>{workOrders}</strong></article><article><span>Inventory items</span><strong>{dashboard?.inventory?.totalItems??'—'}</strong></article><article><span>Customers</span><strong>{dashboard?.customers??'—'}</strong></article><article><span>Suppliers</span><strong>{dashboard?.suppliers??'—'}</strong></article></div><article className="extra-card"><div className="extra-card-head"><div><h2>Work order status</h2><p>Current distribution by status.</p></div></div>{statuses.length===0?<div className="extra-empty">No work order metrics are available yet.</div>:<div className="extra-bars">{statuses.map(item=><div className="extra-bar-row" key={item.status}><span>{item.status.replaceAll('_',' ')}</span><div><i style={{width:`${item.count/max*100}%`}}/></div><strong>{item.count}</strong></div>)}</div>}</article></section>
}

export function SettingsWorkspace({workshopId}:{workshopId:string}){
 const [workshop,setWorkshop]=useState<Workshop|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('')
 const load=useCallback(async()=>{setLoading(true);setError('');try{setWorkshop(await apiRequest<Workshop>(`/api/staff/workshops/${workshopId}`))}catch(err){setError(err instanceof Error?err.message:'Unable to load workshop settings.')}finally{setLoading(false)}},[workshopId])
 useEffect(()=>{void load()},[load])
 return <section className="extra-page"><header className="extra-heading"><div><span className="extra-eyebrow">WORKSPACE / CONFIGURATION</span><h1>Settings</h1><p>Workshop identity and membership information.</p></div><button onClick={()=>void load()} disabled={loading}>↻ Refresh</button></header>{error&&<div className="form-error">{error}</div>}{loading?<div className="extra-empty">Loading workshop settings…</div>:workshop&&<><article className="extra-card"><div className="extra-card-head"><div><h2>Workshop profile</h2><p>Workspace information currently stored by WorkshopOS.</p></div></div><div className="extra-settings-grid"><div><span>Workshop name</span><strong>{workshop.name}</strong></div><div><span>Workspace slug</span><strong>{workshop.slug}</strong></div><div><span>Created</span><strong>{new Date(workshop.createdAt).toLocaleDateString()}</strong></div><div><span>Members</span><strong>{workshop.members.length}</strong></div></div></article><article className="extra-card"><div className="extra-card-head"><div><h2>Access overview</h2><p>Roles are assigned through workshop invitations.</p></div></div><div className="extra-list">{workshop.members.map(m=><div className="extra-row" key={m.id}><div className="extra-main"><strong>{m.user.name}</strong><span>{m.user.email}</span></div><span className="extra-tag">{m.role}</span></div>)}</div></article></>}</section>
}
