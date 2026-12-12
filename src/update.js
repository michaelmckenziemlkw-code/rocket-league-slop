// Updates are only available on the hosted companion, never in the offline edition.
export function setupUpdates() {
  if (location.protocol !== 'http:' || location.port !== '3102') return
  const button = document.getElementById('update')
  const line = document.getElementById('updateLine')
  const control = new URL('/api/genesis', location.href)
  control.port = '3100'
  button.hidden = false
  async function get(url, method = 'GET') {
    const result = await fetch(url, {
      method,
      signal: AbortSignal.timeout(8500),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
    })
    if (!result.ok) throw Error('Unavailable')
    return result.json()
  }
  let installed
  const reload = () => {
    location.reload()
  }
  function available() {
    button.lastElementChild.textContent = 'Открыть обновление'
    button.onclick = reload
    line.textContent = 'Новая версия готова к запуску.'
  }
  const startup = get('/health')
    .then((data) => (installed = data.revision))
    .catch(() => null)
  button.onclick = async () => {
    button.disabled = true
    line.textContent = 'Проверяю сборку Genesis…'
    try {
      await startup
      if (!installed) installed = (await get('/health')).revision
      let info = await get(control, 'POST')
      if (info.status === 'cooldown') {
        if ((await get('/health')).revision !== installed) return available()
        line.textContent = 'Повтори через ' + info.retryAfter + ' с.'
        return
      }
      if (info.status === 'busy') {
        line.textContent = 'Идёт обновление сервера. Повтори позже.'
        return
      }
      const until = Date.now() + 220000
      while (['checking', 'fetch', 'install'].includes(info.status) && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 2000))
        info = await get(control)
      }
      if (info.status !== 'ready' || (await get('/health')).revision !== info.revision)
        throw Error('Update failed')
      if (info.revision !== installed) return available()
      line.textContent = 'Установлена последняя версия.'
    } catch {
      line.textContent = 'Проверка не удалась. Проверь доступность Next на порту 3100.'
    } finally {
      button.disabled = false
    }
  }
}
