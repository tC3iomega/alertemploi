'use client';

import { useState, useRef } from 'react';

import { Job, JobLabel, JobStatus } from '@alertemploi/core';
import { JobDescription, JobSummary, toast, useError, useSdk } from '@alertemploi/ui';
import { upsertJobNote, matchJobWithCV } from '@/app/actions';

function MatchScoreBadge({ score }: { score: number }) {
  const color = score >= 70 ? '#16a34a' : score >= 40 ? '#d97706' : '#dc2626';
  const bg = score >= 70 ? '#f0fdf4' : score >= 40 ? '#fffbeb' : '#fef2f2';
  const border = score >= 70 ? '#bbf7d0' : score >= 40 ? '#fde68a' : '#fecaca';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{
        fontSize: 28, fontWeight: 700, color,
        background: bg, border: `1px solid ${border}`,
        borderRadius: 10, padding: '6px 14px', lineHeight: 1,
      }}>
        {score}%
      </div>
      <div style={{ fontSize: 13, color: 'var(--ae-text-muted)' }}>
        {score >= 70 ? 'Bonne compatibilité' : score >= 40 ? 'Compatibilité partielle' : 'Faible compatibilité'}
      </div>
    </div>
  );
}

export type JobDetailsProps = {
  job: Job;
  initialNote?: string;
  initialMatch?: { score: number; explanation: string } | null;
  isPaid?: boolean;
  hasCV?: boolean;
};
export function JobDetails({
  job: initialJob,
  initialNote = '',
  initialMatch = null,
  isPaid = false,
  hasCV = false,
}: JobDetailsProps) {
  const { handleError } = useError();
  const sdk = useSdk();

  const [job, setJob] = useState<Job>(initialJob);
  const [note, setNote] = useState(initialNote);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const savedNoteRef = useRef(initialNote);
  const [match, setMatch] = useState<{ score: number; explanation: string } | null>(initialMatch);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);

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

  async function handleMatch() {
    setMatchLoading(true);
    setMatchError(null);
    const result = await matchJobWithCV(job.id);
    setMatchLoading(false);
    if ('error' in result) {
      setMatchError(result.error);
    } else {
      setMatch(result);
    }
  }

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

      {/* Matching CV */}
      {isPaid && (
        <div style={{ marginTop: 24, padding: '16px', background: 'var(--ae-surface)', border: '0.5px solid var(--ae-border)', borderRadius: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--ae-text)', margin: 0 }}>
                Match avec mon profil
              </h2>
              {!hasCV && !match && (
                <p style={{ fontSize: 12, color: 'var(--ae-text-muted)', margin: '4px 0 0' }}>
                  <a href="/cv" style={{ color: 'var(--ae-primary)', textDecoration: 'underline' }}>Ajoutez votre CV</a> pour analyser cette offre.
                </p>
              )}
            </div>
            {hasCV && (
              <button
                onClick={handleMatch}
                disabled={matchLoading}
                style={{
                  fontSize: 13, fontWeight: 600, color: 'white',
                  background: 'var(--ae-primary-bg)', border: 'none',
                  borderRadius: 9, padding: '8px 16px', whiteSpace: 'nowrap',
                  cursor: matchLoading ? 'not-allowed' : 'pointer',
                  opacity: matchLoading ? 0.6 : 1,
                }}
              >
                {matchLoading ? 'Analyse en cours…' : match ? 'Réanalyser' : 'Analyser'}
              </button>
            )}
          </div>

          {match && (
            <div style={{ marginTop: 14 }}>
              <MatchScoreBadge score={match.score} />
              <p style={{ fontSize: 13, color: 'var(--ae-text-muted)', marginTop: 10, lineHeight: 1.6 }}>
                {match.explanation}
              </p>
            </div>
          )}

          {matchError && (
            <p style={{ fontSize: 12, color: 'var(--ae-red-text)', marginTop: 10 }}>{matchError}</p>
          )}
        </div>
      )}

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
