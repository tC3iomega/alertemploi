'use client';

import { useState } from 'react';
import { updateKeywordFilters, updateExperienceFilter } from '../actions';

export function FiltersClient({
  initialKeywords,
  initialMaxExperienceYears,
}: {
  initialKeywords: string[];
  initialMaxExperienceYears: number | null;
}) {
  const [keywords, setKeywords] = useState(initialKeywords);
  const [input, setInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [maxYears, setMaxYears] = useState<string>(initialMaxExperienceYears?.toString() ?? '');
  const [yearsSaving, setYearsSaving] = useState(false);
  const [yearsError, setYearsError] = useState<string | null>(null);
  const [yearsSaved, setYearsSaved] = useState(false);

  async function save(next: string[]) {
    setSaving(true);
    setError(null);
    const result = await updateKeywordFilters(next);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return false;
    }
    setKeywords(next);
    return true;
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const kw = input.trim().toLowerCase();
    if (!kw) return;
    if (keywords.some((k) => k.toLowerCase() === kw)) {
      setInput('');
      return;
    }
    if (await save([...keywords, kw])) setInput('');
  }

  async function handleSaveYears(e: React.FormEvent) {
    e.preventDefault();
    setYearsError(null);
    setYearsSaved(false);
    const val = maxYears.trim();
    const years = val === '' ? null : parseInt(val, 10);
    if (val !== '' && (isNaN(years!) || years! < 0 || years! > 50)) {
      setYearsError('Entrez un nombre entre 0 et 50, ou laissez vide pour désactiver.');
      return;
    }
    setYearsSaving(true);
    const result = await updateExperienceFilter(years);
    setYearsSaving(false);
    if (result.error) { setYearsError(result.error); return; }
    setYearsSaved(true);
  }

  return (
    <div style={{ padding: '20px 16px 96px', maxWidth: 560, margin: '0 auto' }}>
      <h1 style={{ fontSize: 22, fontWeight: 600, color: 'var(--ae-text)', margin: '16px 0 6px' }}>
        Filtres de mots-clés
      </h1>
      <p style={{ fontSize: 14, color: 'var(--ae-text-muted)', marginBottom: 24, lineHeight: 1.6 }}>
        Les offres dont le titre contient un de ces mots-clés sont automatiquement exclues.
        Utile pour filtrer les stages, alternances, postes seniors, etc.
      </p>

      <div style={{
        background: 'var(--ae-blue-bg-soft)', border: '1px solid var(--ae-blue-bg)',
        borderRadius: 10, padding: '12px 16px', marginBottom: 20,
      }}>
        <p style={{ fontSize: 12, color: 'var(--ae-primary-strong)', margin: 0, lineHeight: 1.6 }}>
          Exemples : <strong>stage</strong>, <strong>alternance</strong>, <strong>senior</strong>,
          <strong> 10 ans</strong>, <strong>junior</strong>, <strong>freelance</strong>
        </p>
      </div>

      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Mot-clé à exclure"
          disabled={saving}
          maxLength={80}
          style={{
            flex: 1, minWidth: 0, fontSize: 14, padding: '10px 12px',
            border: '1px solid var(--ae-border)', borderRadius: 9,
            background: 'var(--ae-surface)', color: 'var(--ae-text)',
          }}
        />
        <button
          type="submit"
          disabled={saving || !input.trim()}
          style={{
            fontSize: 13, fontWeight: 600, color: 'white', background: 'var(--ae-primary-bg)',
            border: 'none', borderRadius: 9, padding: '0 16px',
            cursor: saving || !input.trim() ? 'not-allowed' : 'pointer',
            opacity: saving || !input.trim() ? 0.5 : 1,
          }}
        >
          Ajouter
        </button>
      </form>

      {error && (
        <div style={{
          fontSize: 13, color: 'var(--ae-red-text)', background: 'var(--ae-red-bg)',
          border: '1px solid var(--ae-red-border)',
          borderRadius: 9, padding: '10px 14px', marginBottom: 16,
        }}>
          {error}
        </div>
      )}

      {keywords.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--ae-text-subtle)', textAlign: 'center', padding: '24px 0' }}>
          Aucun filtre configuré — toutes les offres sont affichées.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {keywords.map((kw) => (
            <div key={kw} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
              background: 'var(--ae-surface)', border: '0.5px solid var(--ae-border)',
              borderRadius: 10, padding: '10px 14px',
            }}>
              <span style={{ fontSize: 14, color: 'var(--ae-text)', overflowWrap: 'anywhere' }}>{kw}</span>
              <button
                onClick={() => save(keywords.filter((k) => k !== kw))}
                disabled={saving}
                aria-label={`Retirer ${kw}`}
                style={{
                  fontSize: 12, color: 'var(--ae-red)', background: 'none', border: 'none',
                  cursor: saving ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
                }}
              >
                Retirer
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Filtre expérience */}
      <div style={{ marginTop: 32, paddingTop: 24, borderTop: '0.5px solid var(--ae-border)' }}>
        <h2 style={{ fontSize: 17, fontWeight: 600, color: 'var(--ae-text)', marginBottom: 6 }}>
          Filtre d&apos;expérience
        </h2>
        <p style={{ fontSize: 14, color: 'var(--ae-text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
          Exclure automatiquement les offres dont la description mentionne plus de X ans d&apos;expérience requis.
          Laissez vide pour désactiver.
        </p>
        <form onSubmit={handleSaveYears} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="number"
            value={maxYears}
            onChange={(e) => { setMaxYears(e.target.value); setYearsSaved(false); }}
            placeholder="ex : 3"
            min={0}
            max={50}
            disabled={yearsSaving}
            style={{
              width: 90, fontSize: 14, padding: '10px 12px',
              border: '1px solid var(--ae-border)', borderRadius: 9,
              background: 'var(--ae-surface)', color: 'var(--ae-text)',
            }}
          />
          <span style={{ fontSize: 13, color: 'var(--ae-text-muted)' }}>ans max</span>
          <button
            type="submit"
            disabled={yearsSaving}
            style={{
              fontSize: 13, fontWeight: 600, color: 'white', background: 'var(--ae-primary-bg)',
              border: 'none', borderRadius: 9, padding: '10px 16px',
              cursor: yearsSaving ? 'not-allowed' : 'pointer',
              opacity: yearsSaving ? 0.5 : 1,
            }}
          >
            {yearsSaving ? '...' : 'Enregistrer'}
          </button>
          {yearsSaved && (
            <span style={{ fontSize: 12, color: 'var(--ae-green-text)' }}>✓ Sauvegardé</span>
          )}
        </form>
        {yearsError && (
          <div style={{
            fontSize: 13, color: 'var(--ae-red-text)', background: 'var(--ae-red-bg)',
            border: '1px solid var(--ae-red-border)',
            borderRadius: 9, padding: '10px 14px', marginTop: 10,
          }}>
            {yearsError}
          </div>
        )}
        <p style={{ fontSize: 11, color: 'var(--ae-text-subtle)', marginTop: 10, lineHeight: 1.5 }}>
          Analysé dans la description de l&apos;offre. Exemple : avec 3 ans, une offre mentionnant
          &ldquo;5 ans d&apos;expérience requis&rdquo; sera exclue.
        </p>
      </div>
    </div>
  );
}
