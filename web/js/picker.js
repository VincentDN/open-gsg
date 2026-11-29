const groups = {
  Europe: 'GBR IRL FRA BEL NLD LUX SWI GER AUT CSR POL DAN LIT LAT EST FIN SWE NOR DEN ISL ESP PRT ITA HUN ROM YUG BGR ALB GRC SOV',
  Asia: 'TUR IRQ IRN SAU YEM OMA AFG JPN MAN CHI MON TUV TIB NEP BHU SIA',
  Africa: 'EGY ETH LBR SAF',
  'North America': 'USA CAN MEX GTM HND SLV NIC CRI PAN CUB HTI DOM',
  'South America': 'COL VEN ECU PER BOL PRY CHL ARG URY BRA',
  Oceania: 'AUS NZL',
};
const searchText = value => value.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase();

export function attachNationPicker(shell, atlas, view, onPick) {
  const dialog = document.createElement('dialog');
  dialog.className = 'atlas-picker';
  dialog.setAttribute('aria-labelledby', 'atlas-picker-title');
  dialog.innerHTML = `
    <div class="atlas-picker-head">
      <h2 id="atlas-picker-title">Choose a nation</h2>
      <form method="dialog"><button aria-label="Close nation picker">×</button></form>
    </div>
    <label for="atlas-nation-search">Search nations</label>
    <input id="atlas-nation-search" type="search" autocomplete="off" autofocus>
    <p class="atlas-picker-empty" hidden>No nations found.</p>
    <div class="atlas-picker-groups"></div>`;
  shell.append(dialog);
  const entries = dialog.querySelector('.atlas-picker-groups');
  const input = dialog.querySelector('input');
  const open = shell.querySelector('#atlas-change-nation');
  const lookup = new Map(atlas.nations.filter(nation => nation.selectable).map(nation => [nation.id, nation]));
  const byGroup = new Map(Object.entries(groups).map(([name, ids]) => [name, ids.split(' ')]));
  const covered = new Set([...byGroup.values()].flat());
  const extra = [...lookup.keys()].filter(id => !covered.has(id));
  if (extra.length) byGroup.set('Other', extra);

  for (const [group, ids] of byGroup) {
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = group;
    section.append(heading);
    const list = document.createElement('div');
    list.className = 'atlas-picker-list';
    for (const nation of ids.map(id => lookup.get(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name))) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.nation = nation.id;
      button.dataset.search = searchText(`${nation.name} ${nation.long} ${nation.id}`);
      const color = document.createElement('span');
      color.className = 'atlas-nation-swatch';
      color.style.backgroundColor = nation.color;
      color.setAttribute('aria-hidden', 'true');
      button.append(color, nation.name);
      list.append(button);
    }
    section.append(list);
    entries.append(section);
  }

  function filter() {
    const query = searchText(input.value.trim());
    let displayed = 0;
    for (const section of entries.children) {
      let groupMatches = 0;
      for (const button of section.querySelectorAll('button')) {
        button.hidden = !button.dataset.search.includes(query);
        if (!button.hidden) groupMatches++;
      }
      section.hidden = groupMatches === 0;
      displayed += groupMatches;
    }
    dialog.querySelector('.atlas-picker-empty').hidden = displayed > 0;
  }
  function show() {
    input.value = '';
    filter();
    if (!dialog.open) dialog.showModal();
    input.focus();
  }
  input.addEventListener('input', filter);
  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    entries.querySelector('button:not([hidden])')?.click();
  });
  entries.addEventListener('click', event => {
    const nation = lookup.get(event.target.closest('button')?.dataset.nation);
    if (!nation) return;
    const [, , x, z] = atlas.data.provinces[atlas.data.capitals[nation.id]];
    shell.dataset.player = nation.id;
    open.textContent = nation.name;
    open.setAttribute('aria-label', `Change nation. Playing as ${nation.name}`);
    dialog.close();
    view.canvas.focus();
    view.flyTo(x, z, 1.85);
    onPick?.(nation);
  });
  open.addEventListener('click', show);
  show();
}
