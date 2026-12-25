// Loaded before the stylesheet so the first paint already uses the chosen theme.
const appearance = (() => {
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
  const themeGroups = [
    ['Device', [deviceTheme]], ['Light', lightThemes], ['Dark', darkThemes], ['AMOLED', amoledVariants]
  ];

  const themes = themeGroups.flatMap(([, group]) => group);
  const key = 'magicsmoke.theme';
  const media = matchMedia('(prefers-color-scheme: dark)');
  let selected;
  try {
    // Releases up to v0.3 stored System, Light or Dark with the other settings.
    selected = localStorage.getItem(key) ||
      JSON.parse(localStorage.getItem('magicsmoke.settings.v03'))?.theme?.toLowerCase();
  } catch { /* Fall back to the device setting. */ }
  if (!themes.some(t => t.id === selected)) selected = 'system';

  const active = () => themes.find(t => t.id === (selected === 'system' ? (media.matches ? 'dark' : 'light') : selected));
  function apply() {
    const { id, colors, dark } = active();
    const root = document.documentElement;
    root.dataset.theme = id;
    root.dataset.colorMode = dark ? 'dark' : 'light';
    ['bg', 'accent', 'primary', 'secondary'].forEach((name, i) => root.style.setProperty('--' + name + '-color', colors[i]));
    // Android colors the status bar of the installed app from this value.
    document.querySelector('meta[name="theme-color"]').content = colors[0];
  }
  function select(id) {
    selected = id;
    apply();
    try { localStorage.setItem(key, id); } catch { /* Applies for this session only. */ }
  }
  apply();
  media.addEventListener('change', apply);
  return {
    groups: themeGroups, select,
    get selected() { return selected; },
    get dark() { return Boolean(active().dark); }
  };
})();
