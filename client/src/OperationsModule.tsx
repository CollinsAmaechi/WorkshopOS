import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './OperationsModule.css'
import './OperationsModule.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER' | string
type Field = { key: string; label: string; type?: 'text' | 'email' | 'number' | 'date'; required?: boolean; nullable?: boolean; min?: number; step?: string }
type Config = { title: string; resource: string; fields: Field[]; columns: string[]; writeRoles: string[]; deleteRoles?: string[]; statusValues?: string[] }
type RecordItem = Record<string, unknown> & { id: string; name?: string; title?: string; status?: string; sku?: string; quantity?: number; currentStock?: number; createdAt?: string }

const configs: Record<string, Config> = {
  inventory: { title:'Inventory', resource:'inventory', fields:[{key:'name',label:'Item name',required:true},{key:'sku',label:'SKU',required:true},{key:'minStock',label:'Minimum stock',type:'number',min:0},{key:'unitPrice',label:'Unit price',type:'number',min:0,step:'0.01'}], columns:['name','sku','quantity','minStock','unitPrice'], writeRoles:['OWNER','MANAGER','STOREKEEPER'], deleteRoles:['OWNER','MANAGER'] },
  customers: { title:'Customers', resource:'customers', fields:[{key:'name',label:'Customer name',required:true},{key:'email',label:'Email',type:'email',nullable:true},{key:'phone',label:'Phone',nullable:true},{key:'address',label:'Address',nullable:true}], columns:['name','email','phone','address'], writeRoles:['OWNER','MANAGER'], deleteRoles:['OWNER','MANAGER'] },
  suppliers: { title:'Suppliers', resource:'suppliers', fields:[{key:'name',label:'Supplier name',required:true},{key:'contactPerson',label:'Contact person',nullable:true},{key:'email',label:'Email',type:'email',nullable:true},{key:'phone',label:'Phone',nullable:true},{key:'address',label:'Address',nullable:true}], columns:['name','contactPerson','email','phone'], writeRoles:['OWNER','MANAGER'], deleteRoles:['OWNER','MANAGER'] },
  assets: { title:'Assets', resource:'assets', fields:[{key:'name',label:'Asset name',required:true},{key:'serialNumber',label:'Serial number',nullable:true},{key:'category',label:'Category',nullable:true},{key:'purchaseDate',label:'Purchase date',type:'date',nullable:true},{key:'location',label:'Location',nullable:true}], columns:['name','serialNumber','category','status','location'], writeRoles:['OWNER','MANAGER'], statusValues:['ACTIVE','MAINTENANCE','RETIRED'] },
  maintenance: { title:'Maintenance', resource:'maintenance', fields:[{key:'assetId',label:'Asset ID',required:true},{key:'title',label:'Maintenance title',required:true},{key:'description',label:'Description',nullable:true},{key:'scheduledDate',label:'Scheduled date',type:'date',nullable:true},{key:'cost',label:'Estimated cost',type:'number',min:0,step:'0.01',nullable:true}], columns:['title','assetId','status','scheduledDate','cost'], writeRoles:['OWNER','MANAGER'], statusValues:['SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED'] },
}

function pretty(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'string' && /^[A-Z_]+$/.test(value)) return value.replaceAll('_',' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())
  if (typeof value === 'string' && value.includes('T')) { const date = new Date(value); if (!Number.isNaN(date.getTime())) return date.toLocaleDateString() }
  return String(value)
}
function errorText(error: unknown) { return error instanceof Error ? error.message : 'Request failed. Please try again.' }
function allowedStatuses(module:string,status:string) {
 if(module==='assets') { if(status==='ACTIVE') return ['MAINTENANCE','RETIRED']; if(status==='MAINTENANCE') return ['ACTIVE','RETIRED']; return [] }
 if(module==='maintenance') { if(status==='SCHEDULED') return ['IN_PROGRESS','CANCELLED']; if(status==='IN_PROGRESS') return ['COMPLETED','CANCELLED']; return [] }
 return []
}

