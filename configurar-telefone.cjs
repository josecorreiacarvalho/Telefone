const fs = require('node:fs');
const path = require('node:path');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}
function main() {
  const project = readJson('package.json');
  if (project.name?.toLowerCase() !== 'telefone') throw new Error('Execute na raiz do projeto Telefone, não na pasta Contatos.');
  if (!project.dependencies?.['expo-contacts']) throw new Error('O projeto Telefone precisa do expo-contacts já usado pelos Favoritos.');
  if (['app.config.js', 'app.config.ts'].some((file) => fs.existsSync(file))) throw new Error('Este projeto tem configuração dinâmica. Envie o app.config para adaptar a configuração sem sobrescrevê-la.');
  const icon = './assets/images/telefone-icon.png';
  if (!fs.existsSync(icon)) throw new Error('Coloque a imagem em assets/images/telefone-icon.png antes de continuar.');
  const original = fs.readFileSync('app.json', 'utf8');
  const config = readJson('app.json');
  if (!config.expo || typeof config.expo !== 'object') throw new Error('O app.json precisa da seção expo.');
  const app = config.expo;
  const android = app.android ?? {};
  if (android.package === 'com.joseccarvalho.contatos') throw new Error('O pacote Android está igual ao do Contatos. Use um pacote exclusivo para o Telefone.');
  const required = ['android.permission.READ_CONTACTS', 'android.permission.WRITE_CONTACTS', 'android.permission.READ_CALL_LOG'];
  if (required.some((item) => android.blockedPermissions?.includes(item) || android.blockedPermissions?.includes(item.split('.').at(-1)))) throw new Error('O app.json bloqueia uma permissão necessária ao Telefone. Confira android.blockedPermissions.');
  app.name = 'Telefone';
  app.slug ??= 'telefone';
  app.scheme ??= 'telefone';
  app.icon = icon;
  app.android = {
    ...android,
    package: android.package ?? 'com.joseccarvalho.telefone',
    versionCode: android.versionCode ?? 1,
    permissions: [...new Set([...(android.permissions ?? []), ...required])],
    adaptiveIcon: { foregroundImage: icon, backgroundColor: '#283A4D' },
  };
  const plugins = Array.isArray(app.plugins) ? [...app.plugins] : [];
  const pluginName = (item) => Array.isArray(item) ? item[0] : item;
  const splash = plugins.findIndex((item) => pluginName(item) === 'expo-splash-screen');
  const old = splash >= 0 && Array.isArray(plugins[splash]) ? plugins[splash][1] : {};
  const screen = { ...old, image: icon, backgroundColor: '#283A4D', imageWidth: 120 };
  if (old?.dark) screen.dark = { ...old.dark, image: icon, backgroundColor: '#283A4D' };
  if (splash >= 0) plugins[splash] = ['expo-splash-screen', screen];
  else plugins.push(['expo-splash-screen', screen]);
  if (!plugins.some((item) => pluginName(item) === 'expo-contacts')) plugins.push('expo-contacts');
  app.plugins = plugins;
  const updated = JSON.stringify(config, null, 2) + '\n';
  if (updated === original) { console.log('Telefone já configurado.'); return; }
  fs.mkdirSync('backup-config', { recursive: true });
  const backup = path.join('backup-config', `app-${Date.now()}.json`);
  fs.writeFileSync(backup, original, { flag: 'wx' });
  fs.writeFileSync('app.json.tmp', updated);
  fs.renameSync('app.json.tmp', 'app.json');
  console.log(`Telefone configurado. Cópia do app.json anterior: ${backup}`);
}
try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
