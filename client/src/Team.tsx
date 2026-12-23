import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './Team.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'
type Member = { id: string; userId: string; role: Role; createdAt: string; user: { id: string; name: string; email: string } }
type Invitation = { id: string; role: Role; expiresAt: string; code: string; workshop: { id: string; name: string } }
const roles: Role[] = ['MANAGER', 'TECHNICIAN', 'STOREKEEPER']
function label(value: string) { return value.replaceAll('_', ' ').toLowerCase().replace(/\\b\\w/g, char => char.toUpperCase()) }
function errorMessage(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong. Please try again.' }

export default function Team({ workshopId, role }: { workshopId: string; role: Role }) {
  const base = `/api/workshops/${workshopId}`
  const canInvite = role === 'OWNER'
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [inviteRole, setInviteRole] = useState<Role>('TECHNICIAN')
  const [expiresInHours, setExpiresInHours] = useState('168')
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadMembers = useCallback(async () => {
    setLoading(true); setError('')
    try { setMembers(await apiRequest<Member[]>(`${base}/members`)) }
    catch (err) { setError(errorMessage(err)) }
    finally { setLoading(false) }
  }, [base])
  useEffect(() => { void loadMembers() }, [loadMembers])

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canInvite) return
    setSaving(true); setError(''); setInvitation(null); setNotice('')
    try {
      const result = await apiRequest<Invitation>(`${base}/invitations`, {
        method: 'POST',
        body: JSON.stringify({ role: inviteRole, expiresInHours: Number(expiresInHours) }),
      })
      setInvitation(result)
      setNotice('Invitation created. Copy the code and share it with the new member.')
    } catch (err) { setError(errorMessage(err)) }
    finally { setSaving(false) }
  }

  async function copyCode() {
    if (!invitation?.code) return
    try { await navigator.clipboard.writeText(invitation.code); setNotice('Invitation code copied.') }
    catch { setError('Clipboard access is unavailable. Select and copy the invitation code manually.') }
  }

  return <section className="team-page">
    <header className="team-header"><div><div className="team-eyebrow">WORKSPACE / PEOPLE</div><h1>Team & Members</h1><p>View workshop membership and invite new team members.</p></div><button className="team-secondary" onClick={() => void loadMembers()} disabled={loading}>↻ Refresh</button></header>
    {notice && <div className="team-notice">{notice}</div>}
    {error && <div className="team-error">{error}</div>}
    <div className="team-summary"><article><span>Total members</span><strong>{members.length}</strong></article><article><span>Managers</span><strong>{members.filter(member => member.role === 'MANAGER').length}</strong></article><article><span>Technicians</span><strong>{members.filter(member => member.role === 'TECHNICIAN').length}</strong></article><article><span>Storekeepers</span><strong>{members.filter(member => member.role === 'STOREKEEPER').length}</strong></article></div>
    {canInvite && <section className="team-card"><div className="team-card-heading"><div><h2>Invite a member</h2><p>Generate a one-time invitation code for this workshop.</p></div></div><form className="team-invite-form" onSubmit={createInvitation}><label>Role<select value={inviteRole} onChange={event => setInviteRole(event.target.value as Role)}>{roles.map(item => <option key={item} value={item}>{label(item)}</option>)}</select></label><label>Expires in<select value={expiresInHours} onChange={event => setExpiresInHours(event.target.value)}><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option><option value="336">14 days</option><option value="720">30 days</option></select></label><button className="team-primary" disabled={saving}>{saving ? 'Generating...' : 'Generate invitation'}</button></form>
    {invitation && <div className="team-invitation"><div><span>INVITATION CODE · {label(invitation.role)} · EXPIRES {new Date(invitation.expiresAt).toLocaleString()}</span><strong>{invitation.code}</strong></div><button className="team-secondary" onClick={() => void copyCode()}>Copy code</button></div>}</section>}
    <section className="team-card"><div className="team-card-heading"><div><h2>Workshop members</h2><p>People who currently have access to this workshop.</p></div><span>{members.length} members</span></div>
    {loading ? <div className="team-state">Loading members...</div> : members.length === 0 ? <div className="team-state">No members found.</div> : <div className="team-table-wrap"><table className="team-table"><thead><tr><th>MEMBER</th><th>EMAIL</th><th>ROLE</th><th>JOINED</th></tr></thead><tbody>{members.map(member => <tr key={member.id}><td><strong>{member.user.name}</strong></td><td>{member.user.email}</td><td><span className={`team-role role-${member.role.toLowerCase()}`}>{label(member.role)}</span></td><td>{new Date(member.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</td></tr>)}</tbody></table></div>}
    </section>
    {!canInvite && <p className="team-permission-note">Only the workshop owner can generate invitations. You can view the current team here.</p>}
  </section>
}
