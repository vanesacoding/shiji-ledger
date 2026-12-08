/* Original marks drawn for Shiji. No font outlines or brand cutouts. */
(function () {
  'use strict';
  const glyphs={
    '拾':[
      [[3,18],[11,17],[18,18]],[[11,5],[12,19],[11,31],[12,45],[7,43]],[[3,31],[12,27],[18,23]],
      [[31,5],[28,12],[21,20]],[[31,8],[36,13],[44,18]],[[25,23],[34,22],[39,23]],
      [[23,30],[24,43]],[[24,30],[39,29],[39,42],[26,43]],[[27,42],[37,41]]
    ],
    '记':[
      [[7,6],[11,10]],[[3,20],[11,19],[10,39],[17,34]],
      [[22,10],[39,9],[40,24],[25,25]],[[24,23],[23,36],[25,43],[35,43],[42,40],[42,35]]
    ],
    '账':[
      [[4,7],[3,29]],[[6,7],[19,6],[20,28]],[[11,13],[12,24],[9,35],[3,42]],[[14,34],[21,41]],
      [[39,5],[33,12],[27,18]],[[23,24],[33,23],[45,24]],[[30,7],[29,28],[30,43],[37,38]],[[34,28],[39,35],[46,40]]
    ],
    '人':[
      [[24,5],[23,18],[18,29],[10,39],[3,44]],[[23,20],[28,29],[35,38],[44,42]]
    ],
    '情':[
      [[5,16],[3,26]],[[10,5],[11,24],[10,44]],[[14,16],[17,22]],
      [[21,11],[31,10],[41,11]],[[23,18],[39,18]],[[19,25],[31,24],[45,25]],[[31,5],[32,25]],
      [[23,30],[22,45]],[[24,30],[41,29],[40,46],[36,44]],[[25,36],[38,36]],[[24,42],[37,41]]
    ],
    '提':[
      [[3,17],[18,16]],[[11,5],[11,29],[12,44],[6,42]],[[3,31],[17,25]],
      [[24,6],[23,20]],[[25,6],[40,5],[40,20],[25,21]],[[25,13],[38,12]],
      [[21,27],[33,26],[44,27]],[[32,28],[32,42]],[[24,33],[22,40],[17,46]],[[25,37],[32,42],[45,44]],[[33,34],[42,33]]
    ],
    '醒':[
      [[3,6],[23,5]],[[10,7],[10,18],[7,24]],[[16,7],[17,24]],[[4,15],[4,43]],[[6,15],[21,14],[22,43],[6,44]],[[6,34],[20,33]],
      [[29,6],[29,20]],[[31,6],[42,5],[43,20],[30,21]],[[31,13],[40,12]],
      [[28,25],[25,32]],[[29,29],[44,28]],[[35,23],[35,44]],[[28,37],[42,36]],[[25,45],[46,43]]
    ]
  };
  function ink(points,width,seed) {
    const samples=[];
    points.forEach((p,index)=>{
      if(!index){samples.push(p);return;}
      const a=points[index-1],steps=Math.max(1,Math.ceil(Math.hypot(p[0]-a[0],p[1]-a[1])/5));
      for(let k=1;k<=steps;k++){const t=k/steps,drift=k===steps?0:Math.sin(seed+index*3+k*2)*.16;samples.push([a[0]+(p[0]-a[0])*t+drift,a[1]+(p[1]-a[1])*t-drift]);}
    });
    const left=[],right=[];
    samples.forEach((p,i)=>{const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)],length=Math.hypot(b[0]-a[0],b[1]-a[1])||1,w=width*(.8+.16*Math.sin(i*2.1+seed))/2,nx=-(b[1]-a[1])/length*w,ny=(b[0]-a[0])/length*w;left.push([p[0]+nx,p[1]+ny]);right.push([p[0]-nx,p[1]-ny]);});
    return `<path d="M${left.concat(right.reverse()).map(p=>p.map(v=>v.toFixed(2)).join(',')).join('L')}Z"/>`;
  }
  function word(text,className='') {
    if(![...text].every(char=>glyphs[char]))return '';
    return `<svg class="paper-word ${className}" viewBox="0 0 ${text.length*51} 54" aria-hidden="true" focusable="false" fill="currentColor">${[...text].map((char,index)=>`<g transform="translate(${index*51+2},${index%2?3:1}) rotate(${index%2?-3:2} 24 25)">${glyphs[char].map((stroke,i)=>ink(stroke,3.5+(i%3)*.37,i+index*8)).join('')}</g>`).join('')}</svg>`;
  }
  const scenes={
    overview:'<path d="m33 22 47-3 1 53-45 3-3-50m8 3 31-2m-28 15 24-1m-25 14 18 1"/><path d="m15 49 2-8 6-2 5 4-1 7-7 3-4-2m1 4-2 15 8 1 3-12m-8-3 16-10m-7 3 9-3m-19 25-3 12-5 2m13-14 6 10 6 1m-29 4 31-1m53-53 10-12 3 4-12 13-5 1 2-6"/>',
    favors:'<path fill="#f4edb9" stroke="none" d="m48 36 36-1-2 38-36-2Z"/><path d="m44 37 39-3 2 10-40 3-1-9m4 11-1 25 36-1 1-25m-20-12 1 39m-1-39-10-9-5 1-1 5 15 4m2-3 6-12 5-1 3 4-3 5-10 7"/><path d="m16 33 3-6 7 1 2 6-4 5-7-1m2 4-3 14 10 1-1-12m-5-2 14 6 12-1m-19-4 9 2 11-3m-29 15-5 12-4 2m15-15 5 12 5 1m-29 5 29-1"/>',
    reminders:'<path d="m41 19 43-2-1 58-42-2 1-50m0 10 41-1m-32-19-1 13m24-14 1 12m-20 25c-9-5-18 4-13 12 4 6 17 4 20-3m-3-11c8 5 7 14-3 17"/><path d="m16 39 1-7 7-2 5 5-2 7-7 2m0 3-2 14 10-1-2-13m-5 1 16 2 10 2m-20-8 13-1 9 7m-30 13-4 11-5 1m15-13 6 11 5 1m-31 4 32-1"/>'
  };
  function scene(view){return scenes[view]?`<svg class="paper-scene" viewBox="0 0 106 92" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="square" stroke-linejoin="miter">${scenes[view]}</svg>`:'';}
  function heading(view,label){const title={overview:'记账',favors:'人情',reminders:'提醒'}[view];return title?`<span class="sr-only">${window.UI.esc(label)}</span>${word(title)}`:window.UI.esc(label);}
  window.Paper={word,scene,heading};
  const brand=document.querySelector('.brand');
  brand.setAttribute('aria-label','拾记');
  brand.querySelector('span:last-child').innerHTML='<span class="sr-only">拾记</span>'+word('拾记','brand-word');
})();
