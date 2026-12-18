const paths={
  book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14M5.5 9c1.2-.1 2.2 0 3.4.5M15 9.5c1.2-.5 2.2-.6 3.4-.5',
  sync:'M2 8h4l2-5 4 10 2-5h8M2 16h7l2 4 3-8 2 4h6',
  shield:'M12 2 20 5v6c0 5.3-3.4 8.6-8 11-4.6-2.4-8-5.7-8-11V5z M8.5 11.7l2.3 2.4 4.8-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9.25 9a2.85 2.85 0 1 1 4.2 2.6c-1.1.55-1.45.85-1.45 2M12 17h.02',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v5m0-9h.01',
  upload:'M12 15V3m-5 5 5-5 5 5M4 14v4.5C4 20 5 21 6.5 21h11c1.5 0 2.5-1 2.5-2.5V14',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v3.5C4 20 5 21 6.5 21h11c1.5 0 2.5-1 2.5-2.5V15',
  video:'M5 5.5h9A2.5 2.5 0 0 1 16.5 8v8a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 16V8A2.5 2.5 0 0 1 5 5.5z M16.5 10 22 7v10l-5.5-3',
  reset:'M3 10a9 9 0 1 1 1.5 7M3 4v6h6',
  focus:'M8 3H5a2 2 0 0 0-2 2v3m0 8v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3m0-8V5a2 2 0 0 0-2-2h-3M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  layers:'m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5',
  expand:'M8 4H4v5m12-5h4v5M4 15v5h5m6 0h5v-5',
  heart:'M20.2 13.3C18 16 14.5 19 12 21c-2.4-2-6-5-8.2-7.7C.7 9.6 1.5 4.9 5.2 3.6 8 2.6 10.1 3.8 12 6c1.9-2.2 4-3.4 6.8-2.4 3.7 1.3 4.5 6 1.4 9.7ZM3.3 12h4.8l1.7-3.3 3 6.3 1.9-3H21',
  wave:'M1.5 12h5L10 3l4.4 18L18 12h4.5',
  play:'M6 4.5a1 1 0 0 1 1.5-.9l12 7.5a1.05 1.05 0 0 1 0 1.8l-12 7.5a1 1 0 0 1-1.5-.9z',
  pause:'M5.5 4h4v16h-4zM14.5 4h4v16h-4z',
  down:'m6 9 6 6 6-6',x:'M6 6l12 12M6 18 18 6',
  flip:'M3 11a9 9 0 0 1 16-4l2 3m-5 0h5V5M21 13a9 9 0 0 1-16 4l-2-3m5 0H3v5',
  photo:'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM3 17l5-5 4 4 4-5 5 6M14 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0'
}
export const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
for(const el of document.querySelectorAll('[data-icon]'))el.outerHTML=icon(el.dataset.icon)
