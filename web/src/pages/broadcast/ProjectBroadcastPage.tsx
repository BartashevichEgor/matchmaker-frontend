import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { tr, useLocale } from '../../shared/i18n/index';
import { ChatClientError, listConversations, sendMessage, type ChatConversation } from '../../shared/lib/api/chat-client';
import { createBroadcastId } from '../../shared/lib/api/broadcast-id';

type Step = 'recipients' | 'message' | 'sent';

export function ProjectBroadcastPage() {
  useLocale();
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = Number(user?.id);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [step, setStep] = useState<Step>('recipients');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [requested, setRequested] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const requestIds = useRef(new Map<string, string>());
  const delivered = useRef(new Set<string>());
  const inFlight = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoadState('loading');
    listConversations(controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      const owned = items.filter((item) => item.project.owner_id === userId);
      setConversations(owned);
      setProjectId(owned[0]?.project.id ?? null);
      setLoadState('ready');
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof ChatClientError && cause.status === 401) navigate('/login', { replace: true });
      else setLoadState('error');
    });
    return () => controller.abort();
  }, [navigate, revision, userId]);

  const projects = useMemo(() => [...new Map(conversations.map((item) => [item.project.id, item.project])).values()], [conversations]);
  const recipients = conversations.filter((item) => item.project.id === projectId);
  const chosen = recipients.filter((item) => selected.has(item.id));
  const project = projects.find((item) => item.id === projectId);
  const names = chosen.map((item) => item.candidate.display_name).join(', ');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current || !chosen.length || !draft.trim()) return;
    inFlight.current = true;
    setRequested(true);
    setSending(true);
    setFailed(false);
    const remaining = chosen.filter((item) => !delivered.current.has(item.id));
    for (const item of remaining) {
      if (!requestIds.current.has(item.id)) requestIds.current.set(item.id, createBroadcastId());
    }
    let unauthorized = false;
    let next = 0;
    const worker = async () => {
      while (next < remaining.length) {
        const item = remaining[next++];
        if (!item) continue;
        try {
          await sendMessage(item.id, requestIds.current.get(item.id)!, draft.trim());
          delivered.current.add(item.id);
          setSent(new Set(delivered.current));
        } catch (cause) {
          if (cause instanceof ChatClientError && cause.status === 401) unauthorized = true;
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(4, remaining.length) }, worker));
      if (unauthorized) { navigate('/login', { replace: true }); return; }
      if (delivered.current.size === chosen.length) setStep('sent');
      else setFailed(true);
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  return (
    <section className="broadcast-page broadcast-wizard" aria-labelledby="project-broadcast-title">
      {step === 'message' && !requested ? (
        <button className="button button-secondary broadcast-back" type="button" onClick={() => setStep('recipients')}>‹ {tr('broadcast_back_recipients')}</button>
      ) : <Link className="button button-secondary broadcast-back" to="/chats" onClick={(event) => { if (sending) event.preventDefault(); }}>‹ {tr('back_to_chats')}</Link>}
      <h1 id="project-broadcast-title">{step === 'recipients' ? tr('project_broadcast_new') : step === 'message' ? tr('project_broadcast_message') : tr('project_broadcast_sent')}</h1>
      {loadState === 'loading' ? <p role="status">{tr('loading_chats')}</p> : null}
      {loadState === 'error' ? (
        <div role="alert"><p>{tr('could_not_load_chats_check_your_connection_and_try_again')}</p>
          <button className="button button-secondary" type="button" onClick={() => setRevision((value) => value + 1)}>{tr('retry')}</button>
        </div>
      ) : null}
      {loadState === 'ready' && !projects.length ? <p>{tr('project_broadcast_no_recipients')}</p> : null}
      {loadState === 'ready' && projects.length > 0 && step === 'recipients' ? (
        <>
          <p>{tr('project_broadcast_choose')}</p>
          {projects.length > 1 ? (
            <label className="broadcast-field">{tr('project_noun')}
              <select value={projectId ?? ''} onChange={(event) => { setProjectId(Number(event.target.value)); setSelected(new Set()); }}>
                {projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
          ) : <strong>{project?.title}</strong>}
          <div className="broadcast-recipients">
            {recipients.map((item) => (
              <label className="broadcast-recipient" key={item.id}>
                <span className="chat-preview__avatar" aria-hidden="true">{item.candidate.display_name.trim().charAt(0).toLocaleUpperCase() || '?'}</span>
                <span><strong>{item.candidate.display_name}</strong>{item.candidate.headline ? <small>{item.candidate.headline}</small> : null}</span>
                <input type="checkbox" checked={selected.has(item.id)} onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((current) => {
                    const next = new Set(current);
                    if (checked) next.add(item.id); else next.delete(item.id);
                    return next;
                  });
                }} />
              </label>
            ))}
          </div>
          <button className="button button-primary" type="button" disabled={!chosen.length} onClick={() => setStep('message')}>
            {tr('project_broadcast_compose', { count: chosen.length })}
          </button>
        </>
      ) : null}
      {step === 'message' ? (
        <form className="broadcast-wizard__form" onSubmit={(event) => void submit(event)}>
          <div className="broadcast-summary"><strong>{tr('project_broadcast_from', { title: project?.title ?? '' })}</strong><p>{names}</p></div>
          <label className="broadcast-field">{tr('message')}
            <textarea rows={5} maxLength={4000} value={draft} disabled={requested} placeholder={tr('write_a_message')}
              onChange={(event) => setDraft(event.target.value)} />
          </label>
          <p className="broadcast-hint">{tr('project_broadcast_private')}</p>
          {requested ? <p role="status">{tr('project_broadcast_progress', { sent: sent.size, count: chosen.length })}</p> : null}
          {failed ? <p className="chat-page__error" role="alert">{tr('project_broadcast_partial')}</p> : null}
          <button className="button button-primary" type="submit" disabled={sending || !draft.trim() || !chosen.length}>
            {sending ? tr('broadcast_sending') : failed ? tr('retry_sending') : tr('project_broadcast_send', { count: chosen.length })}
          </button>
        </form>
      ) : null}
      {step === 'sent' ? (
        <>
          <div className="broadcast-summary"><strong>{tr('project_broadcast_sent_count', { count: sent.size })}</strong><p>{names}</p></div>
          <Link className="button button-primary" to="/chats">{tr('back_to_chats')}</Link>
        </>
      ) : null}
    </section>
  );
}
