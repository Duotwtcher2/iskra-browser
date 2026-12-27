(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const en = document.documentElement.lang === 'en';
  const t = (ru,eng) => en ? eng : ru;
  const {shareURL,notice} = window.iskraStart;
  const base = new URL('.',document.currentScript.src);
  const modal = $('#post-dialog'), make = $('#postcard');
  const save = $('#save-card'), nativeShare = $('#send-card');
  if (location.protocol === 'file:' || !window.Worker || !modal.showModal) {
    $('.challenge').hidden = true;
    return;
  }
  function encode(link) {
    return new Promise((resolve,reject) => {
      const worker = new Worker(new URL('code-worker.js',base));
      const stop = () => { clearTimeout(timeout); worker.terminate(); };
      const timeout = setTimeout(() => { stop(); reject(new Error('timeout')); },10000);
      worker.onmessage = ({data}) => { stop(); if (data) resolve(data); else reject(new Error('bad layout')); };
      worker.onerror = event => { stop(); reject(event); };
      worker.postMessage(link);
    });
  }
  async function picture(link) {
    const [,id,...points] = link.split('#')[1].split('-').map(Number);
    const art = new Image(), logo = new Image();
    const [theme,shade,title] = [
      ['sunset','#a54126',t('Закат над озером','Sunset lake')],
      ['aurora','#12614f',t('Северное сияние','Northern lights')],
      ['night','#5b3e8b',t('Лунная ночь','Moonlit night')]
    ][id];
    art.src = new URL('images/'+theme+'.svg',base).href;
    logo.src = new URL('images/icon.png',base).href;
    const [bits] = await Promise.all([encode(link),art.decode(),logo.decode()]);
    const canvas = document.createElement('canvas');
    canvas.width=1080;
    canvas.height=1350;
    const g=canvas.getContext('2d',{willReadFrequently:true});
    const ink='#332422';
    function rect(x,y,w,h,r,c) {
      g.fillStyle=c;
      g.beginPath();
      g.roundRect(x,y,w,h,r);
      g.fill();
    }
    function line(text,x,y,font,color=ink,align='left') {
      g.fillStyle=color;
      g.font=font;
      g.textAlign=align;
      g.fillText(text,x,y);
    }
    g.fillStyle='#fbf8f2';
    g.fillRect(0,0,1080,1350);
    g.drawImage(logo,52,48,68,68);
    line(t('Искра','Iskra'),137,100,'bold 53px Georgia');
    line(t('МОЯ ВКЛАДКА','MY NEW TAB')+'   /   0'+(id+1),1020,93,'600 26px "Segoe UI",sans-serif',shade,'right');
    line(title,55,218,'normal 85px Georgia');
    g.drawImage(art,260,0,1080,720,0,278,1080,720);
    const words = [
      [t('Фокус','Focus'),'25:00'],
      [t('Время','Time'),'09:41'],
      [t('Задачи','Tasks'),t('□  Почитать','□  Read')],
      [t('Календарь','Calendar'),t('Пн   Вт   Ср','M   T   W')]
    ];
    const slots = words.map((_,i) => [points[i*2]/1000,points[i*2+1]/1000]);
    const clash = (a,b) => Math.abs(a[0]-b[0])*737<272 && Math.abs(a[1]-b[1])*478<160;
    const crowded = slots.some((a,i)=>slots.some((b,j)=>i!==j && clash(a,b)));
    // A very narrow layout may need a little more space in print.
    const centers = slots.map(([x,y])=>[Math.round(171.5+x*737),Math.round(399+y*478)]);
    if(crowded) {
      for(let n=0;n<12;n++)for(const [i,p] of centers.entries())for(const q of centers.slice(i+1)){
        const dx=q[0]-p[0],dy=q[1]-p[1];
        const moveX=276-Math.abs(dx),moveY=168-Math.abs(dy);
        if(moveX<=0 || moveY<=0)continue;
        const axis=moveX<moveY?0:1,delta=axis===0?dx:dy;
        const shift=Math.ceil((axis===0?moveX:moveY)/2)*(delta<0?-1:1);
        p[axis]=Math.min(axis?900:933,Math.max(axis?373:146,p[axis]-shift));
        q[axis]=Math.min(axis?900:933,Math.max(axis?373:146,q[axis]+shift));
      }
    }
    for(const [i,[name,sample]] of words.entries()){
      const [x,y]=centers[i];
      g.save();
      g.shadowColor='#20172e44'; g.shadowBlur=27; g.shadowOffsetY=12;
      rect(x-130,y-75,260,150,26,'#fffdf7f5');
      g.restore();
      line(name,x-103,y-24,'600 28px "Segoe UI",sans-serif',shade);
      line(sample,x-103,y+39,i<2?'52px Georgia':'32px "Segoe UI",sans-serif');
    }
    const size = Math.floor(270/(bits.length+8));
    const total = (bits.length+8)*size, sx = 1028-total, sy = 998+Math.round((352-total)/2);
    rect(sx,sy,total,total,15,'#fff');
    g.fillStyle='#211c21';
    bits.forEach((row,y) => row.forEach((on,x) => {
      if(on)g.fillRect(sx+(x+4)*size,sy+(y+4)*size,size,size);
    }));
    line(t('Собери свою вкладку','Make this tab yours'),58,1121,'52px Georgia');
    line(t('Наведи камеру на QR-код','Scan the QR code to try it'),60,1192,'32px "Segoe UI",sans-serif',shade);
    line('duotwtcher2.github.io/iskra-browser/'+(en?'en/':''),60,1270,'28px "Segoe UI",sans-serif','#675854');
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('preview unavailable');
    return new File([blob],'Iskra-'+theme+'.png',{type:'image/png'});
  }
  let handle, file;
  make.disabled=false;
  make.onclick = async () => {
    make.disabled=true;
    try {
      file=await picture(shareURL());
      handle=URL.createObjectURL(file);
      $('#post-preview').src=handle;
      save.href=handle;
      save.download=file.name;
      nativeShare.hidden=!(navigator.share && navigator.canShare?.({files:[file]}));
      modal.showModal();
    } catch {
      notice(t('Не удалось создать открытку. Скопируй ссылку на макет.','Preview unavailable. Use Copy layout link instead.'));
    } finally { make.disabled=false; }
  };
  nativeShare.onclick=async()=>{
    try { await navigator.share({files:[file],title:t('Моя вкладка в «Искре»','My Iskra layout')}); }
    catch (e) { if(e.name!=='AbortError')notice(t('Сохрани PNG и отправь его вручную.','Save the PNG to share it.')); }
  };
  modal.onclose=()=>{
    URL.revokeObjectURL(handle);
    $('#post-preview').removeAttribute('src');
    save.removeAttribute('href');
    file=null;
  };
})();
