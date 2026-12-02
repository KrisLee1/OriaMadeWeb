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

// Desktop popovers restore focus when closed. An autoplaying, opaque-origin frame
// must leave keyboard focus on the website until the visitor enters the frame.
const focusElement = HTMLElement.prototype.focus
HTMLElement.prototype.focus = function (options) {
  if (document.hasFocus() || navigator.userActivation?.hasBeenActive) focusElement.call(this, options)
}

// Keep the original viewer's clipboard shortcuts inside its opaque demo window.
if (new URLSearchParams(location.search).has('story')) {
  let clipboard=''
  Object.defineProperty(navigator,'clipboard',{value:{
    readText:async()=>clipboard, writeText:async value=>{clipboard=String(value)},
  }})
}
