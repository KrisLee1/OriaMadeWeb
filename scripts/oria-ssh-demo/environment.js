// The sandboxed frame has an opaque origin. Desktop preferences live only for this mount.
for (const key of ['localStorage', 'sessionStorage']) {
  const entries = new Map()
  Object.defineProperty(window, key, {value: {
    getItem: name => entries.get(name) ?? null,
    setItem: (name, value) => entries.set(name, String(value)),
    removeItem: name => entries.delete(name),
    clear: () => entries.clear(),
    key: index => [...entries.keys()][index] ?? null,
    get length() { return entries.size },
  }})
}
localStorage.setItem('oria-tunnel.initial-preferences.v1','completed')
localStorage.setItem('oria-tunnel-language', new URLSearchParams(location.search).get('lang') || 'en')
