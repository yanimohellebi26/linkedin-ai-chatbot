// Vérifie la démo publique dans Chrome headless : chaque scénario se déroule
// jusqu'au brouillon affiné, le texte affiché est celui de l'enregistrement,
// aucune requête ne part ailleurs que vers les fichiers du site, aucune erreur
// de console, pas de défilement horizontal sur mobile.
//
// Usage : node scripts/check-demo.mjs <url> [capture.png] [capture-mobile.png]

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { connect, launchChrome, sleep, waitFor } from './cdp.mjs'

const [url, desktopPng, mobilePng] = process.argv.slice(2)
if (!url) {
  console.error('Usage : node scripts/check-demo.mjs <url> [capture.png] [capture-mobile.png]')
  process.exit(2)
}
const { scenarios } = JSON.parse(
  readFileSync(new URL('../frontend/src/demo/recordings.json', import.meta.url), 'utf8'),
)
const origin = new URL(url).origin
const problems = []
const expect = (ok, message) => ok || problems.push(message)

const profileDir = mkdtempSync(join(tmpdir(), 'check-demo-'))
const { chrome, endpoint } = launchChrome(
  process.env.CHROME ?? 'google-chrome',
  profileDir,
  1280,
  900,
)
try {
  const cdp = connect(await endpoint)
  await cdp.opened
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
  const page = (method, params) => cdp.send(method, params, sessionId)
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await page('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (exceptionDetails) throw new Error(exceptionDetails.text)
    return result.value
  }
  const click = (id) => evaluate(`document.querySelector('[data-testid="${id}"]').click()`)
  const viewport = (width, height, mobile) =>
    page('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 })
  const screenshot = async (path, fullPage = false) => {
    const { data } = await page('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: fullPage,
    })
    writeFileSync(path, Buffer.from(data, 'base64'))
  }

  const requests = []
  cdp.on('Network.requestWillBeSent', ({ request }) => requests.push(request))
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) =>
    problems.push(`exception : ${exceptionDetails.text}`),
  )
  cdp.on('Runtime.consoleAPICalled', ({ type, args }) =>
    expect(type !== 'error', `console : ${args[0]?.value}`),
  )
  await page('Page.enable')
  await page('Network.enable')
  await page('Runtime.enable')
  await viewport(1280, 900, false)
  const loaded = cdp.once('Page.loadEventFired')
  await page('Page.navigate', { url })
  await loaded
  if (!(await evaluate(waitFor('#scenario')))) throw new Error("La démo ne s'affiche pas.")

  for (const [i, scenario] of scenarios.entries()) {
    await evaluate(`(() => {
      const el = document.getElementById('scenario')
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, '${i}')
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })()`)
    await sleep(50)
    for (let turn = 0; turn < scenario.turns.length; turn++) {
      await click('next')
      await sleep(50)
    }
    const texts = await evaluate(
      `[...document.querySelectorAll('.bubble-text')].map((e) => e.textContent)`,
    )
    const expected = scenario.turns.flatMap((t) => [t.request, t.reply])
    expect(JSON.stringify(texts) === JSON.stringify(expected), `${scenario.id} : texte différent`)
    await click('toggle-prompt')
    expect(await evaluate(waitFor('.prompt-preview')), `${scenario.id} : prompt absent`)
    const prompt = await evaluate(`document.querySelector('.prompt-preview')?.textContent`)
    expect(prompt === scenario.system_prompt, `${scenario.id} : prompt différent`)
    if (i === 0) {
      await click('toggle-prompt')
      if (desktopPng) await screenshot(desktopPng)
      await viewport(375, 800, true)
      await sleep(200)
      const overflow = await evaluate(
        'document.documentElement.scrollWidth - document.documentElement.clientWidth',
      )
      expect(overflow <= 0, `mobile : débordement horizontal de ${overflow} px`)
      if (mobilePng) await screenshot(mobilePng, true)
      await viewport(1280, 900, false)
    }
  }
  const outside = requests.filter(
    (r) =>
      r.method !== 'GET' ||
      r.url.includes('/api/') ||
      !(r.url.startsWith(origin) || r.url.startsWith('data:')),
  )
  expect(outside.length === 0, `requêtes inattendues : ${outside.map((r) => r.url).join(', ')}`)
  console.log(`${scenarios.length} scénarios, ${requests.length} requêtes, ${problems.length} problème(s)`)
  cdp.ws.close()
} finally {
  chrome.kill()
  await sleep(500)
  rmSync(profileDir, { recursive: true, force: true })
}
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
