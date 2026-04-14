import { useCallback, useEffect, useId, useRef, useState } from "react";
import { fetchAirportSuggestions, type AirportFieldValue, type AirportSuggestionDto } from "./api";

interface Props {
  id: string;
  label: string;
  value: AirportFieldValue;
  onChange: (next: AirportFieldValue) => void;
  placeholder?: string;
  /** Radius (mi) for “Nearby” suggestions — align with route “Nearby airports” if set */
  nearbyMiles?: number;
}

export function AirportAutocomplete({ id, label, value, onChange, placeholder, nearbyMiles = 200 }: Props) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AirportSuggestionDto[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadSuggestions = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const data = await fetchAirportSuggestions(q, nearbyMiles);
      setSuggestions(data.suggestions);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, [nearbyMiles]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    function onDocMouseDown(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, []);

  function scheduleFetch(raw: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void loadSuggestions(raw);
    }, 220);
  }

  function handleInputChange(text: string) {
    onChange({ query: text, label: text });
    scheduleFetch(text.trim());
    setOpen(true);
  }

  function pick(s: AirportSuggestionDto) {
    const a = s.airport;
    onChange({
      query: a.iata,
      label: `${a.city} · ${a.iata}`,
    });
    setOpen(false);
    setSuggestions([]);
  }

  return (
    <div className="ac-wrap" ref={wrapRef}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        placeholder={placeholder}
        value={value.label}
        onChange={(e) => handleInputChange(e.target.value)}
        onFocus={() => {
          setOpen(true);
          void loadSuggestions(value.query.trim());
        }}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
      />
      {open && (loading || suggestions.length > 0 || value.label.trim().length > 0) ? (
        <ul id={listId} className="ac-dropdown" role="listbox">
          {loading ? <li className="ac-item ac-muted">Loading…</li> : null}
          {!loading && suggestions.length === 0 && value.label.trim().length > 0 ? (
            <li className="ac-item ac-muted">No airports match — try another spelling or region.</li>
          ) : null}
          {!loading &&
            suggestions.map((s) => {
              const a = s.airport;
              const sub =
                s.kind === "nearby"
                  ? `${Math.round(s.distanceMi ?? 0)} mi from ${s.nearCity ?? s.nearOf} · ${a.region ?? ""}`
                  : [a.countryName ?? a.country, a.region].filter(Boolean).join(" · ");
              return (
                <li key={`${s.kind}-${a.iata}-${s.nearOf ?? ""}`} role="option" className="ac-item-wrap">
                  <button
                    type="button"
                    className={"ac-item " + (s.kind === "nearby" ? "ac-nearby" : "")}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(s)}
                  >
                    <span className="ac-line1">
                      <strong>{a.city}</strong>
                      <span className="ac-iata">{a.iata}</span>
                    </span>
                    <span className="ac-line2">{a.name}</span>
                    <span className="ac-line3">{sub}</span>
                    {s.kind === "nearby" ? <span className="ac-badge">Nearby</span> : null}
                  </button>
                </li>
              );
            })}
        </ul>
      ) : null}
    </div>
  );
}
