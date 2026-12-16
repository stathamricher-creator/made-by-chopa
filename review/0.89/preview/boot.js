document.documentElement.dataset.renderer='boot';document.documentElement.dataset.navigation=({stage:'stage',document:'document'})[new URLSearchParams(location.search).get('mode')]||'continuous';

// This script runs in the head, before the first layout or a WebGL import.
if(window.screen?.height>0&&CSS.supports('(-webkit-touch-callout:none)')){
 const portrait=Math.max(screen.width,screen.height);
 document.documentElement.style.setProperty('--portrait-height',portrait+'px');
}
