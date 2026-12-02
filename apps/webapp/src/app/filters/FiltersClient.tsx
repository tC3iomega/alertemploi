'use client';

import { useState } from 'react';
import { updateKeywordFilters } from '../actions';

export function FiltersClient({ initialKeywords }: { initialKeywords: string[] }) {
  const [keywords, setKeywords] = useState(initialKeywords);
  const [input, setInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    </div>
  );
}
