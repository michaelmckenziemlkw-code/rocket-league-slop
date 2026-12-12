// Shared by Classic and Next. The only selectable targets are the two releases.
export function releaseButtons(channel) {
  const box = document.getElementById('check-update');
  const change = document.getElementById('switch-release');
  const message = document.getElementById('update-status');
  const reload = document.getElementById('reload-update');
  const client = document.querySelector('meta[name=apex-client-build]')?.content;
  const target = channel === 'main' ? 'apex-next' : 'main';
  change.textContent = target === 'main' ? 'Вернуться в Classic' : 'Перейти в Next';
  reload.onclick = () => location.reload();
  box.onclick = () => run();
  change.onclick = () => {
    const code = prompt('Перезапуск для всех игроков. Введи одноразовый код администратора для перехода на ' + target);
    if (code?.trim()) run(code.trim());
  };

  async function run(code) {
    box.disabled = change.disabled = true;
    reload.hidden = true;
    const branch = code ? target : channel;
    message.textContent = 'Проверяю ' + branch + '…';
    try {
      const response = await fetch('/api/update', {method:'POST', cache:'no-store',
        headers:code ? {'X-Apex-Channel':branch,'X-Apex-Code':code} : {}, signal:AbortSignal.timeout(6000)});
      if (response.status === 403) {
        message.textContent = 'Код неверный, уже использован или не подходит этому серверу.';
        return;
      }
      if (!response.ok) throw Error();
      let result = await response.json();
      const until = Date.now() + 600000;
      while (['checking','deploying'].includes(result.status) && Date.now() < until) {
        if (result.genesis?.status === 'fetch') message.textContent = 'Загружаю Genesis…';
        else if (result.genesis?.status === 'install') message.textContent = 'Запускаю Genesis…';
        else if (result.status === 'deploying') message.textContent = 'Сборка ' + branch + '…';
        await new Promise(resolve => setTimeout(resolve, 2000));
        try {
          result = await (await fetch('/api/update', {cache:'no-store',signal:AbortSignal.timeout(6000)})).json();
        } catch { message.textContent = 'Жду запуска сервера…'; }
      }
      const changed = result.build && result.build !== client;
      reload.hidden = !changed;
      message.textContent = changed ? 'На сервере ' + result.channel + ' · ' + result.build.slice(0,8) :
        ({current:'Уже работает последняя версия.', updated:'Версия установлена.',busy:'Проверка занята. Повтори позже.',
          failed:'Ошибка обновления. Проверь доступ к GitHub.',unavailable:'Обновление недоступно.',
          cooldown:'Повтори через ' + result.retryAfter + ' с. Код не использован.'})[result.status] ?? 'Обновление ещё выполняется.';
      if (['updated','current'].includes(result.status) && result.genesis) {
        message.textContent += result.genesis.status === 'ready'
          ? ' Genesis установлена на порту 3102.'
          : ' Проверь состояние Genesis на странице версий.';
      }
    } catch { message.textContent = 'Сервер не ответил. Проверь /version.'; }
    finally { box.disabled = change.disabled = false; }
  }
}
