// Pilotage de Chrome headless par le protocole DevTools (CDP), sans dépendance.
// Partagé par capture.mjs et check-demo.mjs. Node 22 ou plus récent.

import { spawn } from 'node:child_process'

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function launchChrome(chromePath, profileDir, width, height) {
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
      `--window-size=${width},${height}`,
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

export function connect(wsUrl) {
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
  // Abonnement permanent à un événement (once n'en reçoit qu'un).
  const on = (method, callback) =>
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data)
      if (msg.method === method) callback(msg.params)
    })
  const once = (method) => new Promise((resolve) => listeners.set(method, resolve))
  const opened = new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve)
    ws.addEventListener('error', reject)
  })
  return { ws, send, on, once, opened }
}

// Exécuté dans la page : attend un sélecteur, renvoie true s'il est présent.
export const waitFor = (selector) => `
  new Promise((resolve) => {
    const start = Date.now()
    const tick = () => {
      if (document.querySelector(${JSON.stringify(selector)})) return resolve(true)
      if (Date.now() - start > 10000) return resolve(false)
      setTimeout(tick, 100)
    }
    tick()
  })`
