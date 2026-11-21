import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './WorkspaceModules.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'
type Member = {
  id: string
  userId: string
  role: Role
  createdAt: string
  user: { id: string; name: string; email: string }
}
type Activity = {
  id: string
  action: string
  entityType: string
  summary: string
  createdAt: string
  actor: { id: string; name: string } | null
}
type ActivityResult = {
  items: Activity[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
}

function humanize(value: string) {
  return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
}
function stamp(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function TeamManagement({ workshopId, role }: { workshopId: string; role: string }) {
  const [members, setMembers] = useState<Member[]>([])
  const [inviteRole, setInviteRole] = useState<'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'>('TECHNICIAN')
  const [expiresInHours, setExpiresInHours] = useState(168)
  const [invite, setInvite] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canInvite = role === 'OWNER'

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setMembers(await apiRequest<Member[]>(`/api/staff/workshops/${workshopId}/members`))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workshop members.')
    } finally { setLoading(false) }
  }, [workshopId])

  useEffect(() => { void load() }, [load])

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canInvite) return
    setSaving(true); setError(''); setNotice(''); setInvite('')
    try {
      const result = await apiRequest<{ code: string; role: string; expiresAt: string }>(
        `/api/staff/workshops/${workshopId}/invitations`,
        { method: 'POST', body: JSON.stringify({ role: inviteRole, expiresInHours }) },
      )
      setInvite(result.code)
      setNotice(`Invitation created for ${humanize(result.role)}. Copy the code and share it with the new member.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create invitation.')
    } finally { setSaving(false) }
  }

  return (
    <section className="module-page">
      <header className="module-page-heading">
        <div><span className="module-eyebrow">WORKSPACE / PEOPLE</span><h1>Team & members</h1><p>See who has access to this workshop and invite people into the right role.</p></div>
        <span className="module-count">{members.length} members</span>
      </header>
      {error && <div className="form-error">{error}</div>}
      {notice && <div className="module-notice">{notice}</div>}
      <div className="module-columns">
        <article className="module-card">
          <div className="module-card-heading"><div><h2>Workshop members</h2><p>Roles are attached to workshop membership.</p></div><button className="module-refresh" onClick={() => void load()} disabled={loading}>↻ Refresh</button></div>
          {loading ? <div className="module-empty">Loading team members…</div> : members.length === 0 ? <div className="module-empty">No members found.</div> : (
            <div className="member-list">{members.map(member => <div className="member-row" key={member.id}><div className="member-avatar">{member.user.name.trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase()}</div><div className="member-main"><strong>{member.user.name}</strong><span>{member.user.email}</span></div><span className={`role-pill role-${member.role.toLowerCase()}`}>{humanize(member.role)}</span></div>)}</div>
          )}
        </article>
        <article className="module-card invite-card">
          <div className="module-card-heading"><div><h2>Invite a teammate</h2><p>Create a secure, time-limited invitation code.</p></div></div>
          {canInvite ? <form className="module-form" onSubmit={createInvite}>
            <label>Workshop role<select value={inviteRole} onChange={event => setInviteRole(event.target.value as typeof inviteRole)}><option value="MANAGER">Manager</option><option value="TECHNICIAN">Technician</option><option value="STOREKEEPER">Storekeeper</option></select></label>
            <label>Invitation validity<select value={expiresInHours} onChange={event => setExpiresInHours(Number(event.target.value))}><option value={24}>24 hours</option><option value={72}>3 days</option><option value={168}>7 days</option><option value={336}>14 days</option><option value={720}>30 days</option></select></label>
            <button className="module-primary" type="submit" disabled={saving}>{saving ? 'Creating invitation…' : 'Generate invitation code'}</button>
            {invite && <div className="invite-code-panel"><span>ONE-TIME INVITATION CODE</span><strong>{invite}</strong><button type="button" onClick={() => { void navigator.clipboard.writeText(invite); setNotice('Invitation code copied.') }}>Copy code</button></div>}
          </form> : <div className="module-empty">Only the workshop owner can create invitations. Ask the owner to invite new members.</div>}
        </article>
      </div>
    </section>
  )
}

export function ActivityHistory({ workshopId }: { workshopId: string }) {
  const [result, setResult] = useState<ActivityResult | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      setResult(await apiRequest<ActivityResult>(`/api/staff/workshops/${workshopId}/activity?page=${page}&pageSize=20`))
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load activity history.') }
    finally { setLoading(false) }
  }, [workshopId, page])

  useEffect(() => { void load() }, [load])

  return (
    <section className="module-page">
      <header className="module-page-heading"><div><span className="module-eyebrow">WORKSPACE / AUDIT</span><h1>Activity history</h1><p>A chronological record of changes and actions across this workshop.</p></div><button className="module-refresh" onClick={() => void load()} disabled={loading}>↻ Refresh</button></header>
      {error && <div className="form-error">{error}</div>}
      <article className="module-card">
        <div className="module-card-heading"><div><h2>Recent activity</h2><p>{result?.pagination.total ?? 0} recorded events</p></div><span className="module-count">Newest first</span></div>
        {loading ? <div className="module-empty">Loading activity…</div> : !result?.items.length ? <div className="module-empty">No activity has been recorded yet.</div> : <div className="activity-list">{result.items.map(item => <div className="activity-row" key={item.id}><span className="activity-dot" /><div><strong>{item.summary}</strong><p>{item.actor?.name ?? 'System'} · {humanize(item.entityType)} · {humanize(item.action)}</p><time>{stamp(item.createdAt)}</time></div></div>)}</div>}
        {result && result.pagination.totalPages > 1 && <div className="module-pagination"><button className="module-refresh" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {result.pagination.page} of {result.pagination.totalPages}</span><button className="module-refresh" disabled={page >= result.pagination.totalPages || loading} onClick={() => setPage(value => value + 1)}>Next</button></div>}
      </article>
    </section>
  )
}
