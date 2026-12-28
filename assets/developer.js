// Shows the newest published Asah Stage version (betas included) and links each button to its installer.
(async () => {
  const set = (id, asset) => {
    const a = document.getElementById(id);
    if (!asset) return;
    a.href = asset.browser_download_url;
    a.removeAttribute('aria-disabled');
    a.querySelector('.size').textContent = (asset.size / 1048576).toFixed(0) + ' MB';
  };
  const verText = document.getElementById('verText');
  try {
    const res = await fetch('https://api.github.com/repos/romban/asah-stage-releases/releases?per_page=10', { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(res.status);
    const rel = (await res.json()).filter(r => !r.draft && r.assets && r.assets.length)[0];
    if (!rel) { verText.textContent = 'The first version is on its way'; return; }
    const find = (re) => rel.assets.find(x => re.test(x.name));
    set('dlMacArm', find(/Mac-arm64\.dmg$/i));
    set('dlMacIntel', find(/Mac-x64\.dmg$/i));
    set('dlWin', find(/Windows-Setup\.exe$/i));
    document.getElementById('betaTag').hidden = !(rel.prerelease || /^v?0\./.test(rel.tag_name) || /beta|alpha|rc/i.test(rel.tag_name + ' ' + (rel.name || '')));
    const date = new Date(rel.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    verText.textContent = 'Version ' + rel.tag_name.replace(/^v/, '') + ' · ' + date;
  } catch (e) {
    verText.innerHTML = 'Could not load the latest version. <a href="https://github.com/romban/asah-stage-releases/releases">See all downloads</a>';
  }
})();
