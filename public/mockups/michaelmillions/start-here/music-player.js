// Official Spotify embeds provide playback; no audio is copied or hosted here.
(() => {
  let selection = {side:'A',index:0,autoplay:false};
  let controller;
  let activeURL;
  let api;
  let creating = false;
  let ready = false;
  let readyTimer;
  const status = message => { const node = document.querySelector('#ep-player-status'); if (node) node.textContent = message; };
  const uri = () => window.MichaelTrackUris[selection.side][selection.index];
  const contentURL = () => 'https://open.spotify.com/track/' + uri().split(':').pop() + '?theme=0';
  const fallback = () => status('Spotify could not load. Press play to retry, or open the EP using a streaming-service link below.');
  function loadAPI() {
    if (api) return api;
    api = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(() => { script.remove(); api = null; reject(new Error('timeout')); }, 15000);
      window.onSpotifyIframeApiReady = iframeAPI => { clearTimeout(timer); resolve(iframeAPI); };
      script.src = 'https://open.spotify.com/embed/iframe-api/v1';
      script.onerror = () => { clearTimeout(timer); script.remove(); api = null; reject(new Error('network')); };
      document.head.append(script);
    });
    return api;
  }
  function update() {
    if (!controller) return;
    status(selection.autoplay ? 'Loading preview… Tap play in Spotify if needed.' : 'Preview selected. Press play to listen.');
    const nextURL = contentURL();
    if (nextURL !== activeURL) { activeURL = nextURL; controller.loadEntity(nextURL); }
    if (ready && selection.autoplay) controller.play();
  }
  async function ensurePlayer() {
    if (creating) return;
    creating = true;
    status('Loading Spotify preview player…');
    try {
      const iframeAPI = await loadAPI();
      const host = document.querySelector('#ep-player-host');
      if (!host) { creating = false; return; }
      host.hidden = false;
      const mount = document.createElement('div'); host.append(mount);
      readyTimer = setTimeout(() => status('The player is taking longer to load. You can open the EP using a streaming-service link below.'), 15000);
      activeURL = contentURL();
      iframeAPI.createController(mount, {url:activeURL,width:'100%',height:152}, instance => {
        controller = instance; creating = false;
        controller.addListener('ready', () => {
          clearTimeout(readyTimer); ready = true;
          update();
        });
        controller.addListener('playback_update', event => {
          const state = event.data;
          const index = window.MichaelTrackUris[selection.side].indexOf(state.playingURI);
          if (index < 0) return;
          status(state.isBuffering ? 'Buffering preview…' : state.isPaused ? 'Preview paused. Press play in the player to listen.' : 'Playing preview');
          if (index !== selection.index) { selection.index = index; window.MichaelPlaybackSelection?.(index); }
        });
      });
    } catch { creating = false; fallback(); }
  }
  window.MichaelPlayback = {
    select(side,index,autoplay) {
      if (!window.MichaelTrackUris[side]?.[index]) return;
      selection = {side,index,autoplay};
      if (controller) { controller.pause(); update(); } else if (autoplay) ensurePlayer();
    }
  };
})();
