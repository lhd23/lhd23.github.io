try {
  const theme = localStorage.getItem('celestial-choreography-theme');
  if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
} catch {
  // Use the default theme when browser storage is unavailable.
}
