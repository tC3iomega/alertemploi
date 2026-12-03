'use client';

import { useState, useRef } from 'react';

import { Job, JobLabel, JobStatus } from '@alertemploi/core';
import { JobDescription, JobSummary, toast, useError, useSdk } from '@alertemploi/ui';
import { upsertJobNote } from '@/app/actions';

export type JobDetailsProps = {
  job: Job;
  initialNote?: string;
};
export function JobDetails({ job: initialJob, initialNote = '' }: JobDetailsProps) {
  const { handleError } = useError();
  const sdk = useSdk();

  const [job, setJob] = useState<Job>(initialJob);
  const [note, setNote] = useState(initialNote);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const savedNoteRef = useRef(initialNote);

  const onOpenUrl = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const onUpdateJobStatus = async (jobId: number, status: JobStatus) => {
    try {
      await sdk.updateJobStatus({ jobId, status });
      setJob((prevJob) => ({ ...prevJob, status }));
      toast({
        title: 'Statut mis à jour',
        variant: 'success',
      });
    } catch (error) {
      handleError({ error, title: 'Impossible de mettre à jour le statut' });
    }
  };

  const onUpdateLabels = async (jobId: number, labels: JobLabel[]) => {
    try {
      await sdk.updateJobLabels({ jobId, labels });
      setJob((prevJob) => ({ ...prevJob, labels }));
    } catch (error) {
      handleError({ error, title: 'Impossible de mettre à jour le label' });
    }
  };

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (note === savedNoteRef.current) return;
    setNoteSaving(true);
    setNoteError(null);
    setNoteSaved(false);
    const result = await upsertJobNote(job.id, note);
    setNoteSaving(false);
    if (result.error) {
      setNoteError(result.error);
    } else {
      savedNoteRef.current = note;
      setNoteSaved(true);
    }
  }

  return (
    <div className="px-2 py-4">
      <JobSummary
        job={job}
        onOpenUrl={onOpenUrl}
        onUpdateJobStatus={onUpdateJobStatus}
        onUpdateLabels={onUpdateLabels}
        onView={(job: Job) => onOpenUrl(job.externalUrl)}
      />

      {/* CTA passelefiltre.fr — au bon moment : l'utilisateur a vu l'offre, va décider de postuler */}
      <a
        href="https://www.passelefiltre.fr/analyse"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 flex items-start gap-3 rounded-lg border border-dashed border-blue-200 bg-blue-50/60 px-4 py-3 text-sm no-underline transition-colors hover:bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 dark:hover:bg-blue-950/50"
      >
        <span className="mt-0.5 text-lg leading-none">🎯</span>
        <span>
          <span className="font-medium text-blue-700 dark:text-blue-300">Votre CV passe-t-il le filtre ATS de cette offre ?</span>
          <span className="ml-1 text-blue-600/80 dark:text-blue-400/80">
            Analysez-le sur <span className="underline">passelefiltre.fr</span> — score, mots-clés manquants et corrections en 2 min.
          </span>
        </span>
      </a>

      {/* Note personnelle */}
      <div className="mt-6 px-2">
        <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--ae-text)', marginBottom: 8 }}>
          Ma note
        </h2>
        <form onSubmit={handleSaveNote}>
          <textarea
            value={note}
            onChange={(e) => { setNote(e.target.value); setNoteSaved(false); }}
            placeholder="Ajouter une note sur cette offre…"
            rows={3}
            maxLength={2000}
            disabled={noteSaving}
            style={{
              width: '100%', fontSize: 14, padding: '10px 12px',
              border: '1px solid var(--ae-border)', borderRadius: 9,
              background: 'var(--ae-surface)', color: 'var(--ae-text)',
              resize: 'vertical', lineHeight: 1.6, boxSizing: 'border-box',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <button
              type="submit"
              disabled={noteSaving || note === savedNoteRef.current}
              style={{
                fontSize: 13, fontWeight: 600, color: 'white',
                background: 'var(--ae-primary-bg)', border: 'none',
                borderRadius: 9, padding: '8px 16px',
                cursor: noteSaving || note === savedNoteRef.current ? 'not-allowed' : 'pointer',
                opacity: noteSaving || note === savedNoteRef.current ? 0.5 : 1,
              }}
            >
              {noteSaving ? '…' : 'Enregistrer'}
            </button>
            {noteSaved && (
              <span style={{ fontSize: 12, color: 'var(--ae-green-text)' }}>✓ Sauvegardé</span>
            )}
            {noteError && (
              <span style={{ fontSize: 12, color: 'var(--ae-red-text)' }}>{noteError}</span>
            )}
          </div>
        </form>
      </div>

      <div className="mt-6 px-2">
        <JobDescription job={job} />
      </div>
    </div>
  );
}
