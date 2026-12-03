'use client';

import { useState } from 'react';
import Link from 'next/link';
import { updateCV } from '../actions';

export function CvClient({ initialCv, isPaid }: { initialCv: string; isPaid: boolean }) {
  const [cv, setCv] = useState(initialCv);
  const [saved, setSaved] = useState(initialCv);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setOk(false);
    const result = await updateCV(cv);
    setSaving(false);
    if (result.error) { setError(result.error); return; }
    setSaved(cv);
    setOk(true);
  }

  return (
    <div style={{ padding: '20px 16px 96px', maxWidth: 600, margin: '0 auto' }}>
      <h1 style={{ fontSize: 22, fontWeight: 600, color: 'var(--ae-text)', margin: '16px 0 6px' }}>
        Mon CV
      </h1>
      <p style={{ fontSize: 14, color: 'var(--ae-text-muted)', marginBottom: 24, lineHeight: 1.6 }}>
        Collez le texte de votre CV. Il sera utilisé pour calculer un score de compatibilité
        avec chaque offre d&apos;emploi.
      </p>

      {!isPaid && (
        <div style={{
          background: 'var(--ae-blue-bg-soft)', border: '1px solid var(--ae-blue-bg)',
          borderRadius: 10, padding: '12px 16px', marginBottom: 20,
        }}>
          <p style={{ fontSize: 13, color: 'var(--ae-primary-strong)', margin: 0, lineHeight: 1.6 }}>
            Le matching CV/offre est disponible uniquement pour les abonnés.{' '}
            <Link href="/upgrade" style={{ fontWeight: 600, textDecoration: 'underline' }}>
              S&apos;abonner
            </Link>
          </p>
        </div>
      )}

      <form onSubmit={handleSave}>
        <textarea
          value={cv}
          onChange={(e) => { setCv(e.target.value); setOk(false); }}
          placeholder="Collez ici le texte de votre CV…&#10;&#10;Exemple : expériences, compétences, formations, langues…"
          rows={18}
          maxLength={12000}
          disabled={saving}
          style={{
            width: '100%', fontSize: 13, padding: '12px 14px',
            border: '1px solid var(--ae-border)', borderRadius: 10,
            background: 'var(--ae-surface)', color: 'var(--ae-text)',
            resize: 'vertical', lineHeight: 1.65, boxSizing: 'border-box',
            fontFamily: 'inherit',
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
          <span style={{ fontSize: 11, color: 'var(--ae-text-subtle)' }}>
            {cv.length}/12 000 caractères
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {ok && (
              <span style={{ fontSize: 12, color: 'var(--ae-green-text)' }}>✓ Sauvegardé</span>
            )}
            {error && (
              <span style={{ fontSize: 12, color: 'var(--ae-red-text)' }}>{error}</span>
            )}
            <button
              type="submit"
              disabled={saving || cv === saved}
              style={{
                fontSize: 13, fontWeight: 600, color: 'white',
                background: 'var(--ae-primary-bg)', border: 'none',
                borderRadius: 9, padding: '10px 20px',
                cursor: saving || cv === saved ? 'not-allowed' : 'pointer',
                opacity: saving || cv === saved ? 0.5 : 1,
              }}
            >
              {saving ? '…' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </form>

      {isPaid && cv.trim().length >= 50 && (
        <p style={{ fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 16, lineHeight: 1.5 }}>
          Votre CV est enregistré. Ouvrez n&apos;importe quelle offre pour voir votre score de compatibilité.
        </p>
      )}
    </div>
  );
}