export default function OperationsModule({ workshopId, module, role }: { workshopId: string; module: string; role: Role }) {
  const config = configs[module] ?? configs.inventory
  const base = `/api/staff/workshops/${workshopId}/${config.resource}`
  const canWrite = config.writeRoles.includes(role)
  const canDelete = !!config.deleteRoles?.includes(role)
  const canStock = ['OWNER','MANAGER','STOREKEEPER'].includes(role)
  const canStatus = canWrite || (module === 'maintenance' && role === 'TECHNICIAN')
  const [items,setItems] = useState<RecordItem[]>([])
  const [assets,setAssets] = useState<RecordItem[]>([])
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const [query,setQuery] = useState('')
  const [editing,setEditing] = useState<RecordItem|null>(null)
  const [form,setForm] = useState<Record<string,string>>({})
  const [stockItem,setStockItem] = useState<RecordItem|null>(null)
  const [movement,setMovement] = useState({type:'IN',quantity:'1',reason:''})

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      setItems(await apiRequest<RecordItem[]>(base))
      if (module === 'maintenance') setAssets(await apiRequest<RecordItem[]>(`/api/staff/workshops/${workshopId}/assets`))
    }
    catch(err) { setError(errorText(err)) }
    finally { setLoading(false) }
  },[base,module,workshopId])
  useEffect(()=>{void load()},[load])

  const filtered = useMemo(()=>items.filter(item=>JSON.stringify(item).toLowerCase().includes(query.toLowerCase())),[items,query])

  function openForm(item?: RecordItem) {
    setEditing(item ?? null)
    const values: Record<string,string> = {}
    for(const field of config.fields) {
      const value = item?.[field.key]
      values[field.key] = value === null || value === undefined ? '' : field.type === 'date' ? String(value).slice(0,10) : String(value)
    }
    setForm(values); setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if(!canWrite) return
    setSaving(true); setError('')
    const payload: Record<string,unknown> = {}
    for(const field of config.fields) {
      const value = form[field.key]?.trim() ?? ''
      if(value === '') { if(field.nullable) payload[field.key] = null; continue }
      payload[field.key] = field.type === 'number' ? Number(value) : value
    }
    try {
      await apiRequest(editing ? `${base}/${editing.id}` : base,{method:editing?'PATCH':'POST',body:JSON.stringify(payload)})
      setEditing(null); setForm({}); await load()
    } catch(err) { setError(errorText(err)) }
    finally { setSaving(false) }
  }

  async function remove(item: RecordItem) {
    if(!canDelete || !window.confirm(`Delete ${item.name ?? item.title ?? 'this record'}?`)) return
    setSaving(true); setError('')
    try { await apiRequest(`${base}/${item.id}`,{method:'DELETE'}); await load() }
    catch(err) { setError(errorText(err)) }
    finally { setSaving(false) }
  }

  async function changeStatus(item: RecordItem,status:string) {
    setSaving(true);setError('')
    try { await apiRequest(`${base}/${item.id}/status`,{method:'PATCH',body:JSON.stringify({status})});await load() }
    catch(err){setError(errorText(err))}
    finally{setSaving(false)}
  }

  async function submitMovement(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); if(!stockItem) return
    setSaving(true);setError('')
    try {
      await apiRequest(`${base}/${stockItem.id}/movements`,{method:'POST',body:JSON.stringify({type:movement.type,quantity:Number(movement.quantity),reason:movement.reason||null})})
      setStockItem(null);setMovement({type:'IN',quantity:'1',reason:''});await load()
    } catch(err){setError(errorText(err))}
    finally{setSaving(false)}
  }

  return <section className="ops-page">
    <header className="ops-heading"><div><span className="ops-eyebrow">WORKSPACE / MANAGEMENT</span><h1>{config.title}</h1><p>Manage {config.title.toLowerCase()} records for this workshop.</p></div>{canWrite&&<button className="ops-primary" onClick={()=>openForm()}>＋ Add {config.title.endsWith('s')?config.title.slice(0,-1).toLowerCase():config.title.toLowerCase()}</button>}</header>
    {error&&<div className="form-error">{error}</div>}
    <div className="ops-toolbar"><label className="ops-search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={`Search ${config.title.toLowerCase()}…`}/></label><span className="ops-total">{filtered.length} records</span><button className="ops-refresh" onClick={()=>void load()} disabled={loading}>↻ Refresh</button></div>
    <div className="ops-table-wrap"><table className="ops-table"><thead><tr>{config.columns.map(key=><th key={key}>{key.replaceAll(/([A-Z])/g,' $1').toUpperCase()}</th>)}<th>ACTIONS</th></tr></thead><tbody>
      {loading?<tr><td colSpan={config.columns.length+1} className="ops-empty">Loading records…</td></tr>:filtered.length===0?<tr><td colSpan={config.columns.length+1} className="ops-empty">No records found. {canWrite?'Add your first record to get started.':''}</td></tr>:filtered.map(item=><tr key={item.id}>{config.columns.map(key=><td key={key}>{key==='status'?<span className="ops-status">{pretty(item[key])}</span>:pretty(item[key])}</td>)}<td><div className="ops-actions">{canWrite&&<button onClick={()=>openForm(item)}>Edit</button>}{canDelete&&<button className="ops-delete" onClick={()=>void remove(item)} disabled={saving}>Delete</button>}{module==='inventory'&&canStock&&<button onClick={()=>setStockItem(item)}>Stock</button>}{config.statusValues&&canStatus&&allowedStatuses(module,String(item.status??'')).length>0&&<select aria-label={`Update status for ${item.name??item.title??'record'}`} value="" onChange={e=>void changeStatus(item,e.target.value)} disabled={saving}><option value="" disabled>Change status</option>{allowedStatuses(module,String(item.status??'')).map(status=><option key={status} value={status}>{pretty(status)}</option>)}</select>}</div></td></tr>)}
    </tbody></table></div>
    {editing!==null||(!editing&&Object.keys(form).length>0)?<div className="ops-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setForm({})}}><section className="ops-modal"><div className="ops-modal-heading"><div><span className="ops-eyebrow">{editing?'UPDATE RECORD':'NEW RECORD'}</span><h2>{editing?'Edit':'Add'} {config.title}</h2></div><button onClick={()=>{setEditing(null);setForm({})}} aria-label="Close">×</button></div><form className="ops-form" onSubmit={submit}>{config.fields.map(field=>field.key==='assetId'?<label key={field.key}>{field.label}<select value={form[field.key]??''} onChange={e=>setForm(current=>({...current,[field.key]:e.target.value}))} required><option value="">Select an asset</option>{assets.filter(asset=>asset.status!=='RETIRED').map(asset=><option key={asset.id} value={asset.id}>{asset.name} · {asset.serialNumber??asset.id.slice(0,8)}</option>)}</select></label>:<label key={field.key}>{field.label}<input type={field.type??'text'} value={form[field.key]??''} onChange={e=>setForm(current=>({...current,[field.key]:e.target.value}))} required={field.required} min={field.min} step={field.step} /></label>)}<div className="ops-form-actions"><button type="button" className="ops-refresh" onClick={()=>{setEditing(null);setForm({})}}>Cancel</button><button type="submit" className="ops-primary" disabled={saving}>{saving?'Saving…':editing?'Save changes':'Create record'}</button></div></form></section></div>:null}
    {stockItem&&<div className="ops-modal-backdrop"><section className="ops-modal"><div className="ops-modal-heading"><div><span className="ops-eyebrow">INVENTORY CONTROL</span><h2>Record stock movement</h2><p>{stockItem.name} · {stockItem.sku}</p></div><button onClick={()=>setStockItem(null)} aria-label="Close">×</button></div><form className="ops-form" onSubmit={submitMovement}><label>Movement type<select value={movement.type} onChange={e=>setMovement(v=>({...v,type:e.target.value}))}><option value="IN">Stock in</option><option value="OUT">Stock out</option><option value="ADJUST">Adjust balance</option></select></label><label>Quantity<input type="number" value={movement.quantity} onChange={e=>setMovement(v=>({...v,quantity:e.target.value}))} required /></label><label>Reason{movement.type==='ADJUST'?' (required)':''}<input value={movement.reason} onChange={e=>setMovement(v=>({...v,reason:e.target.value}))} required={movement.type==='ADJUST'} /></label><div className="ops-form-actions"><button type="button" className="ops-refresh" onClick={()=>setStockItem(null)}>Cancel</button><button type="submit" className="ops-primary" disabled={saving}>Save movement</button></div></form></section></div>}
  </section>
}
