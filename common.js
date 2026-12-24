(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], calm = document.documentElement.classList.contains('calm');
/* ---------- признаки поломок ---------- */
const A = {
  knock: ['strut', 'Проверим ходовую', 'Чаще всего стучат стойки, втулки или шаровые опоры. На подъёмнике видно, какая деталь болтается.'],
  brake: ['disc', 'Проверим тормоза', 'Скрипят стёртые колодки или ржавый диск. Снимем колесо и посмотрим износ.'],
  pull: ['wheel', 'Сделаем развал-схождение', 'Колёса стоят под неверным углом, поэтому резина стирается с одного края. Выставим углы.'],
  smoke: ['engine', 'Посмотрим двигатель', 'Масло может уходить через изношенные кольца и цилиндры. После проверки станет ясно, нужна ли расточка.'],
  diesel: ['merc', 'Проверим топливную систему', 'На морозе подводят форсунки, насос и фильтр. Ремонтируем топливную систему дизелей.'],
  rust: ['rust', 'Обработаем днище', 'Соль с дорог разъедает металл снизу. Антикоррозийная обработка днища стоит от 30 000 ₽.']
};
$$('.picks button').forEach(b => b.addEventListener('click', () => {
  $$('.picks button').forEach(x => x.setAttribute('aria-pressed', x === b)); const [im, h, t] = A[b.dataset.k], box = $('.answer'), src = `img/${im}.webp`; const go = () => { $('#aimg').src = src; $('#ahead').textContent = h; $('#atext').textContent = t; box.classList.remove('swap'); };
  if (calm) return go(); box.classList.add('swap'); const m = new Image(); let n = 0; const both = () => ++n === 2 && $('.picks [aria-pressed=true]') === b && go(); m.onload = m.onerror = both; m.src = src; setTimeout(both, 200);
}));
})();
