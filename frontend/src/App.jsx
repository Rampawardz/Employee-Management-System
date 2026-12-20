import { useCallback, useEffect, useState } from 'react';
import {
  createEmployee,
  deleteEmployee,
  getEmployees,
  updateEmployee,
} from './api/employeeApi.js';

function getErrorMessage(error) {
  const data = error?.response?.data;
  if (data?.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
    return Object.values(data.fieldErrors).join(' · ');
  }
  return data?.message || 'Something went wrong. Please try again.';
}

function initials(employee) {
  return `${employee.firstName?.[0] || ''}${employee.lastName?.[0] || ''}`.toUpperCase();
}

function EmployeeForm({ employee, onClose, onSave }) {
  const [form, setForm] = useState({
    firstName: employee?.firstName || '',
    lastName: employee?.lastName || '',
    email: employee?.email || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(form);
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="form-dialog" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">TEAM DIRECTORY</p>
            <h2 id="form-title">{employee ? 'Edit employee' : 'Add an employee'}</h2>
            <p className="dialog-copy">
              {employee ? 'Update this person’s contact details.' : 'Add someone new to your employee directory.'}
            </p>
          </div>
          <button className="icon-button close-button" type="button" onClick={onClose} aria-label="Close form">
            ×
          </button>
        </div>

        <form className="employee-form" onSubmit={submit}>
          <div className="form-row">
            <label>
              First name
              <input
                autoFocus
                autoComplete="given-name"
                name="firstName"
                value={form.firstName}
                onChange={updateField}
                maxLength="80"
                required
                placeholder="e.g. Asha"
              />
            </label>
            <label>
              Last name
              <input
                autoComplete="family-name"
                name="lastName"
                value={form.lastName}
                onChange={updateField}
                maxLength="80"
                required
                placeholder="e.g. Rao"
              />
            </label>
          </div>
          <label>
            Work email
            <input
              autoComplete="email"
              type="email"
              name="email"
              value={form.email}
              onChange={updateField}
              maxLength="254"
              required
              placeholder="asha@company.com"
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button className="button button-quiet" type="button" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button className="button button-primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : employee ? 'Save changes' : 'Add employee'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function App() {
  const [employees, setEmployees] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [notice, setNotice] = useState('');

  const refreshEmployees = useCallback(async (search = query, signal) => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await getEmployees(search, signal);
      setEmployees(result);
      setHasLoaded(true);
    } catch (error) {
      if (error.name !== 'CanceledError' && error.code !== 'ERR_CANCELED') {
        setLoadError(getErrorMessage(error));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => refreshEmployees(query, controller.signal), query ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, refreshEmployees]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function openCreateForm() {
    setEditingEmployee(null);
    setFormOpen(true);
  }

  function openEditForm(employee) {
    setEditingEmployee(employee);
    setFormOpen(true);
  }

  async function saveEmployee(form) {
    if (editingEmployee) {
      await updateEmployee(editingEmployee.id, form);
      setNotice('Employee details updated');
    } else {
      await createEmployee(form);
      setNotice('Employee added to the directory');
    }
    setFormOpen(false);
    await refreshEmployees(query);
  }

  async function removeEmployee(employee) {
    const fullName = `${employee.firstName} ${employee.lastName}`;
    if (!window.confirm(`Remove ${fullName} from the directory?`)) return;
    try {
      await deleteEmployee(employee.id);
      setNotice(`${fullName} was removed`);
      await refreshEmployees(query);
    } catch (error) {
      setLoadError(getErrorMessage(error));
    }
  }

  const connectionLabel = loadError ? 'Unavailable' : loading && !hasLoaded ? 'Connecting' : 'Connected';

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Teamspace home">
          <span className="brand-mark" aria-hidden="true">t</span>
          <span>teamspace</span>
        </a>
        <div className="topbar-right">
          <span className={`connection-pill ${loadError ? 'connection-error' : ''}`}>
            <span className="connection-dot" /> API {connectionLabel}
          </span>
          <span className="topbar-divider" />
          <span className="topbar-caption">Employee directory</span>
        </div>
      </header>

      <section className="page-content" id="top">
        <div className="page-heading">
          <div>
            <p className="eyebrow">PEOPLE OPERATIONS <span>/</span> DIRECTORY</p>
            <h1>Your people, in one place.</h1>
            <p className="page-subtitle">A clear view of your team and their contact details.</p>
          </div>
          <button className="button button-primary add-button" onClick={openCreateForm}>
            <span className="plus-mark" aria-hidden="true">+</span> Add employee
          </button>
        </div>

        <section className="summary-grid" aria-label="Directory summary">
          <article className="summary-card summary-primary">
            <div className="summary-topline">
              <span className="summary-icon people-icon" aria-hidden="true">♧</span>
              <span className="summary-label">EMPLOYEES</span>
            </div>
            <p className="summary-value">{loading && !hasLoaded ? '—' : employees.length}</p>
            <p className="summary-caption">{query.trim() ? 'Matching this search' : 'In this directory'}</p>
          </article>
          <article className="summary-card summary-note-card">
            <div className="note-art" aria-hidden="true"><span /><span /><span /><i /></div>
            <div>
              <p className="note-title">A thoughtful team starts with good details.</p>
              <p className="summary-caption">Keep names and contact information up to date.</p>
            </div>
          </article>
        </section>

        <section className="directory-panel" aria-labelledby="directory-title">
          <div className="panel-heading">
            <div>
              <h2 id="directory-title">All employees</h2>
              <p>Browse and manage your employee records.</p>
            </div>
            <label className="search-box">
              <span className="search-icon" aria-hidden="true">⌕</span>
              <span className="visually-hidden">Search employees</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name or email"
              />
              {query && <button type="button" className="clear-search" onClick={() => setQuery('')} aria-label="Clear search">×</button>}
            </label>
          </div>

          {loadError && (
            <div className="error-banner" role="alert">
              <span className="error-symbol" aria-hidden="true">!</span>
              <div><strong>Couldn’t load the directory.</strong><span>{loadError}</span></div>
              <button className="button button-quiet retry-button" onClick={() => refreshEmployees(query)}>Try again</button>
            </div>
          )}

          <div className="table-wrap">
            <table>
              <thead>
                <tr><th scope="col">EMPLOYEE</th><th scope="col">EMAIL ADDRESS</th><th scope="col">RECORD ID</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr>
              </thead>
              <tbody>
                {loading && !hasLoaded ? (
                  <tr><td className="table-message" colSpan="4"><span className="loader" /> Loading employees…</td></tr>
                ) : employees.length > 0 ? employees.map((employee) => (
                  <tr key={employee.id}>
                    <td>
                      <div className="person-cell">
                        <span className="avatar" aria-hidden="true">{initials(employee)}</span>
                        <span className="person-name">{employee.firstName} {employee.lastName}</span>
                      </div>
                    </td>
                    <td><a className="email-link" href={`mailto:${employee.email}`}>{employee.email}</a></td>
                    <td><span className="record-id">#{employee.id}</span></td>
                    <td>
                      <div className="row-actions">
                        <button className="text-action" onClick={() => openEditForm(employee)} aria-label={`Edit ${employee.firstName} ${employee.lastName}`}>Edit</button>
                        <button className="text-action delete-action" onClick={() => removeEmployee(employee)} aria-label={`Delete ${employee.firstName} ${employee.lastName}`}>Delete</button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td className="empty-cell" colSpan="4">
                    <div className="empty-state">
                      <span className="empty-icon" aria-hidden="true">⌕</span>
                      <h3>{query ? 'No matching employees' : 'Your directory is ready'}</h3>
                      <p>{query ? 'Try another name or email address.' : 'Add your first employee to get started.'}</p>
                      {!query && <button className="button button-primary" onClick={openCreateForm}>Add first employee</button>}
                    </div>
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="panel-footer">
            <span>{employees.length} {employees.length === 1 ? 'record' : 'records'} shown</span>
            <span className="footer-status"><span className="connection-dot" /> Changes save to your database</span>
          </footer>
        </section>
        <p className="page-footer">TEAMSPACE <span>·</span> EMPLOYEE MANAGEMENT</p>
      </section>

      {notice && <div className="toast" role="status"><span className="toast-check">✓</span>{notice}</div>}
      {formOpen && <EmployeeForm employee={editingEmployee} onClose={() => setFormOpen(false)} onSave={saveEmployee} />}
    </main>
  );
}

export default App;
