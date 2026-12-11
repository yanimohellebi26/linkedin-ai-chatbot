// Capture d'écran de l'interface pour le README, sans dépendance :
// lance Chrome en mode headless, le pilote par le protocole DevTools (CDP),
// remplit les réglages, ouvre l'aperçu du prompt système et enregistre un PNG.
//
// Prérequis : backend et frontend lancés (voir README), Chrome ou Chromium
// installé, Node 22 ou plus récent (WebSocket natif).
//
// Usage : node scripts/capture.mjs [url] [sortie.png]
//   url    : http://localhost:5173 par défaut
//   sortie : docs/screenshot.png par défaut
// Variable CHROME : chemin du navigateur (google-chrome par défaut).

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const url = process.argv[2] ?? 'http://localhost:5173'
const output = process.argv[3] ?? 'docs/screenshot.png'
const chromePath = process.env.CHROME ?? 'google-chrome'
const WIDTH = 1280
const HEIGHT = 900

const FIELDS = {
  tone: 'chaleureux',
  recipient:
    "Responsable data dans une PME lyonnaise de logistique. A publié la " +
    'semaine dernière un article sur la prévision de la demande.',
  goal: "Proposer un échange de 20 minutes sur son retour d'expérience.",
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function launchChrome(profileDir) {
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      `--user-data-dir=${profileDir}`,
      '--remote-debugging-port=0',
      `--window-size=${WIDTH},${HEIGHT}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )
  const endpoint = new Promise((resolve, reject) => {
    let log = ''
    chrome.stderr.on('data', (chunk) => {
      log += chunk
      const match = log.match(/DevTools listening on (ws:\/\/\S+)/)
      if (match) resolve(match[1])
    })
    chrome.on('exit', (code) => reject(new Error(`Chrome s'est arrêté (${code}) :\n${log}`)))
  })
  return { chrome, endpoint }
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl)
  let nextId = 1
  const pending = new Map()
  const listeners = new Map()
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(msg.error.message))
      else resolve(msg.result)
    } else if (msg.method && listeners.has(msg.method)) {
      listeners.get(msg.method)(msg.params)
      listeners.delete(msg.method)
    }
  })
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params, sessionId }))
    })
  const once = (method) => new Promise((resolve) => listeners.set(method, resolve))
  const opened = new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve)
    ws.addEventListener('error', reject)
  })
  return { ws, send, once, opened }
}

// Exécuté dans la page : attend un sélecteur, renvoie true s'il est présent.
const waitFor = (selector) => `
  new Promise((resolve) => {
    const start = Date.now()
    const tick = () => {
      if (document.querySelector(${JSON.stringify(selector)})) return resolve(true)
      if (Date.now() - start > 10000) return resolve(false)
      setTimeout(tick, 100)
    }
    tick()
  })`

// Exécuté dans la page : remplit les champs contrôlés par React puis ouvre
// l'aperçu du prompt système.
const fillForm = (fields) => `
  (() => {
    const fields = ${JSON.stringify(fields)}
    for (const [id, value] of Object.entries(fields)) {
      const el = document.getElementById(id)
      const proto = Object.getPrototypeOf(el)
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
    }
    const button = [...document.querySelectorAll('button')]
      .find((b) => b.textContent.includes('Voir le prompt système'))
    button.click()
    return true
  })()`

async function main() {
  const profileDir = mkdtempSync(join(tmpdir(), 'capture-chrome-'))
  const { chrome, endpoint } = launchChrome(profileDir)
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

    await page('Page.enable')
    await page('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    })
    const loaded = cdp.once('Page.loadEventFired')
    await page('Page.navigate', { url })
    await loaded

    if (!(await evaluate(waitFor('#recipient')))) {
      throw new Error("Le formulaire n'est pas apparu : le backend répond-il ?")
    }
    await evaluate(fillForm(FIELDS))
    if (!(await evaluate(waitFor('.prompt-preview')))) {
      throw new Error("L'aperçu du prompt n'est pas apparu.")
    }
    await sleep(300)

    const { cssContentSize } = await page('Page.getLayoutMetrics')
    const height = Math.max(HEIGHT, Math.ceil(cssContentSize.height))
    const { data } = await page('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: WIDTH, height, scale: 1 },
    })
    writeFileSync(output, Buffer.from(data, 'base64'))
    console.log(`Capture enregistrée : ${output} (${WIDTH}x${height})`)
    cdp.ws.close()
  } finally {
    chrome.kill()
    await sleep(500)
    rmSync(profileDir, { recursive: true, force: true })
  }
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
