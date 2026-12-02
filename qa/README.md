# QA (Playwright)
Build mock: VITE_MOCK=1 npx vite build --outDir /tmp/mockdist && npx vite preview --outDir /tmp/mockdist --port 4173
Apoi: python3 qa/matrix.py (433 combinații), qa/cls.py (layout shift), qa/stress.py.
