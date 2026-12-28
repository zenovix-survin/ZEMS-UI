import { useCallback, useEffect, useState } from 'react'
import type {
  ProductivityClassification,
  ProductivityRule,
  ProductivityRuleType,
} from '../types/monitoring.ts'
import { monitoringService } from '../services/monitoringService.ts'
import './MonitoringPages.css'

const EMPTY_FORM: {
  ruleType: ProductivityRuleType
  matchValue: string
  classification: ProductivityClassification
  priority: number
} = {
  ruleType: 'Application',
  matchValue: '',
  classification: 'Productive',
  priority: 1,
}

export function ProductivityRulesPage() {
  const [rules, setRules] = useState<ProductivityRule[]>([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadRules = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const list = await monitoringService.getProductivityRules()
      setRules(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load productivity rules.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadRules()
  }, [loadRules])

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setEditingId(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.matchValue.trim()) {
      setError('Please enter an application name or website domain.')
      return
    }
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const payload = {
        ruleType: form.ruleType,
        matchValue: form.matchValue.trim(),
        classification: form.classification,
        priority: Math.max(1, Number(form.priority) || 1),
      }
      if (editingId !== null) {
        await monitoringService.updateProductivityRule(editingId, payload)
        setSuccess('Productivity rule updated.')
      } else {
        await monitoringService.createProductivityRule(payload)
        setSuccess('Productivity rule created.')
      }
      resetForm()
      await loadRules()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save rule.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (rule: ProductivityRule) => {
    setEditingId(rule.id)
    setForm({
      ruleType: (rule.ruleType === 'Website' ? 'Website' : 'Application'),
      matchValue: rule.matchValue,
      classification:
        rule.classification === 'Unproductive' || rule.classification === 'Neutral'
          ? rule.classification
          : 'Productive',
      priority: rule.priority,
    })
    setError('')
    setSuccess('')
  }

  const handleDelete = async (rule: ProductivityRule) => {
    if (!window.confirm(`Delete rule for "${rule.matchValue}"?`)) return
    setError('')
    setSuccess('')
    try {
      await monitoringService.deleteProductivityRule(rule.id)
      setSuccess(`Deleted rule for "${rule.matchValue}".`)
      if (editingId === rule.id) resetForm()
      await loadRules()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete rule.')
    }
  }

  return (
    <div className="mon-page">
      <div className="mon-card">
        <div className="mon-card-header">
          <div>
            <h3>{editingId !== null ? 'Edit Productivity Rule' : 'Add Productivity Rule'}</h3>
            <p className="mon-subtitle">
              Classify desktop applications (e.g., <code>devenv.exe</code>) or websites (e.g., <code>github.com</code>). Higher priority rules match first.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="mon-form-grid">
            <div className="mon-field">
              <label htmlFor="rule-type">Rule Type</label>
              <select
                id="rule-type"
                value={form.ruleType}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    ruleType: e.target.value as ProductivityRuleType,
                  }))
                }
              >
                <option value="Application">Application</option>
                <option value="Website">Website</option>
              </select>
            </div>

            <div className="mon-field">
              <label htmlFor="rule-match">Match Value</label>
              <input
                id="rule-match"
                type="text"
                placeholder={form.ruleType === 'Application' ? 'e.g. code.exe' : 'e.g. github.com'}
                value={form.matchValue}
                onChange={(e) => setForm((p) => ({ ...p, matchValue: e.target.value }))}
                required
              />
            </div>

            <div className="mon-field">
              <label htmlFor="rule-class">Classification</label>
              <select
                id="rule-class"
                value={form.classification}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    classification: e.target.value as ProductivityClassification,
                  }))
                }
              >
                <option value="Productive">Productive</option>
                <option value="Unproductive">Unproductive</option>
                <option value="Neutral">Neutral</option>
              </select>
            </div>

            <div className="mon-field">
              <label htmlFor="rule-priority">Priority</label>
              <input
                id="rule-priority"
                type="number"
                min={1}
                value={form.priority}
                onChange={(e) =>
                  setForm((p) => ({ ...p, priority: Number(e.target.value) || 1 }))
                }
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
            <button type="submit" className="mon-btn mon-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId !== null ? 'Update Rule' : 'Add Rule'}
            </button>
            {editingId !== null && (
              <button type="button" className="mon-btn mon-btn-secondary" onClick={resetForm}>
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      {error && (
        <div className="mon-alert mon-alert-error">
          <span>{error}</span>
          <button type="button" className="mon-btn mon-btn-secondary mon-btn-sm" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div className="mon-alert mon-alert-success">
          <span>{success}</span>
          <button type="button" className="mon-btn mon-btn-secondary mon-btn-sm" onClick={() => setSuccess('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className="mon-card">
        <div className="mon-card-header">
          <h3>Configured Rules ({rules.length})</h3>
          <button
            type="button"
            className="mon-btn mon-btn-secondary mon-btn-sm"
            disabled={loading}
            onClick={() => void loadRules()}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loading && rules.length === 0 ? (
          <div className="mon-empty">Loading rules...</div>
        ) : rules.length === 0 ? (
          <div className="mon-empty">No productivity rules configured yet.</div>
        ) : (
          <div className="mon-table-wrap">
            <table className="mon-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Match Value</th>
                  <th>Classification</th>
                  <th>Priority</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td>
                      <span
                        className={`mon-badge ${
                          rule.ruleType === 'Website'
                            ? 'mon-badge-neutral'
                            : 'mon-badge-unclassified'
                        }`}
                      >
                        {rule.ruleType}
                      </span>
                    </td>
                    <td>
                      <strong>{rule.matchValue}</strong>
                    </td>
                    <td>
                      <span
                        className={`mon-badge mon-badge-${rule.classification.toLowerCase()}`}
                      >
                        {rule.classification}
                      </span>
                    </td>
                    <td>{rule.priority}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <button
                          type="button"
                          className="mon-btn mon-btn-secondary mon-btn-sm"
                          onClick={() => handleEdit(rule)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="mon-btn mon-btn-danger mon-btn-sm"
                          onClick={() => void handleDelete(rule)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
