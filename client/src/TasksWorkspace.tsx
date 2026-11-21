import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './TasksWorkspace.css'
import './TasksWorkspace.css'

type Role = 'OWNER'|'MANAGER'|'TECHNICIAN'|'STOREKEEPER'|string
type Order = { id:string; title:string; status:string }
type Member = { userId:string; role:string; user:{id:string;name:string} }
type Task = { id:string; title:string; description?:string|null; status:string; dueDate?:string|null; assignedTo?:{id:string;name:string}|null; workOrderId:string; workOrderTitle:string }

export default function TasksWorkspace({workshopId,role}:{workshopId:string;role:Role}) {
 const [tasks,setTasks]=useState<Task[]>([])
 const [orders,setOrders]=useState<Order[]>([])
 const [members,setMembers]=useState<Member[]>([])
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [showForm,setShowForm]=useState(false)
 const [form,setForm]=useState({workOrderId:'',title:'',description:'',assignedToId:'',dueDate:''})
 const canManage=role==='OWNER'||role==='MANAGER'
 const canUpdate=canManage||role==='TECHNICIAN'

 const load=useCallback(async()=>{
  setLoading(true);setError('')
  try{
   const [orderRows,memberRows]=await Promise.all([
    apiRequest<Order[]>(`/api/staff/workshops/${workshopId}/work-orders`),
    apiRequest<Member[]>(`/api/staff/workshops/${workshopId}/members`)
   ])
   setOrders(orderRows);setMembers(memberRows)
   const taskGroups=await Promise.all(orderRows.map(async order=>{
    const rows=await apiRequest<Omit<Task,'workOrderTitle'>[]>(`/api/staff/workshops/${workshopId}/work-orders/${order.id}/tasks`)
    return rows.map(task=>({...task,workOrderTitle:order.title}))
   }))
   setTasks(taskGroups.flat())
  }catch(err){setError(err instanceof Error?err.message:'Unable to load tasks.')}
  finally{setLoading(false)}
 },[workshopId])
 useEffect(()=>{void load()},[load])

 async function create(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!canManage)return
  setSaving(true);setError('');setNotice('')
  try{
   await apiRequest(`/api/staff/workshops/${workshopId}/work-orders/${form.workOrderId}/tasks`,{method:'POST',body:JSON.stringify({title:form.title,description:form.description||null,assignedToId:form.assignedToId||null,dueDate:form.dueDate||null})})
   setForm({workOrderId:'',title:'',description:'',assignedToId:'',dueDate:''});setShowForm(false);setNotice('Task created.');await load()
  }catch(err){setError(err instanceof Error?err.message:'Unable to create task.')}
  finally{setSaving(false)}
 }
 async function status(task:Task,value:string){
  setSaving(true);setError('')
  try{await apiRequest(`/api/staff/workshops/${workshopId}/work-orders/${task.workOrderId}/tasks/${task.id}/status`,{method:'PATCH',body:JSON.stringify({status:value})});await load()}
  catch(err){setError(err instanceof Error?err.message:'Unable to update task status.')}
  finally{setSaving(false)}
 }
 async function remove(task:Task){
  if(!canManage||!window.confirm(`Delete task "${task.title}"?`))return
  setSaving(true);setError('')
  try{await apiRequest(`/api/staff/workshops/${workshopId}/work-orders/${task.workOrderId}/tasks/${task.id}`,{method:'DELETE'});await load()}
  catch(err){setError(err instanceof Error?err.message:'Unable to delete task.')}
  finally{setSaving(false)}
 }
 function nextStatuses(status:string){if(status==='OPEN')return ['IN_PROGRESS','CANCELLED'];if(status==='IN_PROGRESS')return ['COMPLETED','CANCELLED'];return []}
 return <section className="tasks-page">
  <header className="tasks-heading"><div><span className="tasks-eyebrow">WORKSPACE / EXECUTION</span><h1>Tasks</h1><p>Break work orders into clear, assignable steps.</p></div>{canManage&&<button className="tasks-primary" onClick={()=>setShowForm(true)}>＋ Add task</button>}</header>
  {error&&<div className="form-error">{error}</div>}{notice&&<div className="tasks-notice">{notice}</div>}
  <div className="tasks-summary"><div><span>Total tasks</span><strong>{tasks.length}</strong></div><div><span>Open</span><strong>{tasks.filter(t=>t.status==='OPEN').length}</strong></div><div><span>In progress</span><strong>{tasks.filter(t=>t.status==='IN_PROGRESS').length}</strong></div><div><span>Completed</span><strong>{tasks.filter(t=>t.status==='COMPLETED').length}</strong></div></div>
  <article className="tasks-card"><div className="tasks-card-head"><div><h2>Work order tasks</h2><p>Task status is updated against its parent work order.</p></div><button className="tasks-refresh" onClick={()=>void load()} disabled={loading}>↻ Refresh</button></div>
  {loading?<div className="tasks-empty">Loading tasks…</div>:tasks.length===0?<div className="tasks-empty">No tasks found. Create a task from a work order to start tracking execution.</div>:<div className="tasks-list">{tasks.map(task=><div className="task-row" key={task.id}><span className={`task-status-dot ${task.status.toLowerCase()}`}/><div className="task-main"><strong>{task.title}</strong><span>{task.workOrderTitle} · {task.assignedTo?.name??'Unassigned'} · Due {task.dueDate?new Date(task.dueDate).toLocaleDateString():'not set'}</span></div>{canUpdate&&nextStatuses(task.status).length>0?<select aria-label={`Status for ${task.title}`} value={task.status} onChange={e=>void status(task,e.target.value)} disabled={saving}><option value={task.status}>{task.status.replaceAll('_',' ')}</option>{nextStatuses(task.status).map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select>:<span className="task-current-status">{task.status.replaceAll('_',' ')}</span>}{canManage&&<button className="task-delete" onClick={()=>void remove(task)} disabled={saving}>Delete</button>}</div>)}</div>}
  </article>
  {showForm&&<div className="tasks-modal-bg"><section className="tasks-modal"><div className="tasks-card-head"><div><h2>Create a task</h2><p>Choose the work order this task belongs to.</p></div><button className="tasks-refresh" onClick={()=>setShowForm(false)}>Close</button></div><form className="tasks-form" onSubmit={create}><label>Work order<select value={form.workOrderId} onChange={e=>setForm(v=>({...v,workOrderId:e.target.value}))} required><option value="">Select work order</option>{orders.map(order=><option key={order.id} value={order.id}>{order.title}</option>)}</select></label><label>Task title<input value={form.title} onChange={e=>setForm(v=>({...v,title:e.target.value}))} minLength={3} maxLength={150} required/></label><label>Description<textarea value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))} maxLength={2000}/></label><label>Assign technician<select value={form.assignedToId} onChange={e=>setForm(v=>({...v,assignedToId:e.target.value}))}><option value="">Unassigned</option>{members.filter(m=>m.role==='TECHNICIAN').map(m=><option key={m.userId} value={m.userId}>{m.user.name}</option>)}</select></label><label>Due date<input type="date" value={form.dueDate} onChange={e=>setForm(v=>({...v,dueDate:e.target.value}))}/></label><div className="tasks-form-actions"><button type="button" className="tasks-refresh" onClick={()=>setShowForm(false)}>Cancel</button><button type="submit" className="tasks-primary" disabled={saving||orders.length===0}>{saving?'Saving…':'Create task'}</button></div></form></section></div>}
 </section>
}
