(() => {
  const deviceTheme = { id: 'system', name: 'Match device', colors: ['#f7f7ff', '#6555e8', '#20213f'] };
  const lightThemes = [
    { id: 'light', name: 'Periwinkle', colors: ['#f7f7ff', '#5546cc', '#4938c7', '#7338a3'] },
    { id: 'ocean', name: 'Ocean', colors: ['#eef7ff', '#075eaa', '#1552ae', '#096e84'] },
    { id: 'mint', name: 'Mint', colors: ['#eef9f4', '#12674d', '#14634d', '#207663'] },
    { id: 'peach', name: 'Peach', colors: ['#fff4ed', '#a23d24', '#a33a32', '#9a4d1e'] },
    { id: 'berry', name: 'Berry', colors: ['#fff0f7', '#9f2861', '#962255', '#843093'] },
    { id: 'solar', name: 'Marigold', colors: ['#fff8e7', '#805007', '#825007', '#9d5419'] },
    { id: 'champagne', name: 'Champagne', colors: ['#f8eedc', '#80531c', '#76491a', '#a36724'] },
    { id: 'lavender', name: 'Lavender', colors: ['#f3edfc', '#68459c', '#5e3d8e', '#8053a4'] }
  ];
  const darkThemes = [
    { id: 'dark', name: 'Midnight', dark: true, colors: ['#17172a', '#bfb4ff', '#4537aa', '#703993'] },
    { id: 'lagoon', name: 'Lagoon', dark: true, colors: ['#102321', '#79dbc8', '#12665b', '#235a86'] },
    { id: 'ember', name: 'Ember', dark: true, colors: ['#281b20', '#ffa594', '#90343e', '#944421'] },
    { id: 'graphite', name: 'Graphite', dark: true, colors: ['#1b1c20', '#d4d8e4', '#424a64', '#545768'] },
    { id: 'forest', name: 'Forest', dark: true, colors: ['#101e15', '#a9dda5', '#235437', '#39714b'] }
  ];
  const amoledVariants = [
    { id: 'amoled', name: 'AMOLED Lavender', dark: true, colors: ['#000000', '#cabaff', '#352090', '#581f78'] },
    { id: 'amoled-blue', name: 'AMOLED Blue', dark: true, colors: ['#000000', '#98cfff', '#114778', '#234d90'] },
    { id: 'amoled-teal', name: 'AMOLED Teal', dark: true, colors: ['#000000', '#7de6d0', '#145c51', '#205776'] },
    { id: 'amoled-rose', name: 'AMOLED Rose', dark: true, colors: ['#000000', '#ffadcb', '#792949', '#672655'] },
    { id: 'amoled-amber', name: 'AMOLED Amber', dark: true, colors: ['#000000', '#ffd18b', '#754417', '#7a3428'] },
    { id: 'amoled-silver', name: 'AMOLED Silver', dark: true, colors: ['#000000', '#dce2ef', '#41495a', '#50495f'] }
  ];
  /** @type {[string, (typeof deviceTheme & { dark?: boolean })[]][]} */
  const themeGroups = [
    ['Device appearance', [deviceTheme]], ['Light themes', lightThemes], ['Dark themes', darkThemes],
    ['AMOLED themes', amoledVariants]
  ];

  const themes = themeGroups.flatMap(([, group]) => group);
  const key = 'magicsmoke.theme';
  const media = matchMedia('(prefers-color-scheme: dark)');
  let selected = 'system';
  try { selected = localStorage.getItem(key) || selected; } catch {}
  if (!themes.some(t => t.id === selected)) selected = 'system';
  function apply() {
    const id = selected === 'system' ? (media.matches ? 'dark' : 'light') : selected;
    const {colors, dark} = themes.find(t => t.id === id);
    const root = document.documentElement;
    root.dataset.theme = id;
    root.dataset.colorMode = dark ? 'dark' : 'light';
    ['bg','accent','primary','secondary'].forEach((name,i) => root.style.setProperty('--'+name+'-color', colors[i]));
    document.querySelector('meta[name="theme-color"]').content = colors[0];
  }
  apply();
  media.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.getElementById('theme');
    for (const [label,group] of themeGroups) {
      const choices = document.createElement('optgroup');
      choices.label = label;
      group.forEach(t => choices.append(new Option(t.name,t.id)));
      picker.append(choices);
    }
    picker.value = selected;
    picker.onchange = () => {
      selected = picker.value;
      apply();
      try { localStorage.setItem(key, selected); } catch {}
    };
  });
})();
