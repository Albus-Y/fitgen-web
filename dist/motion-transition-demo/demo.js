(() => {
  'use strict';

  const FPS = 30;
  const select = document.getElementById('pair');
  const demoTitle = document.querySelector('h1').textContent;

  function phasesFor(pair, direct, bridgeLabel, bFrameKey) {
    // 补全实验用保存的缺口首帧，GLB 基线用原素材的精确结束时刻。
    const aEnd = pair.dataset.gapFrame === undefined ? Number(pair.dataset.aEnd) : Number(pair.dataset.gapFrame) / FPS;
    const bStart = direct ? Math.ceil(aEnd * FPS - 1e-6) / FPS : Number(pair.dataset[bFrameKey]) / FPS;
    const spans = [{ start: 0, kind: 'a', short: '动作 A', label: 'A · ' + pair.dataset.a }];
    if (!direct) spans.push({ start: aEnd, kind: 'bridge', short: '过渡', label: bridgeLabel });
    spans.push({ start: bStart, kind: 'b', short: '动作 B', label: 'B · ' + pair.dataset.b });
    return spans;
  }

  function buildLane(lane, spans, duration) {
    lane.replaceChildren();
    spans.forEach((span, i) => {
      const end = spans[i + 1]?.start ?? duration;
      const block = document.createElement('span');
      block.className = 'segment';
      block.dataset.kind = span.kind;
      block.style.width = (end - span.start) / duration * 100 + '%';
      for (const [className, text] of [['long-label', span.label], ['short-label', span.short]]) {
        const caption = document.createElement('span');
        caption.className = className;
        caption.textContent = text;
        block.append(caption);
      }
      lane.append(block);
    });
  }

  function createPlayer(card) {
    const video = card.querySelector('video');
    const play = card.querySelector('.primary');
    const seek = card.querySelector('input[type=range]');
    const current = card.querySelector('.current');
    const duration = card.querySelector('.duration');
    const phase = card.querySelector('.phase');
    const lane = card.querySelector('.segments');
    const status = card.querySelector('.load-status');
    const boundary = card.querySelector('.boundary');
    const jump = card.querySelector('button.boundary');
    const music = card.querySelector('select[data-source]');
    const title = card.querySelector('h2').textContent;
    const direct = video.dataset.method === 'direct_cut';
    const bridgeLabel = video.dataset.bridgeLabel || '插值过渡';
    const bFrameKey = video.dataset.bFrameKey || 'bFrame';
    let pair, controller, objectURL, spans;
    let pendingFrame = 0;
    let pendingPlay = false;
    let ready = false;
    let drag = null;
    let animation = 0;

    function setButton(label) {
      if (play.textContent === label) return;
      play.textContent = label;
      play.setAttribute('aria-label', label + title);
    }

    function paint(time) {
      const tick = Math.floor(time * FPS + 1e-4);
      const span = spans.findLast(part => part.start <= tick / FPS + 1e-7);
      const label = span.kind === 'bridge' ? span.label : '动作 ' + span.label;
      seek.value = tick;
      seek.setAttribute('aria-valuetext', time.toFixed(2) + ' 秒，' + label);
      current.textContent = time.toFixed(2);
      phase.dataset.kind = span.kind;
      phase.textContent = label;
      setButton(video.ended || time >= video.duration ? '重播' : video.paused ? '播放' : '暂停');
    }

    function refresh() {
      cancelAnimationFrame(animation);
      if (!ready) return;
      paint(video.currentTime);
      if (!video.paused && !video.ended) animation = requestAnimationFrame(refresh);
    }

    function seekTo(time) {
      const target = Math.min(time, video.duration);
      // 略进入目标帧，避免 30 FPS 帧界取整到微秒时选中上一帧。
      const sample = target > 0 && target < video.duration ? target + 0.0001 : target;
      if (Math.abs(video.currentTime - sample) > 1e-6) video.currentTime = sample;
      paint(target);
    }

    function start() {
      const { signal } = controller;
      status.hidden = true;
      video.play().catch(error => {
        if (signal.aborted || error.name === 'AbortError') return;
        status.textContent = '播放中断，请再点一次播放。';
        status.hidden = false;
        refresh();
      });
    }

    play.addEventListener('click', () => {
      if (!ready) { load(pair, pendingFrame, pendingPlay); return; }
      if (!video.paused) { video.pause(); return; }
      if (video.ended || video.currentTime >= video.duration) seekTo(0);
      start();
    });
    jump?.addEventListener('click', () => { if (ready) seekTo(spans[1].start); });
    music?.addEventListener('change', () => {
      const frame = ready ? Math.floor(video.currentTime * FPS + 1e-4) : pendingFrame;
      const resume = ready ? !video.paused && !video.ended : pendingPlay;
      load(pair, frame, resume);
    });

    seek.addEventListener('pointerdown', event => {
      if (!ready || !event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, resume: !video.paused };
      video.pause();
    });
    seek.addEventListener('input', () => {
      if (ready) seekTo(Number(seek.value) / FPS);
    });
    function finishDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const resume = drag.resume;
      drag = null;
      if (resume && ready && video.currentTime < video.duration) start();
    }
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('pagehide', () => { drag = null; video.pause(); });
    for (const event of ['play', 'pause', 'seeked', 'ended']) video.addEventListener(event, refresh);

    function loadFailed() {
      ready = false;
      drag = null;
      video.pause();
      cancelAnimationFrame(animation);
      seek.disabled = true;
      if (jump) jump.disabled = true;
      play.disabled = false;
      setButton('重新载入');
      status.textContent = '视频载入失败。';
      status.hidden = false;
    }

    async function load(selected, frame = 0, resume = false) {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      pair = selected;
      spans = phasesFor(pair, direct, bridgeLabel, bFrameKey);
      pendingFrame = frame;
      pendingPlay = resume;
      ready = false;
      drag = null;
      cancelAnimationFrame(animation);
      video.pause();
      const path = 'media/' + pair.value + '/' + (music?.value || video.dataset.method);
      video.poster = path + '.jpg?v=2';
      video.removeAttribute('src');
      video.load();
      if (objectURL) URL.revokeObjectURL(objectURL);
      objectURL = null;

      const bStart = spans.at(-1).start.toFixed(2);
      boundary.textContent = direct ? '切换点 ' + bStart + ' s' : '过渡 ' + spans[1].start.toFixed(2) + '–' + bStart + ' s';
      if (jump) {
        jump.textContent = '定位' + boundary.textContent;
        jump.disabled = true;
      }
      lane.replaceChildren();
      play.disabled = seek.disabled = true;
      setButton('载入中');
      current.textContent = '0.00';
      duration.textContent = '—';
      seek.value = 0;
      seek.removeAttribute('aria-valuetext');
      phase.dataset.kind = 'a';
      phase.textContent = '动作 ' + spans[0].label;
      status.hidden = true;

      try {
        let src = path + '.mp4?v=2';
        if (location.protocol !== 'file:') {
          // 完整载入短片，本地静态服务器未实现 HTTP Range 时也可逐帧定位。
          const response = await fetch(src, { signal });
          if (!response.ok) throw Error('视频读取失败');
          const blob = await response.blob();
          if (signal.aborted) return;
          objectURL = URL.createObjectURL(blob.type === 'video/mp4' ? blob : blob.slice(0, blob.size, 'video/mp4'));
          src = objectURL;
        }
        video.addEventListener('loadedmetadata', () => {
          buildLane(lane, spans, video.duration);
          seek.max = Math.round(video.duration * FPS);
          duration.textContent = video.duration.toFixed(2);
          play.disabled = seek.disabled = false;
          ready = true;
          if (jump) jump.disabled = false;
          if (frame > 0) seekTo(frame / FPS);
          refresh();
          if (resume && video.currentTime < video.duration) start();
        }, { once: true, signal });
        video.addEventListener('error', () => { if (video.error) loadFailed(); }, { signal });
        video.src = src;
        video.load();
      } catch {
        if (!signal.aborted) loadFailed();
      }
    }

    card.querySelector('.transport').hidden = false;
    if (music) music.disabled = false;
    video.controls = false;
    video.preload = 'auto';
    return load;
  }

  const loadPlayers = Array.from(document.querySelectorAll('.motion-card'), createPlayer);
  const gapCount = document.getElementById('gap-count');
  let activePair;
  function showPair() {
    const pair = Array.from(select.options).find(option => option.value === location.hash.slice(1)) || select.options[0];
    select.value = pair.value;
    if (activePair === pair) return;
    activePair = pair;
    if (gapCount) gapCount.textContent = Number(pair.dataset.bFrame) - Number(pair.dataset.gapFrame);
    document.title = pair.textContent.trim() + ' · ' + demoTitle + ' · FitGen';
    for (const load of loadPlayers) load(pair);
  }

  select.addEventListener('change', () => { location.hash = select.value; });
  window.addEventListener('hashchange', showPair);
  window.addEventListener('pageshow', showPair);
  select.disabled = false;
  showPair();
})();
