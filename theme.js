try {
  document.documentElement.dataset.mode = localStorage.getItem('kindling.mode') ||
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
} catch { /* The main screen explains how to enable device storage. */ }
