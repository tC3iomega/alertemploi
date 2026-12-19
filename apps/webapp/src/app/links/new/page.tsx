'use client';

import { createLink, listSites } from '@/app/actions';
import { useRouter } from 'next/navigation';
import { usePostHog } from 'posthog-js/react';
import { useEffect, useRef, useState } from 'react';
import {
  CONTRACT_LABELS,
  GUIDED_SITES,
  buildSearchUrl,
  buildTitle,
  type City,
  type ContractType,
  type GuidedProvider,
} from './searchUrl';

type Site = { id: number; name: string; provider: string; urls: string[]; deprecated?: boolean };

export default function NewLinkPage() {
  const router = useRouter();
  const posthog = usePostHog();
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detectedSite, setDetectedSite] = useState<Site | null>(null);
  const [success, setSuccess] = useState(false);

  // Mode guidé (par défaut) : mots-clés + ville + sites. Mode avancé : URL collée.
  const [advanced, setAdvanced] = useState(false);
  const [keywords, setKeywords] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const [citySuggestions, setCitySuggestions] = useState<City[]>([]);
  const [contract, setContract] = useState<ContractType>('');
  const [selectedProviders, setSelectedProviders] = useState<GuidedProvider[]>(
    GUIDED_SITES.map((s) => s.provider),
  );
  const cityRequestId = useRef(0);

  // Autocomplétion des communes (API publique geo.api.gouv.fr, sans clé).
  useEffect(() => {
    const query = cityQuery.trim();
    if (advanced || city || query.length < 2) {
      setCitySuggestions([]);
      return;
    }
    const requestId = ++cityRequestId.current;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(query)}&fields=nom,code,codeDepartement&boost=population&limit=6`,
        );
        if (!res.ok) return;
        const data = (await res.json()) as City[];
        if (requestId === cityRequestId.current) setCitySuggestions(data);
      } catch {
        // l'autocomplétion est un confort : sans elle, on cherche sur toute la France
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [cityQuery, city, advanced]);

  useEffect(() => {
    // custom = parsing IA non proposé ; deprecated = aucun contenu n'est récupéré pour ce
    // site (Glassdoor), un lien créé dessus ne remonterait jamais d'offre.
    listSites().then((s) =>
      setSites((s as Site[]).filter((site) => site.provider !== 'custom' && !site.deprecated)),
    );
  }, []);

  useEffect(() => {
    if (!url || sites.length === 0) {
      setDetectedSite(null);
      return;
    }
    try {
      const parsed = new URL(url);
      const found = sites.find((s) =>
        s.urls?.some((siteUrl) => {
          try {
            return parsed.hostname.includes(new URL(siteUrl).hostname);
          } catch {
            return false;
          }
        }),
      );
      setDetectedSite(found ?? null);
    } catch {
      setDetectedSite(null);
    }
  }, [url, sites]);

  function toggleProvider(provider: GuidedProvider) {
    setSelectedProviders((prev) =>
      prev.includes(provider) ? prev.filter((p) => p !== provider) : [...prev, provider],
    );
  }

  async function submitLink(linkUrl: string, linkTitle: string): Promise<string | null> {
    const formData = new FormData();
    formData.set('url', linkUrl);
    formData.set('title', linkTitle);
    const result = await createLink(formData);
    return result.error ?? null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (advanced) {
      const cleanUrl = url.trim();
      const error = await submitLink(
        cleanUrl,
        title.trim() || (detectedSite ? `${detectedSite.name} — ${cleanUrl}` : cleanUrl),
      );
      setLoading(false);
      if (error) {
        setError(error);
        return;
      }
      posthog?.capture('link_created', { site: detectedSite?.name ?? 'unknown', mode: 'url' });
      setSuccess(true);
      setTimeout(() => router.push('/jobs/list/new'), 2500);
      return;
    }

    const criteria = { keywords, city, contract };
    const failures: string[] = [];
    let created = 0;
    for (const site of GUIDED_SITES.filter((s) => selectedProviders.includes(s.provider))) {
      const error = await submitLink(
        buildSearchUrl(site.provider, criteria),
        buildTitle(site.label, criteria),
      );
      if (error) failures.push(`${site.label} : ${error}`);
      else created += 1;
    }
    setLoading(false);

    if (created === 0) {
      setError(failures.join(' — ') || 'Impossible de créer l\u2019alerte, réessayez.');
      return;
    }
    posthog?.capture('link_created', {
      mode: 'guided',
      sites: selectedProviders,
      has_city: !!city,
      contract: contract || null,
    });
    setSuccess(true);
    setTimeout(() => router.push('/jobs/list/new'), 2500);
  }

  const canSubmit = advanced
    ? !!url
    : keywords.trim().length > 0 && selectedProviders.length > 0;

  const inputStyle = {
    width: '100%', borderRadius: 9, border: '1px solid var(--ae-border)', background: 'var(--ae-surface)', color: 'var(--ae-text)', padding: '11px 14px', fontSize: 13, outline: 'none', boxSizing: 'border-box' as const,
  };

  if (success) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', minHeight: '100vh',
        background: 'var(--ae-bg)', color: 'var(--ae-text)',
        fontFamily: 'inherit', alignItems: 'center', justifyContent: 'center',
        padding: '0 16px',
      }}>
        <div style={{
          maxWidth: 420, width: '100%', textAlign: 'center',
          background: 'var(--ae-surface)', border: '1px solid var(--ae-border)',
          borderRadius: 14, padding: '40px 32px',
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: '50%',
            background: 'var(--ae-green-bg)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px',
            fontSize: 24,
          }}>✓</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 10, color: 'var(--ae-text)' }}>
            Alerte créée !
          </h2>
          <p style={{ fontSize: 14, color: 'var(--ae-text-muted)', lineHeight: 1.6, marginBottom: 6 }}>
            Scan en cours — les premières offres arrivent <strong>dans quelques instants</strong>.
            Vous recevrez un email dès que de nouvelles offres correspondent à vos critères.
          </p>
          <p style={{ fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 16 }}>
            Redirection vers vos offres…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', minHeight: '100vh',
      background: 'var(--ae-bg)', color: 'var(--ae-text)',
      fontFamily: 'inherit', alignItems: 'center',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '16px 16px', borderBottom: '0.5px solid var(--ae-border)',
        maxWidth: 512, width: '100%',
      }}>
        <h1 style={{ fontSize: 17, fontWeight: 600, margin: 0, color: 'var(--ae-text)' }}>
          Nouvelle alerte emploi
        </h1>
      </div>

      <form onSubmit={handleSubmit} style={{
        display: 'flex', flexDirection: 'column', gap: 24,
        padding: 16, flex: 1, maxWidth: 512, width: '100%',
      }}>
        {advanced ? (
          <>
            {/* Guide rapide */}
        <div style={{
          background: 'var(--ae-blue-bg-soft)', border: '1px solid var(--ae-blue-bg)',
          borderRadius: 10, padding: '14px 16px',
        }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--ae-primary-strong)', margin: '0 0 10px' }}>
            Comment créer mon alerte ?
          </p>
          <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Allez sur France Travail, LinkedIn, WTTJ ou un autre site ci-dessous',
              'Faites votre recherche habituelle (métier, lieu, type de contrat…)',
              'Copiez l\'URL de la page de résultats depuis la barre d\'adresse',
              'Collez-la ici — alertemploi surveille cette recherche pour vous',
            ].map((step, i) => (
              <li key={i} style={{ fontSize: 12, color: 'var(--ae-text-body)', lineHeight: 1.5 }}>
                {step}
              </li>
            ))}
          </ol>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text)' }}>
            URL de recherche
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.welcometothejungle.com/fr/jobs?query=..."
            required
            style={{
              width: '100%', borderRadius: 9, border: '1px solid var(--ae-border)',
              background: 'var(--ae-surface)', color: 'var(--ae-text)',
              padding: '11px 14px', fontSize: 13,
              outline: 'none', boxSizing: 'border-box',
            }}
          />
          {detectedSite && (
            <p style={{ fontSize: 12, color: 'var(--ae-green)', margin: 0 }}>
              ✓ Site détecté : <strong>{detectedSite.name}</strong>
            </p>
          )}
          {url && !detectedSite && (
            <p style={{ fontSize: 12, color: 'var(--ae-text-muted)', margin: 0 }}>
              Site non reconnu — seuls les sites listés ci-dessous sont pris en charge.
            </p>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text)' }}>
            Nom de l&apos;alerte{' '}
            <span style={{ color: 'var(--ae-text-muted)', fontWeight: 400 }}>(optionnel)</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={detectedSite ? `${detectedSite.name} — ma recherche` : 'Ex: Développeur Paris CDI'}
            style={{
              width: '100%', borderRadius: 9, border: '1px solid var(--ae-border)',
              background: 'var(--ae-surface)', color: 'var(--ae-text)',
              padding: '11px 14px', fontSize: 13,
              outline: 'none', boxSizing: 'border-box',
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text)', margin: 0 }}>
            Sites supportés
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {sites.map((s) => (
              <span key={s.id} style={{
                borderRadius: 20, background: 'var(--ae-blue-bg)',
                border: '0.5px solid var(--ae-border)', padding: '3px 10px',
                fontSize: 11, color: 'var(--ae-primary-strong)', fontWeight: 500,
              }}>
                {s.name}
              </span>
            ))}
          </div>
        </div>

            <button
              type="button"
              onClick={() => setAdvanced(false)}
              style={{
                alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0,
                fontSize: 12, color: 'var(--ae-text-muted)', textDecoration: 'underline', cursor: 'pointer',
              }}
            >
              ← Revenir à la création guidée
            </button>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label htmlFor="keywords" style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text)' }}>
                Quel métier cherchez-vous ?
              </label>
              <input
                id="keywords"
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="Ex : comptable, développeur React, infirmier…"
                required
                autoFocus
                style={inputStyle}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, position: 'relative' }}>
              <label htmlFor="city" style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text)' }}>
                Où ?{' '}
                <span style={{ color: 'var(--ae-text-muted)', fontWeight: 400 }}>(optionnel — sinon toute la France)</span>
              </label>
              <input
                id="city"
                type="text"
                value={cityQuery}
                onChange={(e) => {
                  setCityQuery(e.target.value);
                  setCity(null);
                }}
                placeholder="Ex : Lyon, Nantes, Bordeaux…"
                autoComplete="off"
                style={inputStyle}
              />
              {city && (
                <p style={{ fontSize: 12, color: 'var(--ae-green)', margin: 0 }}>
                  ✓ {city.nom} ({city.codeDepartement})
                </p>
              )}
              {citySuggestions.length > 0 && (
                <ul style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10,
                  margin: '4px 0 0', padding: 4, listStyle: 'none',
                  background: 'var(--ae-surface)', border: '1px solid var(--ae-border)',
                  borderRadius: 9, boxShadow: '0 6px 20px rgba(0,0,0,0.08)',
                }}>
                  {citySuggestions.map((c) => (
                    <li key={c.code}>
                      <button
                        type="button"
                        onClick={() => {
                          setCity(c);
                          setCityQuery(c.nom);
                          setCitySuggestions([]);
                        }}
                        style={{
                          width: '100%', textAlign: 'left', padding: '9px 10px',
                          background: 'transparent', border: 'none', borderRadius: 6,
                          cursor: 'pointer', fontSize: 13, color: 'var(--ae-text)',
                        }}
                      >
                        {c.nom} <span style={{ color: 'var(--ae-text-muted)' }}>({c.codeDepartement})</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label htmlFor="contract" style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text)' }}>
                Type de contrat{' '}
                <span style={{ color: 'var(--ae-text-muted)', fontWeight: 400 }}>(optionnel)</span>
              </label>
              <select
                id="contract"
                value={contract}
                onChange={(e) => setContract(e.target.value as ContractType)}
                style={inputStyle}
              >
                <option value="">Tous les contrats</option>
                {(Object.keys(CONTRACT_LABELS) as Array<keyof typeof CONTRACT_LABELS>).map((c) => (
                  <option key={c} value={c}>{CONTRACT_LABELS[c]}</option>
                ))}
              </select>
            </div>

            <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <legend style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text)', padding: 0, marginBottom: 8 }}>
                Sur quels sites surveiller ?
              </legend>
              {GUIDED_SITES.map((s) => (
                <label key={s.provider} style={{
                  display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer',
                  padding: '10px 12px', borderRadius: 9, fontSize: 13,
                  border: '1px solid var(--ae-border)', background: 'var(--ae-surface)',
                }}>
                  <input
                    type="checkbox"
                    checked={selectedProviders.includes(s.provider)}
                    onChange={() => toggleProvider(s.provider)}
                  />
                  <span style={{ fontWeight: 500 }}>{s.label}</span>
                  <span style={{ color: 'var(--ae-text-muted)', fontSize: 12 }}>{s.hint}</span>
                </label>
              ))}
            </fieldset>

            <button
              type="button"
              onClick={() => setAdvanced(true)}
              style={{
                alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0,
                fontSize: 12, color: 'var(--ae-text-muted)', textDecoration: 'underline', cursor: 'pointer',
              }}
            >
              Utiliser une URL de recherche (WTTJ, APEC, HelloWork…)
            </button>
          </>
        )}

        {error && (
          <div style={{
            borderRadius: 9, background: 'var(--ae-red-bg)',
            border: '1px solid var(--ae-red-border)',
            padding: '11px 14px', fontSize: 13, color: 'var(--ae-red)',
          }}>
            {error}
          </div>
        )}

        <div style={{ marginTop: 8 }}>
          <button
            type="submit"
            disabled={loading || !canSubmit}
            style={{
              width: '100%', borderRadius: 9,
              background: (loading || !canSubmit) ? 'var(--ae-surface-3)' : 'var(--ae-primary-bg)',
              color: (loading || !canSubmit) ? 'var(--ae-text-muted)' : 'white',
              padding: '11px 0', fontWeight: 600, fontSize: 14,
              border: 'none', cursor: (loading || !canSubmit) ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Création en cours…' : advanced || selectedProviders.length <= 1 ? "Créer l'alerte" : `Créer mes ${selectedProviders.length} alertes`}
          </button>
        </div>
      </form>
    </div>
  );
}
