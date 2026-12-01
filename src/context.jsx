import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './lib/api.js';

const Ctx = createContext(null);

export function DataProvider({ children }) {
  const [categories, setCategories] = useState([]);
  const [rules, setRules] = useState([]);
  const [version, setVersion] = useState(0); // crește după orice scriere → paginile reîncarcă
  const [error, setError] = useState(null);

  const loadRefs = useCallback(async () => {
    try {
      const [c, r] = await Promise.all([api.categories(), api.rules()]);
      setCategories(c);
      setRules(r);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { loadRefs(); }, [loadRefs]);

  const value = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    const top = (id) => {
      let c = byId.get(id);
      while (c?.parent_id) c = byId.get(c.parent_id);
      return c || null;
    };
    const label = (id) => {
      const c = byId.get(id);
      if (!c) return 'Necategorizat';
      const p = c.parent_id ? byId.get(c.parent_id) : null;
      return p ? `${p.name} › ${c.name}` : c.name;
    };
    const savingsCat = categories.find((c) => c.is_savings && !c.parent_id);
    return {
      categories, rules, byId, top, label, savingsCat, error,
      version,
      refresh: () => setVersion((v) => v + 1),
      reloadRefs: loadRefs
    };
  }, [categories, rules, version, error, loadRefs]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useData = () => useContext(Ctx);

// Hook mic pentru încărcări: reîncarcă la schimbarea dependențelor sau după refresh()
export function useLoad(fn, deps) {
  const { version } = useData();
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fn()
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((e) => alive && setState({ data: null, loading: false, error: e.message }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);
  return state;
}
