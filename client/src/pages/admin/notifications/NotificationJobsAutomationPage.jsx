import React, { useEffect, useState, useCallback } from 'react';
import { Play, Pause, RotateCcw, Workflow, Clock, ShieldAlert, Plus, FlaskConical } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const extract = (res) => res?.data?.data ?? res?.data ?? null;

export default function NotificationJobsAutomationPage({ mode = 'jobs' }) {
  const toast = useToast();
  const [jobs, setJobs] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [wfHistory, setWfHistory] = useState([]);
  const [testResult, setTestResult] = useState(null);

  const [builderForm, setBuilderForm] = useState({
    name: '',
    description: '',
    trigger_event: 'payment_verified',
    conditionField: 'status',
    conditionOp: 'equals',
    conditionValue: 'verified',
    actionType: 'notify_roles',
    actionRoles: 'chairman,accountant',
    actionTitle: 'Automated Workflow Notice',
    actionMessage: 'Triggered cleanly from institutional event.',
  });

  const loadData = useCallback(async () => {
    try {
      if (mode === 'workflows' || mode === 'builder') {
        const res = await apiClient.get('/admin/notifications/workflows');
        const data = extract(res) || {};
        setWorkflows(data.automations || []);
        setWfHistory(data.history || []);
      } else {
        const [jobsRes, execRes] = await Promise.all([
          apiClient.get('/admin/notifications/jobs'),
          apiClient.get('/admin/notifications/jobs/executions', {
            params: { status: mode === 'failed-jobs' ? 'failed' : undefined },
          }),
        ]);
        setJobs(extract(jobsRes) || []);
        setExecutions(extract(execRes) || []);
      }
    } catch {
      toast.error('Failed to load jobs or workflow automation state');
    }
  }, [mode, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleJob = async (job) => {
    try {
      await apiClient.patch(`/admin/notifications/jobs/${job.id}/toggle`, { is_enabled: !job.is_enabled });
      toast.success(`Job ${!job.is_enabled ? 'resumed' : 'paused'}`);
      loadData();
    } catch {
      toast.error('Failed to update job state');
    }
  };

  const handleRunJob = async (job) => {
    try {
      const res = await apiClient.post(`/admin/notifications/jobs/${job.id}/run`);
      const data = extract(res);
      if (!data?.acquired) {
        toast.info('Job lock is currently held by another worker');
      } else {
        toast.success(`Executed cleanly (${data.execution?.notifications_generated ?? 0} notification(s))`);
      }
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Job execution failed');
    }
  };

  const handleRetryExecution = async (execId) => {
    try {
      await apiClient.post(`/admin/notifications/jobs/executions/${execId}/retry`);
      toast.success('Safe execution retry processed');
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Retry blocked or failed');
    }
  };

  const handleCreateWorkflow = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/admin/notifications/workflows', {
        name: builderForm.name,
        description: builderForm.description,
        trigger_event: builderForm.trigger_event,
        conditions_json: [
          {
            field: builderForm.conditionField,
            op: builderForm.conditionOp,
            value: builderForm.conditionValue,
          },
        ],
        actions_json: [
          {
            type: builderForm.actionType,
            roles: builderForm.actionRoles.split(',').map((s) => s.trim()).filter(Boolean),
            title: builderForm.actionTitle,
            message: builderForm.actionMessage,
            channels: ['in_app'],
          },
        ],
      });
      toast.success('Workflow automation created cleanly');
      setBuilderForm({ ...builderForm, name: '', description: '' });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save workflow');
    }
  };

  const handleTestWorkflow = async (wf, isTestMode = true) => {
    try {
      const res = await apiClient.post(`/admin/notifications/workflows/${wf.id}/execute`, {
        isTestMode,
        payload: { status: 'verified', amount: 1500 },
      });
      const data = extract(res);
      setTestResult(data);
      toast.success(isTestMode ? 'Dry-run test passed safely (no live mutations)' : 'Workflow executed live');
      loadData();
    } catch {
      toast.error('Workflow execution failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === 'job-history'
              ? 'Scheduled Job Execution History'
              : mode === 'failed-jobs'
                ? 'Failed Jobs & Retry Queue'
                : mode === 'workflows'
                  ? 'Institutional Workflow Automations'
                  : mode === 'builder'
                    ? 'Safe Visual Workflow Automation Builder'
                    : 'Scheduled Jobs & Distributed Locks'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            PostgreSQL-locked job execution, safe retry recovery, and declarative trigger-condition-action automation.
          </p>
        </div>

        {mode === 'jobs' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jobs.map((job) => (
              <div key={job.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600" />
                      <h3 className="font-bold text-sm text-slate-900">{job.job_name}</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{job.description}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      job.is_enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {job.last_status || 'idle'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 space-y-0.5">
                  <p>Schedule: <code className="bg-slate-100 px-1 rounded">{job.cron_expression}</code> · Executions: {job.total_executions}</p>
                  <p>Lock State: {job.locked_by ? `Locked by ${job.locked_by}` : 'Unlocked (Ready)'}</p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleToggleJob(job)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    {job.is_enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {job.is_enabled ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunJob(job)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5" /> Run Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {(mode === 'jobs' || mode === 'job-history' || mode === 'failed-jobs') && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2 text-sm font-bold text-slate-900">
              {mode === 'failed-jobs' ? <ShieldAlert className="w-4 h-4 text-rose-600" /> : <Clock className="w-4 h-4 text-blue-600" />}
              Execution Audit Log
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Job</th>
                  <th className="p-3">Worker</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Processed / Created</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Error</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {executions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      No job execution history recorded in this filter.
                    </td>
                  </tr>
                ) : (
                  executions.map((ex) => (
                    <tr key={ex.id}>
                      <td className="p-3 font-semibold text-slate-900">{ex.job_name}</td>
                      <td className="p-3">{ex.worker_id}</td>
                      <td className="p-3 uppercase font-bold">{ex.status}</td>
                      <td className="p-3">{ex.records_processed} / {ex.notifications_generated}</td>
                      <td className="p-3">{ex.duration_ms ?? 0}ms</td>
                      <td className="p-3 text-rose-600">{ex.error_message || '—'}</td>
                      <td className="p-3 text-right">
                        {(ex.status === 'failed' || ex.status === 'dead_letter') && (
                          <button
                            type="button"
                            onClick={() => handleRetryExecution(ex.id)}
                            className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-semibold inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" /> Safe Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {mode === 'builder' && (
          <form onSubmit={handleCreateWorkflow} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-600" /> Define Structured Workflow Rule (Zero Custom Code)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                required
                placeholder="Workflow Name"
                value={builderForm.name}
                onChange={(e) => setBuilderForm({ ...builderForm, name: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <select
                value={builderForm.trigger_event}
                onChange={(e) => setBuilderForm({ ...builderForm, trigger_event: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="payment_verified">Payment Verified</option>
                <option value="attendance_marked_absent">Attendance Marked Absent</option>
                <option value="expense_submitted">Expense Approval Submitted</option>
                <option value="leave_decided">Leave Request Decided</option>
                <option value="exam_marks_published">Exam Marks Published</option>
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                placeholder="Condition field (e.g. status)"
                value={builderForm.conditionField}
                onChange={(e) => setBuilderForm({ ...builderForm, conditionField: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <select
                value={builderForm.conditionOp}
                onChange={(e) => setBuilderForm({ ...builderForm, conditionOp: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="equals">Equals</option>
                <option value="gte">Greater or Equal</option>
                <option value="contains">Contains</option>
              </select>
              <input
                placeholder="Expected value"
                value={builderForm.conditionValue}
                onChange={(e) => setBuilderForm({ ...builderForm, conditionValue: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={builderForm.actionType}
                onChange={(e) => setBuilderForm({ ...builderForm, actionType: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="notify_roles">Notify Institutional Roles</option>
                <option value="notify_student_and_parent">Notify Student & Verified Parent</option>
              </select>
              <input
                placeholder="Target roles comma-separated"
                value={builderForm.actionRoles}
                onChange={(e) => setBuilderForm({ ...builderForm, actionRoles: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <input
                placeholder="Notification Title"
                value={builderForm.actionTitle}
                onChange={(e) => setBuilderForm({ ...builderForm, actionTitle: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
              Save Workflow Automation
            </button>
          </form>
        )}

        {(mode === 'workflows' || mode === 'builder') && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {workflows.map((wf) => (
                <div key={wf.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      <Workflow className="w-4 h-4 text-blue-600" /> {wf.name}
                    </span>
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                      {wf.trigger_event}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{wf.description}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <span className="text-slate-500">Executions: {wf.execution_count}</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleTestWorkflow(wf, true)}
                        className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1"
                      >
                        <FlaskConical className="w-3 h-3" /> Test Mode
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTestWorkflow(wf, false)}
                        className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" /> Run
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {testResult?.execution && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <p className="font-bold">Workflow Run Summary ({testResult.execution.status})</p>
                <p className="mt-1">{testResult.execution.summary}</p>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <div className="p-3.5 border-b border-slate-100 text-xs font-bold text-slate-800">
                Workflow Execution History
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-2.5">Workflow</th>
                    <th className="p-2.5">Mode</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Summary</th>
                    <th className="p-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {wfHistory.map((h) => (
                    <tr key={h.id}>
                      <td className="p-2.5 font-semibold">{h.automation_name}</td>
                      <td className="p-2.5">{h.is_test_mode ? 'Test Dry-Run' : 'Live'}</td>
                      <td className="p-2.5 uppercase font-bold">{h.status}</td>
                      <td className="p-2.5 text-slate-600">{h.summary}</td>
                      <td className="p-2.5 text-slate-400">{new Date(h.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
