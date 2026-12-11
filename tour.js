/* =========================================================================
 * tour.js — İlk kez oynayanlar için rehberli tanıtım
 *
 * Rehber Kral her adımda bir düğmeyi/alanı altın çerçeveyle gösterir;
 * ekranın kalanı hafifçe kararır. Her ekranın turu bir kez otomatik açılır
 * (ana menü, harita, maç, Arena yetenekleri, bulmaca); ❔ düğmesiyle tekrar
 * izlenebilir. Görülen turlar localStorage'da tutulur.
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});
  const KEY = 'shahrune.tutorial.v1';
  const $ = (s) => document.querySelector(s);

  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { seen = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* gizli mod */ } };

  const mobile = () => window.matchMedia('(max-width: 860px)').matches;
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden'; };
  const firstVisible = (sels) => { for (const s of [].concat(sels)) { for (const el of document.querySelectorAll(s)) if (visible(el)) return el; } return null; };

  /* ------------------------------- Turlar -------------------------------- */
  const TOURS = {
    home: [
      { title: 'Hoş geldin, komutan!', text: 'Ben Kral Aurelion. Shahrune\'de satranç, büyü ve stratejiyle savaşırız. Gel, sana krallığı ve düğmeleri tek tek göstereyim.' },
      { el: '#cityCard', title: 'Şehrin', text: 'Bu senin şehrin. Bulunduğun bölgenin aşamalarını kazandıkça şehir 3 kademede büyür. Resmi sürükleyerek şehri gezebilirsin.' },
      { el: ['#cityCard .city-spot', '#cityCard canvas'], title: 'Parlayan noktalar', text: 'Şehirdeki parlayan halkalara dokununca ilgili yere gidersin: harita, kahramanlar, bulmacalar ve yükseltmeler.' },
      { el: '#cityDots', title: 'Bölge şehirleri', text: 'Yeni bölgeler açtıkça şehirleri de açılır. Bu noktalarla şehirler arasında geçiş yaparsın.' },
      { el: '#btnMap', title: 'Haritaya Git', text: 'Arena Seferi haritasını açar. Orada açık olan aşamalardan istediğini seçip oynarsın.' },
      { el: '#arenaBanner', title: 'Arena Seferi', text: '5 bölge, her birinde 3 aşama. Burada büyülü yetenekler açıktır. Kazandıkça altın, iksir ve yeni bölgeler kazanırsın. BAŞLA sıradaki aşamayı açar.' },
      { el: '.hub-card.classic', title: 'Klasik', text: 'Yeteneksiz, saf satranç. Kolay, Orta veya Zor seç ve Oyna\'ya bas. Kazanınca altın verir.' },
      { el: '#btnPuzzles', title: 'Bulmaca', text: '3 seviyede 30 "N hamlede mat" bulmacası. Çözdükçe yenileri açılır, her seviye daha zordur ve daha çok ödül verir.' },
      { el: '#btnHeroes', title: 'Kahramanlar', text: 'Ordunun görünümünü seçtiğin yer. Altınla yeni lejyonlar alırsın. Yalnızca görünüş değişir, oyun dengesi değişmez.' },
      { el: '#btnUpgrade', title: 'Yükseltme', text: 'Arena yeteneklerinin bekleme süresini kısaltır. Kullanım hakları her maçta sabittir.' },
      { el: ['.hub-wallet', '#hud .hud-right .res'], group: true, title: 'İksir ve altın', text: '🧪 İksir: Arena\'da her yetenek kullanımı 1 iksir harcar. 🪙 Altın: Kahraman ve yükseltme almak için.' },
      { el: '#btnSound', title: 'Ses', text: 'Oyun seslerini açıp kapatır.' },
      { el: ['#btnBackup', '#btnRestore'], group: true, title: 'Yedekle ve Yükle', text: 'Üyelik yok; ilerlemen bu tarayıcıda saklanır. Yedekle ile dosya indirirsin, Yükle ile o dosyadan ilerlemeni geri getirirsin. Başka cihaza geçerken işe yarar.' },
      { el: '#btnHome', title: 'Ana menü', text: 'Sol üstteki taca bastığında her zaman ana menüye dönersin.' },
      { el: '#btnHelp', title: 'Rehber', text: 'Bu turu yeniden görmek istersen ❔ düğmesine bas. Hazırsan Arena Seferi\'ne başla, zafer seni bekliyor!' },
    ],
    map: [
      { el: '#worldMap', title: 'Sefer haritası', text: 'Bölgeler soldan sağa sıralanır. Karanlık ve kilitli bölgeler, önceki bölgenin son aşamasını kazanınca açılır.' },
      { el: '#mapTabs', title: 'Seferler', text: 'İlk sefer Donmuş Kale ile biter. Onu fethedince ✨ Sihir Diyarı sekmesi açılır: orada rakipler de büyü kullanır. Eski aşamaları her zaman tekrar oynayabilirsin.' },
      { el: ['#worldMap .art-node.current', '#worldMap .node.open'], pad: 14, title: 'Sıradaki aşama', text: 'Nabız atan halka sıradaki aşaman. Dokununca maç başlar. ✓ işaretliler kazandıkların; onları tekrar oynayabilirsin.' },
      { el: '#screen-map [data-go="home"]', title: 'Geri dön', text: 'Ana menüye bu düğmeyle dönersin.' },
    ],
    game: [
      { el: '#stage3d', title: 'Savaş alanı', text: 'Beyaz ordu senin. Bir taşına dokun: gidebileceği kareler işaretlenir, sonra hedef kareye dokun. Tahtayı sürükleyerek açıyı çevirebilir, fare tekerleğiyle yakınlaşabilirsin.' },
      { el: '#gameStatus', title: 'Durum', text: 'Sıranın kimde olduğunu, şah çekildiğini ve rakibin düşündüğünü buradan görürsün.' },
      { el: '#captured', title: 'Alınan taşlar', text: 'Üst satır senin kaybettiklerin, alt satır rakipten aldıkların.' },
      { el: '#moveList', title: 'Hamleler', text: 'Oynanan tüm hamleler satranç gösterimiyle burada listelenir.' },
      { el: '#btnCam', title: 'Ortala', text: 'Tahtayı çevirip kaybolursan bu düğme kamerayı yeniden tahtaya ortalar.' },
      { el: '#btnHome', title: 'Maçtan çık', text: 'Maçtan çıkmak istersen taca bas; sana onay sorulur.' },
    ],
    magic: [
      { el: '#enemyMagic', title: '✨ Sihir Diyarı rakipleri', text: 'Bu diyarda rakip de büyü yapar! Kullanabileceği büyüler ve kalan hakları burada görünür; köşedeki sayı bekleme süresidir. Rakip büyü yaptığında mor bir bildirim çıkar.' },
      { el: '#stage3d', title: 'Rakibin zırhı', text: 'Kalkanlı bir rakip taşını almaya çalışırsan saldırın engellenir ve sıran yanar. Şah altındaysan zırh dayanamaz. Mühürlü kareler iki taraf için de kapalıdır.' },
    ],
    arena: [
      { el: '#abilityBar', title: 'Yetenekler', text: 'Arena\'da her turda en fazla 1 yetenek kullanabilirsin; her biri 1 🧪 iksir harcar. Kartın üstünde kalan hakkın, köşesinde bekleme süresi görünür.' },
      { el: '#abilityBar .ab:nth-child(1)', title: '⚡ Çift Hamle', text: 'Art arda 2 hamle yaparsın. İlk hamle taş alamaz, hiçbir hamle şah çekemez.' },
      { el: '#abilityBar .ab:nth-child(2)', title: '🔒 Kare Mührü', text: 'Boş bir kareyi 3 tur boyunca iki taraf için de kapatır; oradan geçilemez, oraya gidilemez.' },
      { el: '#abilityBar .ab:nth-child(3)', title: '💠 Kristal Zırh', text: 'Kendi taşına kalkan takarsın. Rakip o taşı almaya çalışırsa saldırı engellenir ve rakibin sırası yanar.' },
      { el: '#abilityBar .ab:nth-child(4)', title: '🔥 Yeniden Doğuş', text: 'Kaybettiğin bir taşı (vezir hariç) başlangıç karesi boşsa geri getirir.' },
      { el: '#abilityBar .ab:nth-child(5)', title: '👁 Kehanet', text: 'Rakibin sıradaki en güçlü 2 hamlesini oklarla gösterir.' },
    ],
    puzzle: [
      { el: '#puzzleBar', title: 'Bulmaca', text: 'Beyazla verilen hamle sayısında mat etmelisin. 💡 İpucu oynaman gereken taşı gösterir, ↺ Baştan bulmacayı yeniden başlatır. Yanlış hamle geri alınır, tekrar denersin.' },
    ],
  };

  /* ------------------------------ Arayüz -------------------------------- */
  let root, hole, bubble, cur = null;

  function build() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'tour hidden';
    root.innerHTML = `<div class="tour-block"></div><div class="tour-hole"></div>
      <div class="tour-bubble" role="dialog" aria-live="polite">
        <img class="tour-king" src="assets/ui/guide-king.webp" alt="Rehber Kral" />
        <div class="tour-body">
          <div class="tour-step"></div><h4></h4><p></p>
          <div class="tour-actions">
            <button class="btn sm ghost" data-t="skip">Turu geç</button>
            <span class="grow"></span>
            <button class="btn sm" data-t="prev">← Geri</button>
            <button class="btn sm primary" data-t="next">İleri →</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(root);
    hole = root.querySelector('.tour-hole');
    bubble = root.querySelector('.tour-bubble');
    root.querySelector('[data-t=skip]').onclick = () => end();
    root.querySelector('[data-t=prev]').onclick = () => go(cur.i - 1);
    root.querySelector('[data-t=next]').onclick = () => go(cur.i + 1);
    window.addEventListener('resize', () => cur && place());
    document.addEventListener('keydown', (e) => {
      if (!cur) return;
      if (e.key === 'Escape') { e.stopPropagation(); end(); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); go(cur.i + 1); }
      else if (e.key === 'ArrowLeft') go(cur.i - 1);
    }, true);
  }

  function targetRect(step) {
    if (!step.el) return null;
    let els = [];
    if (step.group) els = [].concat(step.el).flatMap((s) => [...document.querySelectorAll(s)]).filter(visible);
    else { const one = firstVisible(step.el); if (one) els = [one]; }
    if (!els.length) return null;
    els[0].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const rs = els.map((e) => e.getBoundingClientRect());
    const pad = step.pad ?? 8;
    const l = Math.min(...rs.map((r) => r.left)) - pad, t = Math.min(...rs.map((r) => r.top)) - pad;
    const r = Math.max(...rs.map((x) => x.right)) + pad, b = Math.max(...rs.map((x) => x.bottom)) + pad;
    return { left: Math.max(4, l), top: Math.max(4, t), right: Math.min(innerWidth - 4, r), bottom: Math.min(innerHeight - 4, b) };
  }

  function place() {
    const step = cur.steps[cur.i];
    const R = targetRect(step);
    const W = innerWidth, H = innerHeight;
    if (R) {
      Object.assign(hole.style, { left: R.left + 'px', top: R.top + 'px', width: R.right - R.left + 'px', height: R.bottom - R.top + 'px', opacity: 1 });
      root.classList.remove('centered');
    } else {
      Object.assign(hole.style, { left: W / 2 + 'px', top: H / 2 + 'px', width: '0px', height: '0px', opacity: 0 });
      root.classList.add('centered');
    }
    // baloncuk: hedefin altına, sığmazsa üstüne, o da olmazsa yanına/ortaya
    const bw = Math.min(420, W - 24);
    bubble.style.width = bw + 'px';
    const bh = bubble.offsetHeight;
    let x, y;
    if (!R) { x = (W - bw) / 2; y = (H - bh) / 2; }
    else {
      const below = H - R.bottom, above = R.top;
      if (below >= bh + 16) y = R.bottom + 12;
      else if (above >= bh + 16) y = R.top - bh - 12;
      else y = Math.max(12, H - bh - 12);
      x = Math.min(Math.max(12, (R.left + R.right) / 2 - bw / 2), W - bw - 12);
      // büyük hedef (ör. tahta) baloncuğu tamamen örtüyorsa: alt köşe
      if (y < R.bottom && y + bh > R.top && (R.right - R.left) > W * 0.6) { y = H - bh - 12; }
    }
    Object.assign(bubble.style, { left: x + 'px', top: y + 'px' });
  }

  function go(i) {
    if (!cur) return;
    // görünür olmayan adımları atla
    const dir = i >= cur.i ? 1 : -1;
    while (i >= 0 && i < cur.steps.length && cur.steps[i].el && !targetRect(cur.steps[i])) i += dir;
    if (i >= cur.steps.length) { end(); return; }
    if (i < 0) i = 0;
    cur.i = i;
    const s = cur.steps[i];
    bubble.querySelector('.tour-step').textContent = `${i + 1} / ${cur.steps.length}`;
    bubble.querySelector('h4').textContent = s.title;
    bubble.querySelector('p').textContent = s.text;
    root.querySelector('[data-t=prev]').disabled = i === 0;
    root.querySelector('[data-t=next]').textContent = i === cur.steps.length - 1 ? 'Anladım ✓' : 'İleri →';
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    place();
    AC.Audio && AC.Audio.play && AC.Audio.play('click');
  }

  function start(names, force) {
    build();
    names = [].concat(names).filter((n) => TOURS[n] && (force || !seen[n]));
    if (!names.length) return false;
    const steps = names.flatMap((n) => TOURS[n]);
    cur = { names, steps, i: 0 };
    root.classList.remove('hidden');
    document.body.classList.add('touring');
    go(0);
    return true;
  }

  function end() {
    if (!cur) return;
    for (const n of cur.names) seen[n] = 1;
    save();
    cur = null;
    root.classList.add('hidden');
    document.body.classList.remove('touring');
  }

  /** Ekran açıldığında çağrılır: o ekranın turu görülmemişse açar */
  function auto(names, delay = 500) {
    names = [].concat(names).filter((n) => !seen[n]);
    if (!names.length) return;
    setTimeout(() => { if (!cur) start(names); }, delay);
  }

  AC.Tour = { start, auto, end, active: () => !!cur, reset: () => { seen = {}; save(); }, TOURS };
})();
